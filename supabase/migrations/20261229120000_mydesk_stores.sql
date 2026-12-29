-- MyDesk cloud sync: one JSON store per user.
-- Run this once in the Supabase dashboard SQL editor (or via the Supabase CLI).
-- See docs/SYNC_SETUP.md.

create table if not exists public.mydesk_stores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  store jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.mydesk_stores enable row level security;

-- Each signed-in user can only see and modify their own row. The client
-- ships the publishable anon key; these policies are what protect the data.
-- No delete policy: the app never deletes the cloud copy, and removing the
-- auth user cascades to the row anyway.

drop policy if exists "mydesk_stores_select_own" on public.mydesk_stores;
create policy "mydesk_stores_select_own"
  on public.mydesk_stores
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "mydesk_stores_insert_own" on public.mydesk_stores;
create policy "mydesk_stores_insert_own"
  on public.mydesk_stores
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "mydesk_stores_update_own" on public.mydesk_stores;
create policy "mydesk_stores_update_own"
  on public.mydesk_stores
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
