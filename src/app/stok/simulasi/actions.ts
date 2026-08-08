"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelOrder, createOrder, fulfillOrder, importOrdersCsv } from "@/lib/stok/marketplace";
import { createReturn } from "@/lib/stok/returns";
import type { Channel } from "@/lib/stok/types";

const MAX_ORDER_ITEMS = 4;

export async function createOrderAction(formData: FormData) {
  const channel = String(formData.get("channel") ?? "") as Channel;
  const externalOrderId = String(formData.get("external_order_id") ?? "").trim();

  const items: { listingSku: string; quantity: number }[] = [];
  for (let i = 0; i < MAX_ORDER_ITEMS; i++) {
    const sku = String(formData.get(`item_sku_${i}`) ?? "").trim();
    const qty = Number(formData.get(`item_qty_${i}`));
    if (sku && Number.isFinite(qty) && qty > 0) items.push({ listingSku: sku, quantity: qty });
  }

  if ((channel !== "SHOPEE" && channel !== "TIKTOK") || !externalOrderId || items.length === 0) {
    redirect("/stok/simulasi?error=" + encodeURIComponent("Channel, ID order, dan minimal 1 item wajib diisi"));
  }

  try {
    await createOrder(channel, externalOrderId, items);
  } catch (e) {
    redirect("/stok/simulasi?error=" + encodeURIComponent((e as Error).message));
  }

  revalidatePath("/stok/simulasi");
}

export async function fulfillOrderAction(formData: FormData) {
  const orderId = String(formData.get("order_id") ?? "");
  try {
    await fulfillOrder(orderId);
  } catch (e) {
    redirect("/stok/simulasi?error=" + encodeURIComponent((e as Error).message));
  }
  revalidatePath("/stok");
  revalidatePath("/stok/simulasi");
}

export async function cancelOrderAction(formData: FormData) {
  const orderId = String(formData.get("order_id") ?? "");
  try {
    await cancelOrder(orderId);
  } catch (e) {
    redirect("/stok/simulasi?error=" + encodeURIComponent((e as Error).message));
  }
  revalidatePath("/stok/simulasi");
}

export async function createReturnAction(formData: FormData) {
  const orderId = String(formData.get("order_id") ?? "");
  const productId = String(formData.get("product_id") ?? "");
  const qty = Number(formData.get("qty"));

  if (!orderId || !productId || !Number.isFinite(qty) || qty <= 0) {
    redirect("/stok/simulasi?error=" + encodeURIComponent("Order, produk, dan qty (>0) wajib diisi"));
  }

  try {
    await createReturn(orderId, productId, qty);
  } catch (e) {
    redirect("/stok/simulasi?error=" + encodeURIComponent((e as Error).message));
  }

  revalidatePath("/stok/simulasi");
  revalidatePath("/stok/retur");
}

export async function importOrdersCsvAction(formData: FormData) {
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    redirect("/stok/simulasi?error=" + encodeURIComponent("Pilih file CSV terlebih dahulu"));
  }

  const text = await file!.text();
  const result = await importOrdersCsv(text);

  revalidatePath("/stok/simulasi");

  const summary = `Impor selesai: ${result.ordersCreated} order dibuat` + (result.errors.length > 0 ? `, ${result.errors.length} gagal (${result.errors.slice(0, 3).join("; ")})` : "");
  redirect("/stok/simulasi?info=" + encodeURIComponent(summary));
}
