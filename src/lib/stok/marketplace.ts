import { supabaseServer } from "@/lib/supabase/server";
import type { Channel, MarketplaceOrder, OrderItem, OrderStatus } from "./types";

export interface NewOrderItem {
  listingSku: string;
  quantity: number;
}

/**
 * Buat pesanan baru (status RESERVED). Ini murni reservasi -- belum
 * menyentuh ledger stok sama sekali sampai fulfillOrder() dipanggil.
 * Dipakai baik oleh tombol simulasi maupun jalur impor CSV, supaya nanti
 * kalau diganti API sungguhan, cukup panggil fungsi yang sama.
 */
export async function createOrder(
  channel: Channel,
  externalOrderId: string,
  items: NewOrderItem[],
  marketplaceStatus?: string
): Promise<string> {
  if (items.length === 0) {
    throw new Error("Pesanan harus punya minimal 1 item");
  }
  const sb = supabaseServer();
  const { data: order, error } = await sb
    .from("marketplace_orders")
    .insert({
      channel,
      external_order_id: externalOrderId,
      marketplace_status: marketplaceStatus ?? "PENDING",
    })
    .select()
    .single();
  if (error) throw error;

  const { error: itemsError } = await sb.from("order_items").insert(
    items.map((item) => ({
      order_id: order.id,
      listing_sku: item.listingSku,
      quantity: item.quantity,
    }))
  );
  if (itemsError) throw itemsError;

  return order.id;
}

/** Shopee: status SHIPPED. TikTok: status IN_TRANSIT. Titik barang keluar gudang. */
export async function fulfillOrder(orderId: string): Promise<void> {
  const sb = supabaseServer();
  const { error } = await sb.rpc("fulfill_order", { p_order_id: orderId });
  if (error) throw error;
}

export async function cancelOrder(orderId: string): Promise<void> {
  const sb = supabaseServer();
  const { data, error } = await sb
    .from("marketplace_orders")
    .update({ status: "CANCELLED", cancelled_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "RESERVED")
    .select();
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error(
      "Order tidak bisa dibatalkan langsung -- hanya order berstatus RESERVED yang bisa. Order yang sudah terkirim harus lewat jalur retur."
    );
  }
}

export async function listOrders(status?: OrderStatus): Promise<MarketplaceOrder[]> {
  const sb = supabaseServer();
  let query = sb.from("marketplace_orders").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function listOrdersWithItems(): Promise<(MarketplaceOrder & { items: OrderItem[] })[]> {
  const sb = supabaseServer();
  const { data: orders, error } = await sb
    .from("marketplace_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  if (orders.length === 0) return [];

  const { data: items, error: itemsError } = await sb
    .from("order_items")
    .select("*")
    .in("order_id", orders.map((o) => o.id));
  if (itemsError) throw itemsError;

  return orders.map((order) => ({
    ...order,
    items: items.filter((item) => item.order_id === order.id),
  }));
}

export async function getOrder(
  orderId: string
): Promise<{ order: MarketplaceOrder; items: OrderItem[] }> {
  const sb = supabaseServer();
  const { data: order, error } = await sb
    .from("marketplace_orders")
    .select("*")
    .eq("id", orderId)
    .single();
  if (error) throw error;

  const { data: items, error: itemsError } = await sb
    .from("order_items")
    .select("*")
    .eq("order_id", orderId);
  if (itemsError) throw itemsError;

  return { order, items };
}

/** Total produk (bukan listing) yang benar-benar teralokasi untuk suatu order -- dipakai untuk memicu retur. */
export async function getOrderAllocations(
  orderId: string
): Promise<{ product_id: string; sku: string; name: string; qty: number }[]> {
  const sb = supabaseServer();
  const { data: items, error } = await sb.from("order_items").select("id").eq("order_id", orderId);
  if (error) throw error;
  const itemIds = items.map((i) => i.id);
  if (itemIds.length === 0) return [];

  const { data: allocations, error: allocError } = await sb
    .from("order_item_allocations")
    .select("product_id, quantity, products(sku, name)")
    .in("order_item_id", itemIds);
  if (allocError) throw allocError;

  const totals = new Map<string, { product_id: string; sku: string; name: string; qty: number }>();
  for (const row of allocations) {
    const product = row.products as unknown as { sku: string; name: string };
    const cur = totals.get(row.product_id) ?? {
      product_id: row.product_id,
      sku: product.sku,
      name: product.name,
      qty: 0,
    };
    cur.qty += row.quantity;
    totals.set(row.product_id, cur);
  }
  return Array.from(totals.values());
}

/**
 * Impor CSV pesanan: kolom channel,external_order_id,listing_sku,quantity.
 * Baris dengan channel+external_order_id yang sama digabung jadi satu order
 * multi-item. Sengaja memakai createOrder() yang sama dengan tombol simulasi
 * -- ini "jalur masuk data" yang disebut di brief, siap digantikan API tanpa
 * mengubah logika inti.
 */
export async function importOrdersCsv(
  csvText: string
): Promise<{ ordersCreated: number; errors: string[] }> {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return { ordersCreated: 0, errors: ["File CSV kosong"] };

  const header = lines[0].toLowerCase().split(",").map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);
  const idxChannel = col("channel");
  const idxOrderId = col("external_order_id");
  const idxSku = col("listing_sku");
  const idxQty = col("quantity");

  if (idxChannel < 0 || idxOrderId < 0 || idxSku < 0 || idxQty < 0) {
    return {
      ordersCreated: 0,
      errors: ["Header CSV harus: channel,external_order_id,listing_sku,quantity"],
    };
  }

  const grouped = new Map<string, { channel: Channel; externalOrderId: string; items: NewOrderItem[] }>();
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const channel = cols[idxChannel]?.toUpperCase() as Channel;
    const externalOrderId = cols[idxOrderId];
    const listingSku = cols[idxSku];
    const quantity = Number(cols[idxQty]);

    if (channel !== "SHOPEE" && channel !== "TIKTOK") {
      errors.push(`Baris ${i + 1}: channel tidak valid (${cols[idxChannel]})`);
      continue;
    }
    if (!externalOrderId || !listingSku || !Number.isFinite(quantity) || quantity <= 0) {
      errors.push(`Baris ${i + 1}: data tidak lengkap/valid`);
      continue;
    }

    const key = `${channel}::${externalOrderId}`;
    if (!grouped.has(key)) {
      grouped.set(key, { channel, externalOrderId, items: [] });
    }
    grouped.get(key)!.items.push({ listingSku, quantity });
  }

  let ordersCreated = 0;
  for (const group of grouped.values()) {
    try {
      await createOrder(group.channel, group.externalOrderId, group.items);
      ordersCreated++;
    } catch (e) {
      errors.push(`Order ${group.externalOrderId}: ${(e as Error).message}`);
    }
  }

  return { ordersCreated, errors };
}
