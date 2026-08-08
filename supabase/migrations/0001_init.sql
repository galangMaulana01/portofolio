-- Sistem Rekonsiliasi Stok
-- Prinsip inti: tidak ada angka stok yang berubah tanpa jejak.
-- stock_movements adalah satu-satunya sumber kebenaran untuk jumlah stok --
-- tidak ada kolom "stock quantity" yang di-mutate di tabel lain; semua saldo
-- dihitung dengan SUM(quantity) dari ledger ini. Semua fungsi mutasi di bawah
-- HANYA menambah baris ke ledger, tidak pernah mengubah/menghapus baris lama.

create extension if not exists pgcrypto;

-- =========================================================================
-- 1. Produk & Batch
-- =========================================================================

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  batch_code text not null,
  expiry_date date,
  created_at timestamptz not null default now(),
  unique (product_id, batch_code)
);
create index idx_batches_product on batches(product_id);
create index idx_batches_expiry on batches(expiry_date);

-- Resep bundle: satu listing marketplace (bundle_sku) dipecah jadi produk
-- satuan saat data pesanan masuk. Didefinisikan admin, bukan otomatis.
create table bundle_recipes (
  id uuid primary key default gen_random_uuid(),
  bundle_sku text not null unique,
  label text,
  created_at timestamptz not null default now()
);

create table bundle_recipe_items (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references bundle_recipes(id) on delete cascade,
  product_id uuid not null references products(id),
  qty_per_bundle integer not null check (qty_per_bundle > 0),
  unique (recipe_id, product_id)
);

-- =========================================================================
-- 2. Buku besar pergerakan stok (LEDGER) -- pusat dari segalanya
-- =========================================================================

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  product_id uuid not null references products(id),
  batch_id uuid not null references batches(id),
  quantity integer not null,
  movement_type text not null check (movement_type in (
    'INBOUND_MAKLON',
    'OUTBOUND_SALE_OFFLINE',
    'OUTBOUND_BONUS',
    'OUTBOUND_PROMO',
    'OUTBOUND_SAMPLE',
    'OUTBOUND_DAMAGED',
    'OUTBOUND_EXPIRED',
    'OUTBOUND_MARKETPLACE',
    'RETURN_SELLABLE',
    'RETURN_DAMAGED',
    'RETURN_LOST',
    'OPNAME_ADJUSTMENT'
  )),
  -- reference_type/reference_id: pointer polimorfik ke record yang memicu
  -- pergerakan ini (order_item, return, opname_line, maklon_receipt, manual).
  -- Sengaja tanpa FK (polimorfik) -- ini murni jejak audit, bukan kunci relasi.
  reference_type text,
  reference_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index idx_movements_product on stock_movements(product_id);
create index idx_movements_batch on stock_movements(batch_id);
create index idx_movements_type on stock_movements(movement_type);
create index idx_movements_reference on stock_movements(reference_type, reference_id);
create index idx_movements_occurred on stock_movements(occurred_at);

-- Saldo per batch & per produk -- SELALU dihitung dari ledger, tidak pernah
-- disimpan sebagai angka terpisah yang bisa "lupa" diupdate.
create view v_batch_balances as
select
  b.id as batch_id,
  b.product_id,
  b.batch_code,
  b.expiry_date,
  coalesce(sum(sm.quantity), 0)::int as qty
from batches b
left join stock_movements sm on sm.batch_id = b.id
group by b.id, b.product_id, b.batch_code, b.expiry_date;

create view v_product_balances as
select
  p.id as product_id,
  p.sku,
  p.name,
  coalesce(sum(sm.quantity), 0)::int as qty
from products p
left join stock_movements sm on sm.product_id = p.id
group by p.id, p.sku, p.name;

-- =========================================================================
-- 3. Pesanan marketplace (simulasi Shopee/TikTok)
-- =========================================================================

-- Pesanan RESERVED tidak menyentuh ledger sama sekali -- itu murni reservasi.
-- Ledger hanya ditulis saat status berpindah ke FULFILLED (Shopee SHIPPED /
-- TikTok IN_TRANSIT). Ini yang membuat "pesanan batal" secara struktural
-- tidak pernah jadi kebocoran: kalau belum FULFILLED, tidak ada apa pun yang
-- perlu "dikembalikan" karena tidak pernah dicatat keluar.
create table marketplace_orders (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('SHOPEE', 'TIKTOK')),
  external_order_id text not null,
  status text not null default 'RESERVED' check (status in ('RESERVED', 'FULFILLED', 'CANCELLED')),
  marketplace_status text,
  created_at timestamptz not null default now(),
  fulfilled_at timestamptz,
  cancelled_at timestamptz,
  unique (channel, external_order_id)
);
create index idx_orders_status on marketplace_orders(status);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references marketplace_orders(id) on delete cascade,
  listing_sku text not null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);
