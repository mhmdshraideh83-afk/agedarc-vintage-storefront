-- ARCHIVE storefront backend for the connected Supabase project.
-- Public catalogue rows are readable by everyone; writes are restricted to the configured admin email.
create table if not exists public.arc_archive_products_v1 (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 72),
  category text not null check (category in ('Outerwear','Knitwear','Jerseys','Denim','Tees','Accessories')),
  size text not null default '',
  price numeric(10,2) not null check (price >= 0),
  description text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);

alter table public.arc_archive_products_v1 enable row level security;

drop policy if exists "arc_archive_products_public_read_v1" on public.arc_archive_products_v1;
create policy "arc_archive_products_public_read_v1"
  on public.arc_archive_products_v1 for select
  using (true);

drop policy if exists "arc_archive_products_admin_manage_v1" on public.arc_archive_products_v1;
create policy "arc_archive_products_admin_manage_v1"
  on public.arc_archive_products_v1 for all to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com'))
  with check (lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com'));

grant select on table public.arc_archive_products_v1 to anon;
grant select, insert, update, delete on table public.arc_archive_products_v1 to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arc-archive-storefront-images-v1','arc-archive-storefront-images-v1',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true, file_size_limit=8388608, allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "arc_archive_admin_upload_images_v1" on storage.objects;
create policy "arc_archive_admin_upload_images_v1"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'arc-archive-storefront-images-v1'
    and lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com')
  );

-- Customers can submit orders, but only the configured admin can read or update them.
create table if not exists public.arc_archive_orders_v1 (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('AR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  phone text not null check (char_length(phone) between 6 and 30),
  governorate text not null check (char_length(governorate) between 1 and 80),
  city text not null check (char_length(city) between 1 and 100),
  address text not null check (char_length(address) between 1 and 240),
  notes text not null default '' check (char_length(notes) <= 300),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total_price numeric(10,2) not null check (total_price >= 0),
  order_status text not null default 'new' check (order_status in ('new','confirmed','preparing','shipped','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table public.arc_archive_orders_v1 enable row level security;
drop policy if exists "arc_archive_orders_public_create_v1" on public.arc_archive_orders_v1;
create policy "arc_archive_orders_public_create_v1"
  on public.arc_archive_orders_v1 for insert to anon, authenticated
  with check (true);
drop policy if exists "arc_archive_orders_admin_read_v1" on public.arc_archive_orders_v1;
create policy "arc_archive_orders_admin_read_v1"
  on public.arc_archive_orders_v1 for select to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com'));
drop policy if exists "arc_archive_orders_admin_update_v1" on public.arc_archive_orders_v1;
create policy "arc_archive_orders_admin_update_v1"
  on public.arc_archive_orders_v1 for update to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com'))
  with check (lower(coalesce(auth.jwt() ->> 'email','')) = lower('mhmdshraideh83@gmail.com'));
grant insert on table public.arc_archive_orders_v1 to anon, authenticated;
grant select, update on table public.arc_archive_orders_v1 to authenticated;

