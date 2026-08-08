# Sistem Rekonsiliasi Stok

Submission untuk bounty VibeDev: **Sistem Rekonsiliasi Stok untuk Brand Skincare Indonesia**.

Stack: **Next.js (App Router) + TypeScript + Supabase (Postgres)**, sesuai ketentuan brief.

## Prinsip inti

> Tidak ada angka stok yang berubah tanpa jejak.

Tidak ada kolom "jumlah stok" yang di-mutate di tabel manapun. Satu-satunya sumber kebenaran adalah
`stock_movements` -- buku besar append-only. Semua saldo (per produk, per batch) dihitung dengan
`SUM(quantity)` dari tabel ini lewat view `v_product_balances` / `v_batch_balances`. Setiap baris ledger
punya `reference_type` + `reference_id` yang menunjuk balik ke order/retur/opname/penerimaan maklon yang
memicunya, sehingga selisih apa pun bisa di-drill sampai ketemu sumbernya di halaman **Rekonsiliasi**
(`/ledger`).

Fungsi mutasi (`fefo_outbound`, `fulfill_order`, `create_return`, `resolve_return`,
`start_opname_session`, `apply_opname_session`, `receive_maklon`) ditulis sebagai fungsi Postgres
(`supabase/migrations/0001_init.sql`) supaya atomik dalam satu transaksi -- bukan beberapa round-trip
terpisah dari sisi aplikasi yang bisa gagal di tengah jalan.

## Keputusan desain yang diikuti dari brief

- **Barang dihitung keluar saat fisik meninggalkan gudang.** Order berstatus `RESERVED` tidak pernah
  menyentuh ledger. Ledger baru ditulis saat `fulfill_order()` dipanggil (mensimulasikan Shopee `SHIPPED`
  / TikTok `IN_TRANSIT`). Konsekuensinya: pembatalan sebelum titik itu otomatis tidak pernah jadi
  kebocoran, karena tidak ada apa pun yang perlu "dikembalikan".
- **FEFO otomatis, operator tidak pernah pilih batch.** `fefo_outbound()` dipakai oleh SEMUA jalur keluar
  (manual maupun marketplace) -- satu fungsi, satu logika alokasi.
- **Bundle dihitung satuan.** `bundle_recipes` + `bundle_recipe_items` (didefinisikan admin di halaman
  Produk & Bundle) meng-expand listing bundle jadi produk satuan sebelum FEFO dijalankan.
- **Kondisi retur diputuskan gudang secara manual** (halaman Retur) -- hanya kondisi "layak jual" yang
  menambah stok; "rusak"/"hilang" tetap tercatat di ledger (qty 0) supaya jejaknya tetap terlihat saat
  drill-down, tapi tidak menambah stok yang bisa dijual.
- **Tanpa integrasi API marketplace.** Halaman **Simulasi Marketplace** (`/simulasi`) punya tombol
  untuk membuat pesanan, menandai terkirim, membatalkan, dan mensimulasikan retur -- semuanya lewat
  fungsi service yang sama (`src/lib/stok/marketplace.ts`) yang nanti dipakai webhook API sungguhan, jadi
  tombol tinggal diganti tanpa mengubah logika inti. Impor CSV (`channel,external_order_id,listing_sku,quantity`)
  tersedia sebagai jalur masuk data alternatif di halaman yang sama.
- **Tanpa pencatatan harga.** Semua kolom quantity murni jumlah barang.

## Struktur kode

```
supabase/migrations/0001_init.sql   Skema, view saldo, dan seluruh fungsi mutasi
src/lib/stok/                       Domain service layer (satu file per area, semua akses Supabase lewat sini)
src/lib/supabase/server.ts          Client Supabase server-only (service role key)
src/app/                            Halaman-halaman (App Router, Server Components + Server Actions)
```

