"use server";

import { revalidatePath } from "next/cache";
import { createProduct } from "@/lib/stok/products";
import { createBundleRecipe } from "@/lib/stok/bundles";

export async function createProductAction(formData: FormData) {
  const sku = String(formData.get("sku") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!sku || !name) throw new Error("SKU dan nama produk wajib diisi");
  await createProduct(sku, name);
  revalidatePath("/stok/produk");
}

const MAX_BUNDLE_ITEMS = 6;

export async function createBundleAction(formData: FormData) {
  const bundleSku = String(formData.get("bundle_sku") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  if (!bundleSku) throw new Error("SKU listing bundle wajib diisi");

  const items: { productId: string; qtyPerBundle: number }[] = [];
  for (let i = 0; i < MAX_BUNDLE_ITEMS; i++) {
    const productId = String(formData.get(`item_product_${i}`) ?? "").trim();
    const qty = Number(formData.get(`item_qty_${i}`));
    if (productId && Number.isFinite(qty) && qty > 0) {
      items.push({ productId, qtyPerBundle: qty });
    }
  }

  await createBundleRecipe(bundleSku, label || null, items);
  revalidatePath("/stok/produk");
}
