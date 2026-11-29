-- DEMO ONLY: run in Supabase Dashboard > SQL Editor.
-- There is no Supabase Auth in this demo. Every site visitor can read/write all app rows.
-- Do not use this policy with real users or personal data.

grant usage on schema public to anon, authenticated;

do $$
declare
  table_name text;
  sequence_name text;
  app_tables text[] := array[
    'users',
    'addresses',
    'categories',
    'brands',
    'products',
    'productImages',
    'productVariants',
    'cartItems',
    'wishlists',
    'reviews',
    'vouchers',
    'orders',
    'orderItems',
    'trackingEvents',
    'returnRequests',
    'returnItems',
    'contactMessages'
  ];
begin
  foreach table_name in array app_tables loop
    execute format('grant select, insert, update, delete on table public.%I to anon, authenticated', table_name);
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists %I on public.%I', 'Demo public access', table_name);
    execute format(
      'create policy %I on public.%I for all to anon, authenticated using (true) with check (true)',
      'Demo public access', table_name
    );

    sequence_name := pg_get_serial_sequence(format('public.%I', table_name), 'id');
    if sequence_name is not null then
      execute format('grant usage, select on sequence %s to anon, authenticated', sequence_name);
    end if;
  end loop;
end $$;
