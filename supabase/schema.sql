-- --tabelLagu--

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  artist text not null check (char_length(artist) between 1 and 120),
  audio_url text not null check (audio_url like 'https://%'),
  cover_url text check (cover_url like 'https://%'),
  audio_path text,
  cover_path text,
  lyrics text check (char_length(lyrics) <= 10000),
  created_at timestamptz not null default now()
);

-- --daftarAdmin--

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- --keamananTabel--

alter table public.songs enable row level security;
alter table public.admins enable row level security;

create policy "publik baca lagu" on public.songs
  for select using (true);

create policy "cek admin sendiri" on public.admins
  for select to authenticated using (user_id = auth.uid());

create policy "admin tambah lagu" on public.songs
  for insert to authenticated
  with check (exists (select 1 from public.admins where user_id = auth.uid()));

create policy "admin hapus lagu" on public.songs
  for delete to authenticated
  using (exists (select 1 from public.admins where user_id = auth.uid()));

grant select on public.songs to anon, authenticated;
grant insert, delete on public.songs to authenticated;
grant select on public.admins to authenticated;

-- --penyimpananFile--

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 15728640,
  array['audio/mpeg','audio/mp4','audio/x-m4a','audio/ogg','audio/wav','image/jpeg','image/png','image/webp']);

create policy "admin unggah file" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and exists (select 1 from public.admins where user_id = auth.uid()));

create policy "admin lihat file" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.admins where user_id = auth.uid()));

create policy "admin hapus file" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and exists (select 1 from public.admins where user_id = auth.uid()));
