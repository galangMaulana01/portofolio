import Link from "next/link";

const NAV = [
  { href: "/stok", label: "Dashboard" },
  { href: "/stok/simulasi", label: "Simulasi Marketplace" },
  { href: "/stok/retur", label: "Retur" },
  { href: "/stok/masuk", label: "Barang Masuk" },
  { href: "/stok/keluar", label: "Keluar Manual" },
  { href: "/stok/opname", label: "Stok Opname" },
  { href: "/stok/ledger", label: "Rekonsiliasi" },
  { href: "/stok/produk", label: "Produk & Bundle" },
];

export default function StokLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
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
    </div>
  );
}
