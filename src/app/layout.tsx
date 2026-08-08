import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
                  className="px-3 py-1.5 rounded hover:bg-white/10 whitespace-nowrap"
                >
                  {item.label}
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
