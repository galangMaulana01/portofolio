import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getHealthFlags } from "@/lib/stok/health";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sistem Rekonsiliasi Stok",
  description:
    "Sistem pencatatan & rekonsiliasi stok untuk brand skincare Indonesia -- setiap pergerakan barang tercatat dan bisa ditelusuri.",
};

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/simulasi", label: "Simulasi Marketplace" },
  { href: "/retur", label: "Retur" },
  { href: "/masuk", label: "Barang Masuk" },
  { href: "/keluar", label: "Keluar Manual" },
  { href: "/opname", label: "Stok Opname" },
  { href: "/ledger", label: "Rekonsiliasi" },
  { href: "/produk", label: "Produk & Bundle" },
];

/**
 * Badge notifikasi di nav murni in-app (tidak ada email/push -- itu butuh
 * layanan pihak ketiga yang di luar cakupan MVP fase 1). Dihitung dari
 * flag yang sama dengan kartu "Pemeriksaan Konsistensi Harian" di Dashboard,
 * supaya operator sadar ada yang perlu diperiksa tanpa harus buka Dashboard
 * dulu. Dibungkus try/catch agar error di sini tidak merusak seluruh layout.
 */
async function getNotificationCount(): Promise<number> {
  try {
    const health = await getHealthFlags();
    return (
      health.negativeBatches.length +
      health.staleReservedOrders.length +
      health.stalePendingReturns.length +
      health.tiktokClaimsDueSoon.length +
      health.expiringBatches.length
    );
  } catch {
    return 0;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const notificationCount = await getNotificationCount();

  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <header className="bg-slate-900 text-white">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-1">
            <span className="font-bold mr-4 whitespace-nowrap">Sistem Rekonsiliasi Stok</span>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative px-3 py-1.5 rounded hover:bg-white/10 whitespace-nowrap"
                >
                  {item.label}
                  {item.href === "/" && notificationCount > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-red-500 text-white text-[11px] font-bold px-1.5 py-0.5 align-middle">
                      {notificationCount}
                    </span>
                  )}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