Halaman yang ada: Dashboard, Simulasi Marketplace, Retur, Barang Masuk (maklon), Keluar Manual,
Stok Opname, Rekonsiliasi (drill-down ledger), Produk & Bundle.

## Setup

### 1. Buat project Supabase

Buat project baru di [supabase.com](https://supabase.com), lalu jalankan isi
`supabase/migrations/0001_init.sql` di **SQL Editor** project tersebut (atau via Supabase CLI:
`supabase db push` setelah `supabase link`).

Migration ini membuat seluruh tabel dengan **Row Level Security aktif tanpa policy** (default deny total).
Aplikasi mengakses database sepenuhnya dari server memakai *service role key* (yang bypass RLS), sehingga
kalau *anon key* project ini pernah bocor, tidak ada satu baris pun yang bisa diakses publik.

### 2. Environment variables

Copy `.env.example` ke `.env.local` dan isi dari **Project Settings > API**:

```
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

Kedua variabel ini **server-only** (tidak diprefix `NEXT_PUBLIC_`) -- tidak ada key yang pernah dikirim
ke browser.

### 3. Jalankan lokal

```
npm install
npm run dev
```

Buka `http://localhost:3000`.

### 3.5. (Opsional) Isi data contoh

Supaya aplikasi tidak kosong saat pertama dibuka, jalankan `supabase/seed.sql` di **SQL Editor**
(setelah migration) -- isinya 5 produk skincare contoh, beberapa batch dengan variasi tanggal
kedaluwarsa, dan 1 resep bundle. Aman dijalankan berkali-kali (idempoten, tidak dobel data kalau
di-run ulang).

### 4. Deploy ke Vercel

1. Import repo ini ke Vercel.
2. Set environment variables `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di project settings Vercel
   (Production + Preview).
3. Deploy.

## Cara demo cepat

1. **Produk & Bundle** -- tambah 2-3 produk, opsional 1 resep bundle.
2. **Barang Masuk** -- catat penerimaan maklon (kode batch + tanggal kedaluwarsa) untuk tiap produk.
3. **Simulasi Marketplace** -- buat pesanan (Shopee/TikTok), lalu klik "Tandai SHIPPED/IN_TRANSIT" --
   perhatikan saldo di Dashboard berkurang dan batch yang dipakai (FEFO) muncul di Rekonsiliasi.
4. Di order yang sama, klik "Simulasikan retur" -> buka halaman **Retur** -> tetapkan kondisi
   (layak jual/rusak/hilang) -> lihat efeknya ke saldo.
5. **Stok Opname** -- mulai sesi, input hitung fisik yang sengaja beda dari saldo sistem, terapkan
   koreksi, lalu cek di **Rekonsiliasi** bahwa koreksi itu muncul sebagai baris ledger yang bisa
   ditelusuri balik ke sesi opname-nya.

## Notifikasi & pengingat: keputusan desain

Notifikasi barang mendekati kedaluwarsa dan pengingat klaim TikTok **ada dan aktif**, tapi
pengirimannya murni **in-app** -- badge merah di nav (jumlah total kejanggalan) dan rincian lengkap
di kartu "Pemeriksaan Konsistensi Harian" pada Dashboard. Tidak ada email/push/SMS yang benar-benar
terkirim, karena itu butuh layanan pihak ketiga (mis. Resend/Twilio) dan kredensialnya -- di luar
cakupan yang bisa dipenuhi tanpa akses akun tersebut. Keduanya dihitung dari query yang sama; kalau
nanti mau ditambah pengiriman email, tinggal panggil `getHealthFlags()` dari cron job dan kirim
hasilnya lewat provider pilihan, tanpa mengubah logika perhitungannya.

Pemeriksaan konsistensi harian saat ini dijalankan on-demand setiap halaman dibuka (bukan cron
terjadwal) -- cukup untuk demo, dan di produksi tinggal dipanggil dari cron harian yang menulis
hasilnya ke tempat yang sama.
