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
import { MANUAL_OUTBOUND_TYPES, MOVEMENT_TYPE_LABELS } from "@/lib/stok/types";
import { recordManualOutboundAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function KeluarManualPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, products, movements] = await Promise.all([
    searchParams,
    listProducts(),
    listMovements({ referenceType: "manual", limit: 30 }),
  ]);

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Keluar Manual</h1>
      <p className="text-sm text-slate-500 mb-6">
        Penjualan offline dan bonus sama-sama input manual, tapi artinya beda -- pilih alasan yang sesuai. Batch
        dialokasikan otomatis lewat FEFO, operator tidak memilih batch sendiri.
      </p>
      <ErrorBanner message={error} />

      <Card title="Catat Keluar">
        {products.length === 0 ? (
          <EmptyState text="Belum ada produk." />
        ) : (
          <form action={recordManualOutboundAction} className="grid md:grid-cols-2 gap-3">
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
              <label className={lbl}>Alasan Keluar</label>
              <select name="type" className={input} required defaultValue="">
                <option value="" disabled>
                  -- pilih alasan --
                </option>
                {MANUAL_OUTBOUND_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {MOVEMENT_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={lbl}>Qty</label>
              <input name="qty" type="number" min={1} className={input} required />
            </div>
            <div>
              <label className={lbl}>Catatan (opsional)</label>
              <input name="note" className={input} placeholder="Detail tambahan" />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className={btnPrimary}>
                Simpan
              </button>
            </div>
          </form>
        )}
      </Card>

      <Card title="Riwayat Keluar Manual Terbaru">
        {movements.length === 0 ? (
          <EmptyState text="Belum ada pergerakan keluar manual." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Waktu</th>
                <th className={th}>Produk</th>
                <th className={th}>Batch</th>
                <th className={th}>Alasan</th>
                <th className={`${th} text-right`}>Qty</th>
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
                  <td className={td}>{MOVEMENT_TYPE_LABELS[m.movement_type]}</td>
                  <td className={`${td} text-right`}>{m.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
