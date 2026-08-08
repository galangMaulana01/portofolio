import { getOpnameSession } from "@/lib/stok/opname";
import {
  Badge,
  Card,
  ErrorBanner,
  btnPrimary,
  btnSecondary,
  formatDate,
  input,
  table,
  td,
  th,
} from "@/components/stok/ui";
import { applyOpnameSessionAction, saveCountsAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function OpnameSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { session, lines } = await getOpnameSession(id);

  const diffCount = lines.filter((l) => l.diff_qty !== null && l.diff_qty !== 0).length;
  const boundSaveCounts = saveCountsAction.bind(null, id);
  const boundApply = applyOpnameSessionAction.bind(null, id);

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Sesi Opname: {session.label ?? "(tanpa label)"}</h1>
      <p className="text-sm text-slate-500 mb-6">
        Status:{" "}
        {session.status === "OPEN" ? <Badge tone="yellow">OPEN</Badge> : <Badge tone="green">APPLIED</Badge>}
        {session.status === "OPEN" && diffCount > 0 && (
          <span className="ml-2 text-amber-700">{diffCount} baris punya selisih</span>
        )}
      </p>
      <ErrorBanner message={error} />

      <Card
        title="Input Hitung Fisik"
        action={
          session.status === "OPEN" ? (
            <form action={boundApply}>
              <button type="submit" className={btnPrimary}>
                Terapkan Koreksi ke Ledger
              </button>
            </form>
          ) : (
            <span className="text-sm text-slate-500">Sudah diterapkan {session.applied_at && `pada ${session.applied_at}`}</span>
          )
        }
      >
        <form action={boundSaveCounts}>
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Produk</th>
                <th className={th}>Batch</th>
                <th className={th}>Kedaluwarsa</th>
                <th className={`${th} text-right`}>Saldo Sistem</th>
                <th className={`${th} text-right`}>Hitung Fisik</th>
                <th className={`${th} text-right`}>Selisih</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className={td}>
                    {line.product_sku} -- {line.product_name}
                  </td>
                  <td className={td}>{line.batch_code}</td>
                  <td className={td}>{formatDate(line.expiry_date)}</td>
                  <td className={`${td} text-right`}>{line.system_qty}</td>
                  <td className={`${td} text-right`}>
                    {session.status === "OPEN" ? (
                      <input
                        name={`qty_${line.id}`}
                        type="number"
                        defaultValue={line.counted_qty ?? ""}
                        className={`${input} w-24 text-right`}
                      />
                    ) : (
                      line.counted_qty ?? "-"
                    )}
                  </td>
                  <td
                    className={`${td} text-right font-medium ${
                      line.diff_qty === null
                        ? "text-slate-400"
                        : line.diff_qty === 0
                        ? "text-slate-500"
                        : line.diff_qty > 0
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    {line.diff_qty === null ? "-" : line.diff_qty > 0 ? `+${line.diff_qty}` : line.diff_qty}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {session.status === "OPEN" && (
            <button type="submit" className={`${btnSecondary} mt-3`}>
              Simpan Hitungan
            </button>
          )}
        </form>
      </Card>
    </div>
  );
}
