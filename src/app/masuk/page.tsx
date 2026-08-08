import { listProducts } from "@/lib/stok/products";
import { listMovements } from "@/lib/stok/ledger";
import {
  Card,
  EmptyState,
  ErrorBanner,
  btnPrimary,
  input,
  label as lbl,
  table,
  td,
  th,
  formatDateTime,
} from "@/components/stok/ui";
import { receiveMaklonAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function BarangMasukPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, products, movements] = await Promise.all([
    searchParams,
    listProducts(),
    listMovements({ referenceType: "maklon_receipt", limit: 30 }),
  ]);

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Barang Masuk dari Maklon</h1>
      <p className="text-sm text-slate-500 mb-6">
        Setiap penerimaan wajib punya kode batch dan tanggal kedaluwarsa -- ini yang dipakai sistem untuk alokasi FEFO
        nanti saat barang keluar.
      </p>
      <ErrorBanner message={error} />

      <Card title="Catat Penerimaan">
        {products.length === 0 ? (
          <EmptyState text="Belum ada produk. Tambahkan produk dulu di halaman Produk & Bundle." />
        ) : (
          <form action={receiveMaklonAction} className="grid md:grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Produk</label>
              <select name="product_id" className={input} required defaultValue="">
                <option value="" disabled>
                  -- pilih produk --
                </option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} -- {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={lbl}>Kode Batch</label>
              <input name="batch_code" className={input} placeholder="BATCH-2026-08-A" required />
            </div>
            <div>
              <label className={lbl}>Tanggal Kedaluwarsa</label>
              <input name="expiry_date" type="date" className={input} />
            </div>
            <div>
              <label className={lbl}>Qty Masuk</label>
              <input name="qty" type="number" min={1} className={input} required />
            </div>
            <div className="md:col-span-2">
              <label className={lbl}>Catatan (opsional)</label>
              <input name="note" className={input} placeholder="No. surat jalan maklon, dsb" />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className={btnPrimary}>
                Simpan Penerimaan
              </button>
            </div>
          </form>
        )}
      </Card>

      <Card title="Riwayat Penerimaan Terbaru">
        {movements.length === 0 ? (
          <EmptyState text="Belum ada penerimaan barang." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Waktu</th>
                <th className={th}>Produk</th>
                <th className={th}>Batch</th>
                <th className={`${th} text-right`}>Qty</th>
                <th className={th}>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className={td}>{formatDateTime(m.occurred_at)}</td>
                  <td className={td}>
                    {m.product_sku} -- {m.product_name}
                  </td>
                  <td className={td}>{m.batch_code}</td>
                  <td className={`${td} text-right`}>+{m.quantity}</td>
                  <td className={td}>{m.note ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
