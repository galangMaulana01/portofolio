import { supabaseServer } from "@/lib/supabase/server";
import type { ManualOutboundType, StockMovement } from "./types";

/**
 * Keluar manual (penjualan offline, bonus, promo, sampel, rusak, kedaluwarsa).
 * Batch dialokasikan otomatis via FEFO -- operator hanya memilih produk,
 * jumlah, dan alasan. Alasan dan kanal sengaja dipisah: ini semua input
 * manual (bukan dari marketplace), tapi movement_type-nya tetap beda makna.
 */
export async function recordManualOutbound(params: {
  productId: string;
  type: ManualOutboundType;
  qty: number;
  note?: string | null;
}): Promise<StockMovement[]> {
  const sb = supabaseServer();
  const { data, error } = await sb.rpc("fefo_outbound", {
    p_product_id: params.productId,
    p_qty: params.qty,
    p_movement_type: params.type,
    p_reference_type: "manual",
    p_reference_id: null,
    p_note: params.note ?? null,
  });
  if (error) throw error;
  return data;
}