create index idx_order_items_order on order_items(order_id);

-- Jejak alokasi batch aktual saat order_item difulfill -- dibutuhkan untuk
-- tahu batch mana yang harus "dikembalikan" saat retur terjadi.
create table order_item_allocations (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  product_id uuid not null references products(id),
  batch_id uuid not null references batches(id),
  quantity integer not null check (quantity > 0),
  stock_movement_id uuid not null references stock_movements(id),
  created_at timestamptz not null default now()
);
create index idx_allocations_item on order_item_allocations(order_item_id);
create index idx_allocations_product on order_item_allocations(product_id);

-- =========================================================================
-- 4. Retur
-- =========================================================================

create table returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references marketplace_orders(id),
  product_id uuid not null references products(id),
  batch_id uuid not null references batches(id),
  quantity integer not null check (quantity > 0),
  channel text not null check (channel in ('SHOPEE', 'TIKTOK')),
  condition text not null default 'PENDING' check (condition in ('PENDING', 'SELLABLE', 'DAMAGED', 'LOST')),
  claim_deadline date,
  claimed_at timestamptz,
  resolved_at timestamptz,
  stock_movement_id uuid references stock_movements(id),
  created_at timestamptz not null default now()
);
create index idx_returns_condition on returns(condition);
create index idx_returns_claim_deadline on returns(claim_deadline);

-- =========================================================================
-- 5. Stok opname
-- =========================================================================

create table opname_sessions (
  id uuid primary key default gen_random_uuid(),
  label text,
  status text not null default 'OPEN' check (status in ('OPEN', 'APPLIED')),
  started_at timestamptz not null default now(),
  applied_at timestamptz
);

create table opname_lines (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references opname_sessions(id) on delete cascade,
  product_id uuid not null references products(id),
  batch_id uuid not null references batches(id),
  system_qty integer not null,
  counted_qty integer,
  diff_qty integer generated always as (counted_qty - system_qty) stored,
  note text,
  stock_movement_id uuid references stock_movements(id),
  created_at timestamptz not null default now(),
  unique (session_id, batch_id)
);
create index idx_opname_lines_session on opname_lines(session_id);

-- =========================================================================
-- 6. Fungsi mutasi (semua atomik dalam satu transaksi implisit per call)
-- =========================================================================

-- Alokasi FEFO generik untuk SEMUA jenis keluar (manual maupun marketplace).
-- Operator tidak pernah memilih batch -- fungsi ini yang mengalokasikan ke
-- batch dengan expiry_date terdekat lebih dulu, lintas batch bila perlu.
create or replace function fefo_outbound(
  p_product_id uuid,
  p_qty integer,
  p_movement_type text,
  p_reference_type text default null,
  p_reference_id uuid default null,
  p_note text default null
) returns setof stock_movements
language plpgsql
as $$
declare
  remaining integer := p_qty;
  rec record;
  take integer;
  inserted stock_movements;
begin
  if p_qty <= 0 then
    raise exception 'Qty keluar harus lebih besar dari 0';
  end if;

  for rec in
    select bb.batch_id, bb.qty
    from v_batch_balances bb
    where bb.product_id = p_product_id and bb.qty > 0
    order by bb.expiry_date asc nulls last, bb.batch_id
  loop
    exit when remaining <= 0;
    take := least(remaining, rec.qty);

    insert into stock_movements (product_id, batch_id, quantity, movement_type, reference_type, reference_id, note)
    values (p_product_id, rec.batch_id, -take, p_movement_type, p_reference_type, p_reference_id, p_note)
    returning * into inserted;

    return next inserted;
    remaining := remaining - take;
  end loop;

  if remaining > 0 then
    raise exception 'Stok tidak cukup untuk produk %: kurang % unit', p_product_id, remaining;
  end if;

  return;
end;
$$;

-- Barang masuk dari maklon. Batch dibuat otomatis kalau belum ada.
create or replace function receive_maklon(
  p_product_id uuid,
  p_batch_code text,
  p_expiry_date date,
  p_qty integer,
  p_note text default null
) returns stock_movements
language plpgsql
as $$
declare
  v_batch_id uuid;
  v_row stock_movements;
