import { supabaseServer } from "@/lib/supabase/server";
import type { BatchBalance, Product, ProductBalance } from "./types";

export async function listProducts(): Promise<Product[]> {
  const sb = supabaseServer();
  const { data, error } = await sb.from("products").select("*").order("name");
  if (error) throw error;
  return data;
}

export async function createProduct(sku: string, name: string): Promise<Product> {
  const sb = supabaseServer();
  const { data, error } = await sb
    .from("products")
    .insert({ sku, name })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getProductBalances(): Promise<ProductBalance[]> {
  const sb = supabaseServer();
  const { data, error } = await sb
    .from("v_product_balances")
    .select("*")
    .order("name");
  if (error) throw error;
  return data;
}

export async function getBatchBalances(productId?: string): Promise<BatchBalance[]> {
  const sb = supabaseServer();
  let query = sb.from("v_batch_balances").select("*").order("expiry_date", { nullsFirst: false });
  if (productId) query = query.eq("product_id", productId);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** Batch yang mendekati kedaluwarsa (default 30 hari) dan masih punya stok. */
export async function getExpiringBatches(withinDays = 30): Promise<BatchBalance[]> {
  const sb = supabaseServer();
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + withinDays);
  const { data, error } = await sb
    .from("v_batch_balances")
    .select("*")
    .gt("qty", 0)
    .not("expiry_date", "is", null)
    .lte("expiry_date", cutoff.toISOString().slice(0, 10))
    .order("expiry_date", { ascending: true });
  if (error) throw error;
  return data;
}
