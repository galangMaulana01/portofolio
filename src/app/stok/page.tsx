import { getBatchBalances, getProductBalances } from "@/lib/stok/products";
import { getHealthFlags } from "@/lib/stok/health";
import { Badge, Card, EmptyState, formatDate, formatDateTime, table, td, th } from "@/components/stok/ui";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [products, batches, health] = await Promise.all([
    getProductBalances(),
    getBatchBalances(),
    getHealthFlags(),
  ]);

  const batchesByProduct = new Map<string, typeof batches>();
  for (const batch of batches) {
    const list = batchesByProduct.get(batch.product_id) ?? [];
    list.push(batch);
    batchesByProduct.set(batch.product_id, list);
  }

  const totalFlags =
    health.negativeBatches.length +
    health.staleReservedOrders.length +
    health.stalePendingReturns.length +
    health.tiktokClaimsDueSoon.length;

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Dashboard Stok</h1>
      <p className="text-sm text-slate-500 mb-6">
        Saldo dihitung langsung dari buku besar pergerakan stok -- tidak ada angka yang disimpan terpisah.
      </p>

      <Card
        title={`Pemeriksaan Konsistensi Harian ${totalFlags > 0 ? `(${totalFlags} kejanggalan)` : ""}`}
      >
        {totalFlags === 0 && health.expiringBatches.length === 0 ? (
          <EmptyState text="Tidak ada kejanggalan terdeteksi. Semua catatan konsisten." />
        ) : (
          <div className="space-y-4">
            {health.negativeBatches.length > 0 && (
              <div>
                <Badge tone="red">Saldo batch negatif</Badge>
                <ul className="mt-2 text-sm list-disc pl-5">
                  {health.negativeBatches.map((b) => (
                    <li key={b.batch_id}>
                      Batch {b.batch_code} ({b.product_id}): {b.qty} -- ini bug data, seharusnya tidak pernah terjadi.
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {health.staleReservedOrders.length > 0 && (
              <div>
                <Badge tone="yellow">Order RESERVED &gt; 3 hari belum bergerak</Badge>
                <ul className="mt-2 text-sm list-disc pl-5">
                  {health.staleReservedOrders.map((o) => (
                    <li key={o.id}>
                      {o.channel} #{o.external_order_id} -- dibuat {formatDateTime(o.created_at)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {health.stalePendingReturns.length > 0 && (
              <div>
                <Badge tone="yellow">Retur PENDING &gt; 7 hari belum diinspeksi</Badge>
                <ul className="mt-2 text-sm list-disc pl-5">
                  {health.stalePendingReturns.map((r) => (
                    <li key={r.id}>
                      Qty {r.quantity} -- diterima {formatDateTime(r.created_at)}.{" "}
                      <Link href="/stok/retur" className="underline">
                        Selesaikan di halaman Retur
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {health.tiktokClaimsDueSoon.length > 0 && (
              <div>
                <Badge tone="red">Batas klaim TikTok &le; 5 hari</Badge>
                <ul className="mt-2 text-sm list-disc pl-5">
                  {health.tiktokClaimsDueSoon.map((r) => (
                    <li key={r.id}>
                      {r.product_sku} qty {r.quantity} dari order #{r.external_order_id} -- batas klaim {formatDate(r.claim_deadline)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {health.expiringBatches.length > 0 && (
              <div>
                <Badge tone="blue">Batch mendekati kedaluwarsa (&le; 30 hari)</Badge>
                <ul className="mt-2 text-sm list-disc pl-5">
                  {health.expiringBatches.map((b) => (
                    <li key={b.batch_id}>
                      Batch {b.batch_code} -- sisa {b.qty} unit, kedaluwarsa {formatDate(b.expiry_date)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card title="Saldo Stok per Produk">
        {products.length === 0 ? (
          <EmptyState text="Belum ada produk. Tambahkan di halaman Produk & Bundle." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}></th>
                <th className={th}>SKU</th>
                <th className={th}>Produk</th>
                <th className={`${th} text-right`}>Total Stok</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const productBatches = batchesByProduct.get(p.product_id) ?? [];
                return (
                  <tr key={p.product_id}>
                    <td className={td} colSpan={4} style={{ padding: 0 }}>
                      <details>
                        <summary className="cursor-pointer px-3 py-2 flex items-center justify-between hover:bg-slate-50">
                          <span className="flex-1 text-slate-500 font-mono text-xs">{p.sku}</span>
                          <span className="flex-[2]">{p.name}</span>
                          <span className={`flex-1 text-right font-semibold ${p.qty < 0 ? "text-red-600" : ""}`}>
                            {p.qty}
                          </span>
                        </summary>
                        <div className="px-3 pb-3">
                          {productBatches.length === 0 ? (
                            <p className="text-xs text-slate-400 py-2">Belum ada batch untuk produk ini.</p>
                          ) : (
                            <table className={table}>
                              <thead>
                                <tr>
                                  <th className={th}>Batch</th>
                                  <th className={th}>Kedaluwarsa</th>
                                  <th className={`${th} text-right`}>Qty</th>
                                </tr>
                              </thead>
                              <tbody>
                                {productBatches.map((b) => (
                                  <tr key={b.batch_id}>
                                    <td className={td}>{b.batch_code}</td>
                                    <td className={td}>{formatDate(b.expiry_date)}</td>
                                    <td className={`${td} text-right`}>
                                      <Link href={`/stok/ledger?batch=${b.batch_id}`} className="hover:underline">
                                        {b.qty}
                                      </Link>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
