import { supabaseServer } from "@/lib/supabase/server";
import type { StockMovement } from "./types";

export async function receiveMaklon(params: {
  productId: string;
  batchCode: string;
  expiryDate: string | null;
  qty: number;
  note?: string | null;
}): Promise<StockMovement> {
  const sb = supabaseServer();
  const { data, error } = await sb.rpc("receive_maklon", {
    p_product_id: params.productId,
    p_batch_code: params.batchCode,
    p_expiry_date: params.expiryDate,
    p_qty: params.qty,
    p_note: params.note ?? null,
  });
  if (error) throw error;
  return data;
}
