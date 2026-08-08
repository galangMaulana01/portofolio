import Link from "next/link";
import { listProducts, getBatchBalances } from "@/lib/stok/products";
import { listMovements } from "@/lib/stok/ledger";
import { Card, EmptyState, formatDate, formatDateTime, input, label as lbl, table, td, th } from "@/components/stok/ui";
import { MOVEMENT_TYPE_LABELS, type StockMovement } from "@/lib/stok/types";

export const dynamic = "force-dynamic";

/** Movements datang terurut terbaru dulu; hitung saldo berjalan dari yang
 *  paling lama supaya tiap baris bisa menunjukkan saldo SETELAH baris itu. */
function withRunningBalance<T extends StockMovement>(movements: T[]): (T & { balanceAfter: number })[] {
  const chronological = [...movements].reverse();
  const result: (T & { balanceAfter: number })[] = [];
  let running = 0;
  for (const m of chronological) {
    running += m.quantity;
    result.push({ ...m, balanceAfter: running });
  }
  return result.reverse();
}

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; batch?: string }>;
}) {
  const { product: productId, batch: batchId } = await searchParams;

  const [products, movements, batches] = await Promise.all([
    listProducts(),
    listMovements({ productId, batchId, limit: 300 }),
    productId ? getBatchBalances(productId) : Promise.resolve([]),
  ]);

  const withBalance = withRunningBalance(movements);

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Rekonsiliasi -- Drill-down Ledger</h1>
      <p className="text-sm text-slate-500 mb-6">
        Setiap baris di sini adalah satu entri buku besar pergerakan stok. Kalau ada selisih, telusuri di sini sampai
        ketemu pergerakan mana yang membentuknya.
      </p>

      <Card title="Filter">
        <form className="grid md:grid-cols-2 gap-3" method="get">
          <div>
            <label className={lbl}>Produk</label>
            <select name="product" className={input} defaultValue={productId ?? ""}>
              <option value="">-- semua produk --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} -- {p.name}
                </option>
              ))}
            </select>
          </div>
          {productId && batches.length > 0 && (
            <div>
              <label className={lbl}>Batch</label>
              <select name="batch" className={input} defaultValue={batchId ?? ""}>
                <option value="">-- semua batch --</option>
                {batches.map((b) => (
                  <option key={b.batch_id} value={b.batch_id}>
                    {b.batch_code} (exp {formatDate(b.expiry_date)}, saldo {b.qty})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="md:col-span-2">
            <button type="submit" className="inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium bg-slate-900 text-white hover:bg-slate-700">
              Terapkan Filter
            </button>{" "}
            <Link href="/stok/ledger" className="text-sm underline ml-2">
              Reset
            </Link>
          </div>
        </form>
      </Card>

      <Card title={`Pergerakan (${withBalance.length})`}>
        {withBalance.length === 0 ? (
          <EmptyState text="Tidak ada pergerakan untuk filter ini." />
        ) : (
          <div className="overflow-x-auto">
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Waktu</th>
                  <th className={th}>Produk</th>
                  <th className={th}>Batch</th>
                  <th className={th}>Tipe</th>
                  <th className={`${th} text-right`}>Qty</th>
                  <th className={`${th} text-right`}>Saldo Setelah</th>
                  <th className={th}>Referensi</th>
                  <th className={th}>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {withBalance.map((m) => (
                  <tr key={m.id}>
                    <td className={td}>{formatDateTime(m.occurred_at)}</td>
                    <td className={td}>
                      <Link href={`/stok/ledger?product=${m.product_id}`} className="hover:underline">
                        {m.product_sku}
                      </Link>
                    </td>
                    <td className={td}>
                      <Link href={`/stok/ledger?product=${m.product_id}&batch=${m.batch_id}`} className="hover:underline">
                        {m.batch_code}
                      </Link>
                    </td>
                    <td className={td}>{MOVEMENT_TYPE_LABELS[m.movement_type]}</td>
                    <td className={`${td} text-right ${m.quantity < 0 ? "text-red-600" : m.quantity > 0 ? "text-emerald-600" : "text-slate-400"}`}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </td>
                    <td className={`${td} text-right font-medium`}>{m.balanceAfter}</td>
                    <td className={`${td} text-xs text-slate-500`}>
                      {m.reference_type ?? "-"}
                    </td>
                    <td className={`${td} text-xs`}>{m.note ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