begin
  if p_qty <= 0 then
    raise exception 'Qty masuk harus lebih besar dari 0';
  end if;

  insert into batches (product_id, batch_code, expiry_date)
  values (p_product_id, p_batch_code, p_expiry_date)
  on conflict (product_id, batch_code)
    do update set expiry_date = coalesce(excluded.expiry_date, batches.expiry_date)
  returning id into v_batch_id;

  insert into stock_movements (product_id, batch_id, quantity, movement_type, reference_type, note)
  values (p_product_id, v_batch_id, p_qty, 'INBOUND_MAKLON', 'maklon_receipt', p_note)
  returning * into v_row;

  return v_row;
end;
$$;

-- Fulfillment order: dipanggil saat simulasi menembakkan status SHIPPED
-- (Shopee) / IN_TRANSIT (TikTok). Ini titik dimana barang dianggap benar-benar
-- meninggalkan gudang. Bundle di-expand ke produk satuan lewat bundle_recipes
-- sebelum FEFO allocation, memakai fefo_outbound yang sama dengan jalur manual.
create or replace function fulfill_order(p_order_id uuid)
returns void
language plpgsql
as $$
declare
  v_status text;
  item record;
  comp record;
  v_recipe_id uuid;
  v_product_id uuid;
  v_total_qty integer;
  v_movement stock_movements;
begin
  select status into v_status from marketplace_orders where id = p_order_id;
  if v_status is null then
    raise exception 'Order tidak ditemukan';
  end if;
  if v_status <> 'RESERVED' then
    raise exception 'Order berstatus % tidak bisa difulfill (hanya RESERVED)', v_status;
  end if;

  for item in select * from order_items where order_id = p_order_id loop
    select id into v_recipe_id from bundle_recipes where bundle_sku = item.listing_sku;

    if v_recipe_id is not null then
      for comp in
        select bri.product_id, bri.qty_per_bundle * item.quantity as total_qty
        from bundle_recipe_items bri
        where bri.recipe_id = v_recipe_id
      loop
        for v_movement in
          select * from fefo_outbound(comp.product_id, comp.total_qty, 'OUTBOUND_MARKETPLACE', 'order_item', item.id,
                                       'Bundle ' || item.listing_sku)
        loop
          insert into order_item_allocations (order_item_id, product_id, batch_id, quantity, stock_movement_id)
          values (item.id, comp.product_id, v_movement.batch_id, -v_movement.quantity, v_movement.id);
        end loop;
      end loop;
    else
      select id into v_product_id from products where sku = item.listing_sku;
      if v_product_id is null then
        raise exception 'SKU % tidak dikenal sebagai produk maupun bundle', item.listing_sku;
      end if;
      v_total_qty := item.quantity;

      for v_movement in
        select * from fefo_outbound(v_product_id, v_total_qty, 'OUTBOUND_MARKETPLACE', 'order_item', item.id, null)
      loop
        insert into order_item_allocations (order_item_id, product_id, batch_id, quantity, stock_movement_id)
        values (item.id, v_product_id, v_movement.batch_id, -v_movement.quantity, v_movement.id);
      end loop;
    end if;
  end loop;

  update marketplace_orders
  set status = 'FULFILLED', fulfilled_at = now()
  where id = p_order_id;
end;
$$;

-- Retur diterima: batch diambil dari alokasi asli order tersebut (batch
-- dominan bila alokasi tersebar di >1 batch -- penyederhanaan yang wajar
-- untuk qty retur kecil dibanding qty order). Kondisi masih PENDING sampai
-- gudang menginspeksi fisik barangnya lewat resolve_return().
create or replace function create_return(
  p_order_id uuid,
  p_product_id uuid,
  p_quantity integer
) returns returns
language plpgsql
as $$
declare
  v_channel text;
  v_batch_id uuid;
  v_claim_deadline date;
  v_row returns;
begin
  if p_quantity <= 0 then
    raise exception 'Qty retur harus lebih besar dari 0';
  end if;

  select channel into v_channel from marketplace_orders where id = p_order_id;
  if v_channel is null then
    raise exception 'Order tidak ditemukan';
  end if;

  select oia.batch_id into v_batch_id
  from order_item_allocations oia
  join order_items oi on oi.id = oia.order_item_id
  where oi.order_id = p_order_id and oia.product_id = p_product_id
  order by oia.quantity desc
  limit 1;

  if v_batch_id is null then
    raise exception 'Tidak ada alokasi batch untuk order % produk % -- order mungkin belum difulfill', p_order_id, p_product_id;
  end if;

  if v_channel = 'TIKTOK' then
    v_claim_deadline := (now() + interval '40 days')::date;
  end if;

  insert into returns (order_id, product_id, batch_id, quantity, channel, claim_deadline)
  values (p_order_id, p_product_id, v_batch_id, p_quantity, v_channel, v_claim_deadline)
  returning * into v_row;

  return v_row;
