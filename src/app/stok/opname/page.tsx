import Link from "next/link";
import { listOpnameSessions } from "@/lib/stok/opname";
import { Badge, Card, EmptyState, btnPrimary, formatDateTime, input, label as lbl, table, td, th } from "@/components/stok/ui";
import { startOpnameSessionAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function OpnamePage() {
  const sessions = await listOpnameSessions();

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Stok Opname</h1>
      <p className="text-sm text-slate-500 mb-6">
        Saldo sistem di-snapshot begitu sesi dimulai, supaya hasil hitung fisik dibandingkan dengan angka yang tidak
        ikut bergerak selama proses opname berjalan.
      </p>

      <Card title="Mulai Sesi Baru">
        <form action={startOpnameSessionAction} className="flex gap-2 items-end">
          <div className="flex-1">
            <label className={lbl}>Label (opsional)</label>
            <input name="label" className={input} placeholder="Opname Gudang Utama - Agustus 2026" />
          </div>
          <button type="submit" className={btnPrimary}>
            Mulai Opname
          </button>
        </form>
      </Card>

      <Card title="Riwayat Sesi Opname">
        {sessions.length === 0 ? (
          <EmptyState text="Belum ada sesi opname." />
        ) : (
          <table className={table}>
            <thead>
              <tr>
                <th className={th}>Label</th>
                <th className={th}>Dimulai</th>
                <th className={th}>Status</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className={td}>{s.label ?? "(tanpa label)"}</td>
                  <td className={td}>{formatDateTime(s.started_at)}</td>
                  <td className={td}>
                    {s.status === "OPEN" ? <Badge tone="yellow">OPEN</Badge> : <Badge tone="green">APPLIED</Badge>}
                  </td>
                  <td className={td}>
                    <Link href={`/stok/opname/${s.id}`} className="underline text-sm">
                      Buka
                    </Link>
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
