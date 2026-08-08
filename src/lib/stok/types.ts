export type Channel = "SHOPEE" | "TIKTOK";

export type OrderStatus = "RESERVED" | "FULFILLED" | "CANCELLED";

export type ReturnCondition = "PENDING" | "SELLABLE" | "DAMAGED" | "LOST";

export type MovementType =
  | "INBOUND_MAKLON"
  | "OUTBOUND_SALE_OFFLINE"
  | "OUTBOUND_BONUS"
  | "OUTBOUND_PROMO"
  | "OUTBOUND_SAMPLE"
  | "OUTBOUND_DAMAGED"
  | "OUTBOUND_EXPIRED"
  | "OUTBOUND_MARKETPLACE"
  | "RETURN_SELLABLE"
  | "RETURN_DAMAGED"
  | "RETURN_LOST"
  | "OPNAME_ADJUSTMENT";

export const MANUAL_OUTBOUND_TYPES = [
  "OUTBOUND_SALE_OFFLINE",
  "OUTBOUND_BONUS",
  "OUTBOUND_PROMO",
  "OUTBOUND_SAMPLE",
  "OUTBOUND_DAMAGED",
  "OUTBOUND_EXPIRED",
] as const;

export type ManualOutboundType = (typeof MANUAL_OUTBOUND_TYPES)[number];

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  INBOUND_MAKLON: "Masuk dari maklon",
  OUTBOUND_SALE_OFFLINE: "Keluar - penjualan offline",
  OUTBOUND_BONUS: "Keluar - bonus",
  OUTBOUND_PROMO: "Keluar - promo",
  OUTBOUND_SAMPLE: "Keluar - sampel",
  OUTBOUND_DAMAGED: "Keluar - rusak (write-off)",
  OUTBOUND_EXPIRED: "Keluar - kedaluwarsa",
  OUTBOUND_MARKETPLACE: "Keluar - pesanan marketplace",
  RETURN_SELLABLE: "Retur - layak jual",
  RETURN_DAMAGED: "Retur - rusak (tercatat, tidak menambah stok)",
  RETURN_LOST: "Retur - hilang (tercatat, tidak menambah stok)",
  OPNAME_ADJUSTMENT: "Koreksi stok opname",
};

export interface Product {
  id: string;
  sku: string;
  name: string;
  created_at: string;
}

export interface Batch {
  id: string;
  product_id: string;
  batch_code: string;
  expiry_date: string | null;
  created_at: string;
}

export interface StockMovement {
  id: string;
  occurred_at: string;
  product_id: string;
  batch_id: string;
  quantity: number;
  movement_type: MovementType;
  reference_type: string | null;
  reference_id: string | null;
  note: string | null;
  created_at: string;
}

export interface ProductBalance {
  product_id: string;
  sku: string;
  name: string;
  qty: number;
}

export interface BatchBalance {
  batch_id: string;
  product_id: string;
  batch_code: string;
  expiry_date: string | null;
  qty: number;
}

export interface MarketplaceOrder {
  id: string;
  channel: Channel;
  external_order_id: string;
  status: OrderStatus;
  marketplace_status: string | null;
  created_at: string;
  fulfilled_at: string | null;
  cancelled_at: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  listing_sku: string;
  quantity: number;
  created_at: string;
}

export interface ReturnRecord {
  id: string;
  order_id: string;
  product_id: string;
  batch_id: string;
  quantity: number;
  channel: Channel;
  condition: ReturnCondition;
  claim_deadline: string | null;
  claimed_at: string | null;
  resolved_at: string | null;
  stock_movement_id: string | null;
  created_at: string;
}

export interface OpnameSession {
  id: string;
  label: string | null;
  status: "OPEN" | "APPLIED";
  started_at: string;
  applied_at: string | null;
}

export interface OpnameLine {
  id: string;
  session_id: string;
  product_id: string;
  batch_id: string;
  system_qty: number;
  counted_qty: number | null;
  diff_qty: number | null;
  note: string | null;
  stock_movement_id: string | null;
  created_at: string;
}

export interface BundleRecipe {
  id: string;
  bundle_sku: string;
  label: string | null;
  created_at: string;
}

export interface BundleRecipeItem {
  id: string;
  recipe_id: string;
  product_id: string;
  qty_per_bundle: number;
}