end;
$$;

-- Kondisi retur (layak jual / rusak / hilang) ditentukan gudang secara manual
-- setelah inspeksi fisik, bukan otomatis dari marketplace. Hanya SELLABLE
-- yang menambah stok terjual kembali; DAMAGED/LOST tetap tercatat di ledger
-- (qty 0) supaya jejaknya tetap terlihat saat drill-down, tapi tidak
-- menambah stok yang bisa dijual.
create or replace function resolve_return(
  p_return_id uuid,
  p_condition text
) returns void
language plpgsql
as $$
declare
  r returns;
  v_type text;
  v_movement stock_movements;
begin
  select * into r from returns where id = p_return_id;
  if not found then
    raise exception 'Retur tidak ditemukan';
  end if;
  if r.condition <> 'PENDING' then
    raise exception 'Retur ini sudah diresolusi sebelumnya (%)', r.condition;
  end if;
  if p_condition not in ('SELLABLE', 'DAMAGED', 'LOST') then
    raise exception 'Kondisi tidak valid: %', p_condition;
  end if;

  v_type := case p_condition
    when 'SELLABLE' then 'RETURN_SELLABLE'
    when 'DAMAGED' then 'RETURN_DAMAGED'
    else 'RETURN_LOST'
  end;

  insert into stock_movements (product_id, batch_id, quantity, movement_type, reference_type, reference_id, note)
  values (
    r.product_id,
    r.batch_id,
    case when p_condition = 'SELLABLE' then r.quantity else 0 end,
    v_type, 'return', r.id,
    'Retur order ' || r.order_id::text || ' -- kondisi: ' || p_condition
  )
  returning * into v_movement;

  update returns
  set condition = p_condition, resolved_at = now(), stock_movement_id = v_movement.id
  where id = p_return_id;
end;
$$;

-- Mulai sesi stok opname: snapshot saldo sistem SEKARANG untuk setiap batch,
-- supaya "system_qty" pada baris opname tidak ikut bergerak walau ada
-- pergerakan stok baru masuk selama proses hitung fisik berlangsung.
create or replace function start_opname_session(p_label text default null)
returns uuid
language plpgsql
as $$
declare
  v_session_id uuid;
begin
  insert into opname_sessions (label) values (p_label) returning id into v_session_id;

  insert into opname_lines (session_id, product_id, batch_id, system_qty)
  select v_session_id, b.product_id, b.id, bb.qty
  from batches b
  join v_batch_balances bb on bb.batch_id = b.id;

  return v_session_id;
end;
$$;

-- Terapkan hasil opname: setiap baris dengan selisih (counted <> system)
-- menulis satu koreksi ke ledger (OPNAME_ADJUSTMENT), tertaut ke baris
-- opname-nya sendiri supaya bisa ditelusuri balik nanti.
create or replace function apply_opname_session(p_session_id uuid)
returns void
language plpgsql
as $$
declare
  v_status text;
  ln record;
  v_movement stock_movements;
begin
  select status into v_status from opname_sessions where id = p_session_id;
  if v_status is null then
    raise exception 'Sesi opname tidak ditemukan';
  end if;
  if v_status <> 'OPEN' then
    raise exception 'Sesi opname ini sudah diterapkan';
  end if;

  for ln in
    select * from opname_lines
    where session_id = p_session_id and counted_qty is not null and counted_qty <> system_qty
  loop
    insert into stock_movements (product_id, batch_id, quantity, movement_type, reference_type, reference_id, note)
    values (ln.product_id, ln.batch_id, ln.counted_qty - ln.system_qty, 'OPNAME_ADJUSTMENT', 'opname_line', ln.id,
            'Koreksi stok opname')
    returning * into v_movement;

    update opname_lines set stock_movement_id = v_movement.id where id = ln.id;
  end loop;

  update opname_sessions set status = 'APPLIED', applied_at = now() where id = p_session_id;
end;
$$;

-- =========================================================================
-- 7. Keamanan: tidak ada akses publik. Semua akses lewat server dengan
--    service role key (RLS di-enable, tanpa policy = default deny total).
-- =========================================================================

alter table products enable row level security;
alter table batches enable row level security;
alter table bundle_recipes enable row level security;
alter table bundle_recipe_items enable row level security;
alter table stock_movements enable row level security;
alter table marketplace_orders enable row level security;
alter table order_items enable row level security;
alter table order_item_allocations enable row level security;
alter table returns enable row level security;
alter table opname_sessions enable row level security;
alter table opname_lines enable row level security;
