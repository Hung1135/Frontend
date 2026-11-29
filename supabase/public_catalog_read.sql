-- Run this once in Supabase Dashboard > SQL Editor.
-- Catalog data and demo users are readable by the anon key.
-- Keep account, cart, address, and order tables excluded from public access.

grant usage on schema public to anon, authenticated;

grant select on table
  public.products,
  public.categories,
  public.brands,
  public."productImages",
  public."productVariants",
  public.reviews,
  public.users
to anon, authenticated;

alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public."productImages" enable row level security;
alter table public."productVariants" enable row level security;
alter table public.reviews enable row level security;
alter table public.users enable row level security;

drop policy if exists "Public catalog read" on public.products;
create policy "Public catalog read" on public.products for select to anon, authenticated using (true);
drop policy if exists "Public catalog read" on public.categories;
create policy "Public catalog read" on public.categories for select to anon, authenticated using (true);
drop policy if exists "Public catalog read" on public.brands;
create policy "Public catalog read" on public.brands for select to anon, authenticated using (true);
drop policy if exists "Public catalog read" on public."productImages";
create policy "Public catalog read" on public."productImages" for select to anon, authenticated using (true);
drop policy if exists "Public catalog read" on public."productVariants";
create policy "Public catalog read" on public."productVariants" for select to anon, authenticated using (true);
drop policy if exists "Public catalog read" on public.reviews;
create policy "Public catalog read" on public.reviews for select to anon, authenticated using (true);
drop policy if exists "Public demo user read" on public.users;
create policy "Public demo user read" on public.users for select to anon, authenticated using (true);
