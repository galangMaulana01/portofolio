-- Data contoh (opsional) supaya aplikasi tidak kosong saat pertama dibuka.
-- Aman dijalankan berkali-kali: setiap batch di-skip kalau kode batchnya
-- sudah ada (receive_maklon sendiri TIDAK idempoten untuk stock_movements --
-- setiap call menambah movement baru, sesuai perilaku aslinya untuk
-- penerimaan sungguhan -- jadi di sini kita jaga manual per baris).
-- Jalankan di SQL Editor Supabase SETELAH 0001_init.sql.

insert into products (sku, name) values
  ('FW-100', 'Facial Wash 100ml'),
  ('TN-60', 'Toner 60ml'),
  ('SR-30', 'Serum Niacinamide 30ml'),
  ('SS-50', 'Sunscreen SPF50 50ml'),
  ('MC-40', 'Moisturizer Cream 40gr')
on conflict (sku) do nothing;

do $$
declare
  v_fw uuid; v_tn uuid; v_sr uuid; v_ss uuid; v_mc uuid;
begin
  select id into v_fw from products where sku = 'FW-100';
  select id into v_tn from products where sku = 'TN-60';
  select id into v_sr from products where sku = 'SR-30';
  select id into v_ss from products where sku = 'SS-50';
  select id into v_mc from products where sku = 'MC-40';

  if not exists (select 1 from batches where product_id = v_fw and batch_code = 'FW-2026-06') then
    perform receive_maklon(v_fw, 'FW-2026-06', (current_date + interval '20 days')::date, 150, 'seed demo');
  end if;
  if not exists (select 1 from batches where product_id = v_fw and batch_code = 'FW-2026-08') then
    perform receive_maklon(v_fw, 'FW-2026-08', (current_date + interval '180 days')::date, 200, 'seed demo');
  end if;

  if not exists (select 1 from batches where product_id = v_tn and batch_code = 'TN-2026-07') then
    perform receive_maklon(v_tn, 'TN-2026-07', (current_date + interval '45 days')::date, 120, 'seed demo');
  end if;

  if not exists (select 1 from batches where product_id = v_sr and batch_code = 'SR-2026-05') then
    perform receive_maklon(v_sr, 'SR-2026-05', (current_date + interval '10 days')::date, 80, 'seed demo');
  end if;
  if not exists (select 1 from batches where product_id = v_sr and batch_code = 'SR-2026-08') then
    perform receive_maklon(v_sr, 'SR-2026-08', (current_date + interval '365 days')::date, 300, 'seed demo');
  end if;

  if not exists (select 1 from batches where product_id = v_ss and batch_code = 'SS-2026-07') then
    perform receive_maklon(v_ss, 'SS-2026-07', (current_date + interval '90 days')::date, 250, 'seed demo');
  end if;

  if not exists (select 1 from batches where product_id = v_mc and batch_code = 'MC-2026-08') then
    perform receive_maklon(v_mc, 'MC-2026-08', (current_date + interval '270 days')::date, 100, 'seed demo');
  end if;

  insert into bundle_recipes (bundle_sku, label) values
    ('PAKET-GLOWUP-3IN1', 'Paket Glow Up 3in1')
  on conflict (bundle_sku) do nothing;

  insert into bundle_recipe_items (recipe_id, product_id, qty_per_bundle)
  select r.id, v.product_id, v.qty
  from bundle_recipes r
  cross join (values (v_fw, 1), (v_tn, 1), (v_sr, 1)) as v(product_id, qty)
  where r.bundle_sku = 'PAKET-GLOWUP-3IN1'
  on conflict (recipe_id, product_id) do nothing;
end;
$$;
