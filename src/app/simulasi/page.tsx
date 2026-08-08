import { getOrderAllocations, listOrdersWithItems } from "@/lib/stok/marketplace";
import { listProducts } from "@/lib/stok/products";
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  InfoBanner,
  btnDanger,
  btnPrimary,
  btnSecondary,
  input,
  label as lbl,
  table,
  td,
  th,
  formatDateTime,
} from "@/components/stok/ui";
import {
  cancelOrderAction,
  createOrderAction,
  createReturnAction,
  fulfillOrderAction,
  importOrdersCsvAction,
} from "./actions";

export const dynamic = "force-dynamic";

const MAX_ORDER_ITEMS = 4;

function statusBadge(status: string) {
  if (status === "RESERVED") return <Badge tone="yellow">RESERVED</Badge>;
  if (status === "FULFILLED") return <Badge tone="green">FULFILLED</Badge>;
  return <Badge tone="red">CANCELLED</Badge>;
}

export default async function SimulasiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; info?: string }>;
}) {
  const [{ error, info }, orders, products] = await Promise.all([
    searchParams,
    listOrdersWithItems(),
    listProducts(),
  ]);

  const fulfilledAllocations = new Map<string, Awaited<ReturnType<typeof getOrderAllocations>>>();
  await Promise.all(
    orders
      .filter((o) => o.status === "FULFILLED")
      .map(async (o) => {
        fulfilledAllocations.set(o.id, await getOrderAllocations(o.id));
      })
  );

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Simulasi Marketplace</h1>
      <p className="text-sm text-slate-500 mb-6">
        Tanpa integrasi API Shopee/TikTok -- tombol di bawah menyuntikkan event yang sama seperti yang akan dikirim
        API sungguhan nanti (pesanan baru, dikirim/in-transit, batal, retur), lewat fungsi backend yang sama.
      </p>
      <ErrorBanner message={error} />
      <InfoBanner message={info} />

      <div className="grid md:grid-cols-2 gap-6">
        <Card title="Simulasikan Pesanan Baru">
          <form action={createOrderAction} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Channel</label>
                <select name="channel" className={input} required defaultValue="SHOPEE">
                  <option value="SHOPEE">Shopee</option>
                  <option value="TIKTOK">TikTok Shop</option>
                </select>
              </div>
              <div>
                <label className={lbl}>ID Order</label>
                <input name="external_order_id" className={input} placeholder="SIM-20260808-01" required />
              </div>
            </div>
            <p className={lbl}>Item (SKU produk atau SKU bundle)</p>
            <div className="space-y-2">
              {Array.from({ length: MAX_ORDER_ITEMS }).map((_, i) => (
                <div key={i} className="flex gap-2">
                  <input name={`item_sku_${i}`} className={input} placeholder="SKU listing" list="produk-skus" />
                  <input name={`item_qty_${i}`} type="number" min={1} className={`${input} w-24`} placeholder="qty" />
                </div>
              ))}
            </div>
            <datalist id="produk-skus">
              {products.map((p) => (
                <option key={p.id} value={p.sku} />
              ))}
            </datalist>
            <button type="submit" className={btnPrimary}>
              Buat Pesanan (RESERVED)
            </button>
          </form>
        </Card>

        <Card title="Impor Pesanan dari File (CSV)">
          <p className="text-sm text-slate-500 mb-3">
            Kolom: <code>channel,external_order_id,listing_sku,quantity</code>. Baris dengan channel + ID order yang
            sama digabung jadi satu pesanan multi-item.
          </p>
          <form action={importOrdersCsvAction} className="space-y-3">
            <input type="file" name="file" accept=".csv" className={input} required />
            <button type="submit" className={btnSecondary}>
              Impor CSV
            </button>
          </form>
        </Card>
      </div>

      <Card title="Daftar Pesanan">
        {orders.length === 0 ? (
          <EmptyState text="Belum ada pesanan. Buat lewat simulasi atau impor CSV di atas." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Waktu</th>
                <th className={th}>Channel</th>
                <th className={th}>ID Order</th>
                <th className={th}>Item</th>
                <th className={th}>Status</th>
                <th className={th}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className={td}>{formatDateTime(order.created_at)}</td>
                  <td className={td}>{order.channel}</td>
                  <td className={`${td} font-mono text-xs`}>{order.external_order_id}</td>
                  <td className={td}>
                    <ul className="text-xs space-y-0.5">
                      {order.items.map((item) => (
                        <li key={item.id}>
                          {item.quantity}x {item.listing_sku}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className={td}>{statusBadge(order.status)}</td>
                  <td className={td}>
                    {order.status === "RESERVED" && (
                      <div className="flex gap-2">
                        <form action={fulfillOrderAction}>
                          <input type="hidden" name="order_id" value={order.id} />
                          <button type="submit" className={btnPrimary}>
                            {order.channel === "SHOPEE" ? "Tandai SHIPPED" : "Tandai IN_TRANSIT"}
                          </button>
                        </form>
                        <form action={cancelOrderAction}>
                          <input type="hidden" name="order_id" value={order.id} />
                          <button type="submit" className={btnDanger}>
                            Batalkan
                          </button>
                        </form>
                      </div>
                    )}
                    {order.status === "FULFILLED" && (
                      <details>
                        <summary className="cursor-pointer text-sm underline">Simulasikan retur</summary>
                        <form action={createReturnAction} className="flex gap-2 mt-2 items-end">
                          <input type="hidden" name="order_id" value={order.id} />
                          <select name="product_id" className={`${input} w-40`} required defaultValue="">
                            <option value="" disabled>
                              -- produk --
                            </option>
                            {(fulfilledAllocations.get(order.id) ?? []).map((a) => (
                              <option key={a.product_id} value={a.product_id}>
                                {a.sku} (terkirim {a.qty})
                              </option>
                            ))}
                          </select>
                          <input name="qty" type="number" min={1} className={`${input} w-20`} placeholder="qty" required />
                          <button type="submit" className={btnSecondary}>
                            Buat Retur
                          </button>
                        </form>
                      </details>
                    )}
                    {order.status === "CANCELLED" && <span className="text-xs text-slate-400">-</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
