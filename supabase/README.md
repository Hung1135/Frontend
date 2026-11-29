# Supabase setup

The frontend uses the Supabase anon key, so public catalog tables need explicit read grants and RLS policies. The current project returned Postgres error `42501` for `anon` on `products`.

In Supabase Dashboard, open **SQL Editor** and run [`demo_public_access.sql`](./demo_public_access.sql). It grants public CRUD access to every application table so the demo can browse products, log in with its sample `users` table, edit carts and addresses, and place orders without Supabase Auth.

This is deliberately open: anyone can read, add, edit, or delete users, passwords, carts, addresses, and orders. Do not use real accounts or personal data. The narrower [`public_catalog_read.sql`](./public_catalog_read.sql) only enables public catalog reads and is not enough for writes or account/cart/order features.

The app reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.local` during local development and each build. After running the SQL, restart Vite locally. For GitHub Pages, build and deploy again with `npm run deploy` so the current environment values are embedded in the published frontend.
