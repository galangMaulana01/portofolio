"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { receiveMaklon } from "@/lib/stok/maklon";

export async function receiveMaklonAction(formData: FormData) {
  const productId = String(formData.get("product_id") ?? "");
  const batchCode = String(formData.get("batch_code") ?? "").trim();
  const expiryDate = String(formData.get("expiry_date") ?? "").trim();
  const qty = Number(formData.get("qty"));
  const note = String(formData.get("note") ?? "").trim();

  if (!productId || !batchCode || !Number.isFinite(qty) || qty <= 0) {
    redirect("/stok/masuk?error=" + encodeURIComponent("Produk, kode batch, dan qty (>0) wajib diisi"));
  }

  try {
    await receiveMaklon({
      productId,
      batchCode,
      expiryDate: expiryDate || null,
      qty,
      note: note || null,
    });
  } catch (e) {
    redirect("/stok/masuk?error=" + encodeURIComponent((e as Error).message));
  }

  revalidatePath("/stok");
  revalidatePath("/stok/masuk");
}
