import { supabaseServer } from "@/lib/supabase/server";
import { getExpiringBatches } from "./products";
import { getReturnsNearClaimDeadline } from "./returns";

export interface HealthFlags {
  negativeBatches: { batch_id: string; product_id: string; batch_code: string; qty: number }[];
  staleReservedOrders: { id: string; channel: string; external_order_id: string; created_at: string }[];
  stalePendingReturns: { id: string; product_id: string; quantity: number; created_at: string }[];
  expiringBatches: Awaited<ReturnType<typeof getExpiringBatches>>;
  tiktokClaimsDueSoon: Awaited<ReturnType<typeof getReturnsNearClaimDeadline>>;
}

/**
 * Rekonsiliasi harian: sistem memeriksa konsistensi catatannya sendiri dan
 * menandai kejanggalan (bukan dibandingkan hitung fisik -- itu tugas opname).
 * Dijalankan on-demand tiap dashboard dibuka; di produksi cukup dipanggil
 * lewat cron harian yang menulis hasilnya ke tempat yang sama.
 */
export async function getHealthFlags(): Promise<HealthFlags> {
  const sb = supabaseServer();

  const [{ data: negativeBatches, error: negError }, { data: staleOrders, error: orderError }, { data: staleReturns, error: returnError }, expiringBatches, tiktokClaimsDueSoon] =
    await Promise.all([
      sb.from("v_batch_balances").select("batch_id, product_id, batch_code, qty").lt("qty", 0),
      sb
        .from("marketplace_orders")
        .select("id, channel, external_order_id, created_at")
        .eq("status", "RESERVED")
        .lt("created_at", new Date(Date.now() - 3 * 86400000).toISOString()),
      sb
        .from("returns")
        .select("id, product_id, quantity, created_at")
        .eq("condition", "PENDING")
        .lt("created_at", new Date(Date.now() - 7 * 86400000).toISOString()),
      getExpiringBatches(30),
      getReturnsNearClaimDeadline(5),
    ]);

  if (negError) throw negError;
  if (orderError) throw orderError;
  if (returnError) throw returnError;

  return {
    negativeBatches: negativeBatches ?? [],
    staleReservedOrders: staleOrders ?? [],
    stalePendingReturns: staleReturns ?? [],
    expiringBatches,
    tiktokClaimsDueSoon,
  };
}
