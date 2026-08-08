import { supabaseServer } from "@/lib/supabase/server";
import type { StockMovement } from "./types";

export interface LedgerFilter {
  productId?: string;
  batchId?: string;
  referenceType?: string;
  referenceId?: string;
  limit?: number;
}

/**
 * Drill-down utama rekonsiliasi: semua pergerakan untuk suatu produk/batch,
 * urut terbaru dulu. Ini yang dipakai untuk "ketahuan sumbernya" saat ada
 * selisih -- setiap baris punya reference_type/reference_id balik ke order,
 * retur, opname, atau penerimaan maklon yang memicunya.
 */
export async function listMovements(
  filter: LedgerFilter
): Promise<(StockMovement & { product_sku: string; product_name: string; batch_code: string })[]> {
  const sb = supabaseServer();
  let query = sb
    .from("stock_movements")
    .select("*, products(sku, name), batches(batch_code)")
    .order("occurred_at", { ascending: false });

  if (filter.productId) query = query.eq("product_id", filter.productId);
  if (filter.batchId) query = query.eq("batch_id", filter.batchId);
  if (filter.referenceType) query = query.eq("reference_type", filter.referenceType);
  if (filter.referenceId) query = query.eq("reference_id", filter.referenceId);
  query = query.limit(filter.limit ?? 200);

  const { data, error } = await query;
  if (error) throw error;

  return data.map((row) => ({
    ...row,
    product_sku: row.products.sku,
    product_name: row.products.name,
    batch_code: row.batches.batch_code,
  }));
}
