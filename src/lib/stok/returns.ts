import { supabaseServer } from "@/lib/supabase/server";
import type { ReturnCondition, ReturnRecord } from "./types";

export async function createReturn(
  orderId: string,
  productId: string,
  quantity: number
): Promise<ReturnRecord> {
  const sb = supabaseServer();
  const { data, error } = await sb.rpc("create_return", {
    p_order_id: orderId,
    p_product_id: productId,
    p_quantity: quantity,
  });
  if (error) throw error;
  return data;
}

/** Kondisi ditentukan gudang secara manual setelah inspeksi fisik. */
export async function resolveReturn(returnId: string, condition: ReturnCondition): Promise<void> {
  const sb = supabaseServer();
  const { error } = await sb.rpc("resolve_return", {
    p_return_id: returnId,
    p_condition: condition,
  });
  if (error) throw error;
}

export async function listReturns(condition?: ReturnCondition): Promise<
  (ReturnRecord & { product_sku: string; product_name: string; external_order_id: string })[]
> {
  const sb = supabaseServer();
  let query = sb
    .from("returns")
    .select("*, products(sku, name), marketplace_orders(external_order_id)")
    .order("created_at", { ascending: false });
  if (condition) query = query.eq("condition", condition);
  const { data, error } = await query;
  if (error) throw error;

  return data.map((row) => ({
    ...row,
    product_sku: row.products.sku,
    product_name: row.products.name,
    external_order_id: row.marketplace_orders.external_order_id,
  }));
}

/** Retur TikTok yang mendekati batas klaim 40 hari dan belum diklaim. */
export async function getReturnsNearClaimDeadline(withinDays = 5) {
  const sb = supabaseServer();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + withinDays);
  const { data, error } = await sb
    .from("returns")
    .select("*, products(sku, name), marketplace_orders(external_order_id)")
    .eq("channel", "TIKTOK")
    .is("claimed_at", null)
    .not("claim_deadline", "is", null)
    .lte("claim_deadline", cutoff.toISOString().slice(0, 10))
    .order("claim_deadline", { ascending: true });
  if (error) throw error;
  return data.map((row) => ({
    ...row,
    product_sku: row.products.sku,
    product_name: row.products.name,
    external_order_id: row.marketplace_orders.external_order_id,
  }));
}
