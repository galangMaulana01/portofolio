import { listProducts } from "@/lib/stok/products";
import { listBundleRecipes } from "@/lib/stok/bundles";
import { Card, EmptyState, btnPrimary, input, label as lbl, table, td, th } from "@/components/stok/ui";
import { createBundleAction, createProductAction } from "./actions";

export const dynamic = "force-dynamic";

const MAX_BUNDLE_ITEMS = 6;

export default async function ProdukPage() {
  const [products, bundles] = await Promise.all([listProducts(), listBundleRecipes()]);

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">Produk & Bundle</h1>
      <p className="text-sm text-slate-500 mb-6">
        Bundle dihitung satuan -- tidak ada stok bundle. Listing paket di marketplace dipecah menjadi produk satuan
        lewat resep di bawah, saat data pesanan masuk.
      </p>

      <div className="grid md:grid-cols-2 gap-6">
        <Card title="Tambah Produk">
          <form action={createProductAction} className="space-y-3">
            <div>
              <label className={lbl}>SKU</label>
              <input name="sku" className={input} placeholder="SKN-001" required />
            </div>
            <div>
              <label className={lbl}>Nama Produk</label>
              <input name="name" className={input} placeholder="Facial Wash 100ml" required />
            </div>
            <button type="submit" className={btnPrimary}>
              Simpan Produk
            </button>
          </form>
        </Card>

        <Card title="Daftar Produk">
          {products.length === 0 ? (
            <EmptyState text="Belum ada produk." />
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <table className={table}>
                <thead>
                  <tr>
                    <th className={th}>SKU</th>
                    <th className={th}>Nama</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className={`${td} font-mono text-xs`}>{p.sku}</td>
                      <td className={td}>{p.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title="Definisikan Resep Bundle">
        <form action={createBundleAction} className="space-y-3">
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className={lbl}>SKU Listing Bundle (di Shopee/TikTok)</label>
              <input name="bundle_sku" className={input} placeholder="PAKET-HEMAT-3IN1" required />
            </div>
            <div>
              <label className={lbl}>Label (opsional)</label>
              <input name="label" className={input} placeholder="Paket Hemat 3in1" />
            </div>
          </div>

          <p className={lbl}>Komponen produk satuan (isi baris yang dipakai saja)</p>
          <div className="space-y-2">
            {Array.from({ length: MAX_BUNDLE_ITEMS }).map((_, i) => (
              <div key={i} className="flex gap-2 items-center">
                <select name={`item_product_${i}`} className={input} defaultValue="">
                  <option value="">-- pilih produk --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} -- {p.name}
                    </option>
                  ))}
                </select>
                <input
                  name={`item_qty_${i}`}
                  type="number"
                  min={1}
                  className={`${input} w-28`}
                  placeholder="qty"
                />
              </div>
            ))}
          </div>

          <button type="submit" className={btnPrimary}>
            Simpan Resep Bundle
          </button>
        </form>
      </Card>

      <Card title="Resep Bundle Terdaftar">
        {bundles.length === 0 ? (
          <EmptyState text="Belum ada resep bundle." />
        ) : (
          <div className="space-y-4">
            {bundles.map((bundle) => (
              <div key={bundle.id} className="border border-slate-200 rounded-md p-3">
                <p className="font-semibold">
                  {bundle.bundle_sku} {bundle.label && <span className="text-slate-500">-- {bundle.label}</span>}
                </p>
                <ul className="text-sm text-slate-600 list-disc pl-5 mt-1">
                  {bundle.items.map((item) => (
                    <li key={item.id}>
                      {item.qty_per_bundle}x {item.product_sku} -- {item.product_name}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
