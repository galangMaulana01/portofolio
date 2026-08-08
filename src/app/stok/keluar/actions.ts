"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordManualOutbound } from "@/lib/stok/manual";
import { MANUAL_OUTBOUND_TYPES, type ManualOutboundType } from "@/lib/stok/types";

export async function recordManualOutboundAction(formData: FormData) {
  const productId = String(formData.get("product_id") ?? "");
  const type = String(formData.get("type") ?? "") as ManualOutboundType;
  const qty = Number(formData.get("qty"));
  const note = String(formData.get("note") ?? "").trim();

  if (!productId || !MANUAL_OUTBOUND_TYPES.includes(type) || !Number.isFinite(qty) || qty <= 0) {
    redirect("/stok/keluar?error=" + encodeURIComponent("Produk, alasan, dan qty (>0) wajib diisi dengan benar"));
  }

  try {
    await recordManualOutbound({ productId, type, qty, note: note || null });
  } catch (e) {
    redirect("/stok/keluar?error=" + encodeURIComponent((e as Error).message));
  }

  revalidatePath("/stok");
  revalidatePath("/stok/keluar");
}
