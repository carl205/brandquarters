-- ============================================
-- Brand Quarters - Supabase Database Schema
-- ============================================
-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)
-- Make sure you've created a Supabase project first.

-- 1. Enable UUID extension (usually enabled by default)
create extension if not exists "uuid-ossp";

-- 2. Profiles table (extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text,
  role text not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Clients table
create table public.clients (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  logo text,
  primary_color text default '#3B82F6',
  created_by_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Collections table
create table public.collections (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  client_id uuid not null references public.clients(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Assets table
create table public.assets (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  filename text not null,
  mime_type text not null,
  size bigint not null,
  storage_path text not null,
  thumbnail_path text,
  tags jsonb default '[]'::jsonb,
  metadata jsonb default '{}'::jsonb,
  client_id uuid not null references public.clients(id) on delete cascade,
  collection_id uuid references public.collections(id) on delete set null,
  uploaded_by_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. Auto-update updated_at timestamp
create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.update_updated_at();

create trigger clients_updated_at before update on public.clients
  for each row execute function public.update_updated_at();

create trigger collections_updated_at before update on public.collections
  for each row execute function public.update_updated_at();

create trigger assets_updated_at before update on public.assets
  for each row execute function public.update_updated_at();

-- 8. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.collections enable row level security;
alter table public.assets enable row level security;

-- Profiles: users can read all, update own
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

-- Clients: authenticated users can read all, insert own
create policy "Clients are viewable by authenticated users"
  on public.clients for select
  to authenticated
  using (true);

create policy "Authenticated users can create clients"
  on public.clients for insert
  to authenticated
  with check (auth.uid() = created_by_id);

create policy "Client creators can update their clients"
  on public.clients for update
  to authenticated
  using (auth.uid() = created_by_id);

create policy "Client creators can delete their clients"
  on public.clients for delete
  to authenticated
  using (auth.uid() = created_by_id);

-- Collections: authenticated users can CRUD
create policy "Collections are viewable by authenticated users"
  on public.collections for select
  to authenticated
  using (true);

create policy "Authenticated users can create collections"
  on public.collections for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update collections"
  on public.collections for update
  to authenticated
  using (true);

create policy "Authenticated users can delete collections"
  on public.collections for delete
  to authenticated
  using (true);

-- Assets: authenticated users can CRUD
create policy "Assets are viewable by authenticated users"
  on public.assets for select
  to authenticated
  using (true);

create policy "Authenticated users can upload assets"
  on public.assets for insert
  to authenticated
  with check (auth.uid() = uploaded_by_id);

create policy "Asset uploaders can update their assets"
  on public.assets for update
  to authenticated
  using (auth.uid() = uploaded_by_id);

create policy "Asset uploaders can delete their assets"
  on public.assets for delete
  to authenticated
  using (auth.uid() = uploaded_by_id);

-- 9. Storage bucket & policies
-- Create the assets bucket (private, 50MB max file size)
insert into storage.buckets (id, name, public, file_size_limit)
values ('assets', 'assets', false, 52428800);

-- Storage policies
create policy "Authenticated users can upload files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'assets');

create policy "Authenticated users can read files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'assets');

create policy "Authenticated users can delete own files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'assets');

-- Allow public read access for portal (service role bypasses this anyway)
create policy "Public can read asset files"
  on storage.objects for select
  to anon
  using (bucket_id = 'assets');

-- 10. Indexes for performance
create index idx_clients_slug on public.clients(slug);
create index idx_clients_created_by on public.clients(created_by_id);
create index idx_collections_client on public.collections(client_id);
create index idx_assets_client on public.assets(client_id);
create index idx_assets_collection on public.assets(collection_id);
create index idx_assets_uploaded_by on public.assets(uploaded_by_id);
create index idx_assets_created_at on public.assets(created_at desc);

-- ============================================
-- 11. Building Blocks
-- ============================================

-- Blocks table (content block containers per client)
create table public.blocks (
  id uuid primary key default uuid_generate_v4(),
  title text,
  block_type text not null default 'standard',
  bg_color text,
  position integer not null default 0,
  client_id uuid not null references public.clients(id) on delete cascade,
  created_by_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Block items table (media or text pieces within a block)
create table public.block_items (
  id uuid primary key default uuid_generate_v4(),
  block_id uuid not null references public.blocks(id) on delete cascade,
  item_type text not null check (item_type in ('text', 'media')),
  side text not null default 'left' check (side in ('left', 'right')),
  position integer not null default 0,
  content text,
  filename text,
  mime_type text,
  size bigint,
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-update timestamps
create trigger blocks_updated_at before update on public.blocks
  for each row execute function public.update_updated_at();

create trigger block_items_updated_at before update on public.block_items
  for each row execute function public.update_updated_at();

-- RLS
alter table public.blocks enable row level security;
alter table public.block_items enable row level security;

-- Blocks policies
create policy "Blocks are viewable by authenticated users"
  on public.blocks for select to authenticated using (true);

create policy "Authenticated users can create blocks"
  on public.blocks for insert to authenticated
  with check (auth.uid() = created_by_id);

create policy "Block creators can update their blocks"
  on public.blocks for update to authenticated
  using (auth.uid() = created_by_id);

create policy "Block creators can delete their blocks"
  on public.blocks for delete to authenticated
  using (auth.uid() = created_by_id);

-- Block items policies
create policy "Block items are viewable by authenticated users"
  on public.block_items for select to authenticated using (true);

create policy "Authenticated users can create block items"
  on public.block_items for insert to authenticated with check (true);

create policy "Authenticated users can update block items"
  on public.block_items for update to authenticated using (true);

create policy "Authenticated users can delete block items"
  on public.block_items for delete to authenticated using (true);

-- Portal read access
create policy "Public can view blocks"
  on public.blocks for select to anon using (true);

create policy "Public can view block items"
  on public.block_items for select to anon using (true);

-- Indexes
create index idx_blocks_client on public.blocks(client_id);
create index idx_blocks_position on public.blocks(client_id, position);
create index idx_block_items_block on public.block_items(block_id);
create index idx_block_items_position on public.block_items(block_id, position);

-- ============================================
-- Font customization columns on clients
-- ============================================
ALTER TABLE public.clients
  ADD COLUMN title_font text DEFAULT 'Inter',
  ADD COLUMN body_font text DEFAULT 'Inter',
  ADD COLUMN title_font_url text,
  ADD COLUMN body_font_url text;
