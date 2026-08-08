import { listReturns } from "@/lib/stok/returns";
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  btnDanger,
  btnPrimary,
  btnSecondary,
  formatDate,
  formatDateTime,
  table,
  td,
  th,
} from "@/components/stok/ui";
import { resolveReturnAction } from "./actions";

export const dynamic = "force-dynamic";

function conditionBadge(condition: string) {
  if (condition === "PENDING") return <Badge tone="yellow">PENDING</Badge>;
  if (condition === "SELLABLE") return <Badge tone="green">Layak jual</Badge>;
  if (condition === "DAMAGED") return <Badge tone="red">Rusak</Badge>;
  return <Badge tone="gray">Hilang</Badge>;
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

export default async function ReturPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, allReturns] = await Promise.all([searchParams, listReturns()]);
  const pending = allReturns.filter((r) => r.condition === "PENDING");
  const resolved = allReturns.filter((r) => r.condition !== "PENDING");

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Retur</h1>
      <p className="text-sm text-slate-500 mb-6">
        Kondisi retur (layak jual / rusak / hilang) ditentukan gudang secara manual setelah inspeksi fisik -- bukan
        otomatis dari marketplace. Hanya kondisi &quot;layak jual&quot; yang menambah stok kembali.
      </p>
      <ErrorBanner message={error} />

      <Card title={`Menunggu Inspeksi Gudang (${pending.length})`}>
        {pending.length === 0 ? (
          <EmptyState text="Tidak ada retur yang menunggu inspeksi." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Diterima</th>
                <th className={th}>Order</th>
                <th className={th}>Produk</th>
                <th className={`${th} text-right`}>Qty</th>
                <th className={th}>Channel</th>
                <th className={th}>Batas Klaim TikTok</th>
                <th className={th}>Kondisi Fisik</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((r) => {
                const daysLeft = daysUntil(r.claim_deadline);
                return (
                  <tr key={r.id}>
                    <td className={td}>{formatDateTime(r.created_at)}</td>
                    <td className={`${td} font-mono text-xs`}>{r.external_order_id}</td>
                    <td className={td}>
                      {r.product_sku} -- {r.product_name}
                    </td>
                    <td className={`${td} text-right`}>{r.quantity}</td>
                    <td className={td}>{r.channel}</td>
                    <td className={td}>
                      {r.claim_deadline ? (
                        <span className={daysLeft !== null && daysLeft <= 5 ? "text-red-600 font-semibold" : ""}>
                          {formatDate(r.claim_deadline)}
                          {daysLeft !== null && ` (${daysLeft} hari)`}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className={td}>
                      <div className="flex gap-1">
                        <form action={resolveReturnAction}>
                          <input type="hidden" name="return_id" value={r.id} />
                          <input type="hidden" name="condition" value="SELLABLE" />
                          <button type="submit" className={btnPrimary}>
                            Layak Jual
                          </button>
                        </form>
                        <form action={resolveReturnAction}>
                          <input type="hidden" name="return_id" value={r.id} />
                          <input type="hidden" name="condition" value="DAMAGED" />
                          <button type="submit" className={btnSecondary}>
                            Rusak
                          </button>
                        </form>
                        <form action={resolveReturnAction}>
                          <input type="hidden" name="return_id" value={r.id} />
                          <input type="hidden" name="condition" value="LOST" />
                          <button type="submit" className={btnDanger}>
                            Hilang
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Card title="Riwayat Retur Terselesaikan">
        {resolved.length === 0 ? (
          <EmptyState text="Belum ada retur yang terselesaikan." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Diselesaikan</th>
                <th className={th}>Order</th>
                <th className={th}>Produk</th>
                <th className={`${th} text-right`}>Qty</th>
                <th className={th}>Kondisi</th>
              </tr>
            </thead>
            <tbody>
              {resolved.map((r) => (
                <tr key={r.id}>
                  <td className={td}>{formatDateTime(r.resolved_at)}</td>
                  <td className={`${td} font-mono text-xs`}>{r.external_order_id}</td>
                  <td className={td}>
                    {r.product_sku} -- {r.product_name}
                  </td>
                  <td className={`${td} text-right`}>{r.quantity}</td>
                  <td className={td}>{conditionBadge(r.condition)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
