-- ============================================================
--  Shajara — database setup
--  Run this ONCE in Supabase → SQL Editor → New query → Run.
--  The first account that signs up becomes the admin.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------

create table if not exists public.people (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  gender      text not null default 'm' check (gender in ('m','f')),
  birth_date  date,
  death_date  date,
  place       text not null default '',
  bio         text not null default '',
  photo_path  text,
  parent_id   uuid references public.people(id) on delete set null,  -- blood parent in the tree
  spouse_id   uuid references public.people(id) on delete set null,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  email      text not null default '',
  role       text not null default 'member' check (role in ('admin','member')),
  status     text not null default 'pending' check (status in ('pending','approved','rejected')),
  person_id  uuid references public.people(id) on delete set null,  -- "this account is me in the tree"
  created_at timestamptz not null default now()
);

create table if not exists public.requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('add_person','edit_person','photo','delete_person','link_me')),
  person_id   uuid references public.people(id) on delete set null,
  payload     jsonb not null default '{}',
  photo_path  text,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users(id) on delete cascade,  -- null = for everyone
  kind       text not null,
  person_id  uuid references public.people(id) on delete set null,
  data       jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------- Helper checks ----------

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved')
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and role = 'admin')
$$;

-- ---------- New account → profile (first account = admin) ----------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from profiles) into first_user;
  insert into profiles (id, full_name, email, role, status)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.email, ''),
          case when first_user then 'admin' else 'member' end,
          case when first_user then 'approved' else 'pending' end);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Members may change their own name, but never their role, status or tree link.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    if new.role <> old.role or new.status <> old.status
       or new.person_id is distinct from old.person_id or new.email <> old.email then
      raise exception 'Only admins can change this';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

-- ---------- Row Level Security ----------

alter table public.people        enable row level security;
alter table public.profiles      enable row level security;
alter table public.requests      enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "people: approved can read" on public.people;
create policy "people: approved can read" on public.people
  for select using (is_approved());
-- No insert/update/delete policies: the tree only changes through approve_request().

drop policy if exists "profiles: read" on public.profiles;
create policy "profiles: read" on public.profiles
  for select using (id = auth.uid() or is_approved());
drop policy if exists "profiles: self update" on public.profiles;
create policy "profiles: self update" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles: admin update" on public.profiles;
create policy "profiles: admin update" on public.profiles
  for update using (is_admin());
drop policy if exists "profiles: admin delete" on public.profiles;
create policy "profiles: admin delete" on public.profiles
  for delete using (is_admin());

drop policy if exists "requests: create own" on public.requests;
create policy "requests: create own" on public.requests
  for insert with check (is_approved() and user_id = auth.uid() and status = 'pending' and reviewed_by is null);
drop policy if exists "requests: read own or admin" on public.requests;
create policy "requests: read own or admin" on public.requests
  for select using (user_id = auth.uid() or is_admin());
drop policy if exists "requests: cancel own pending" on public.requests;
create policy "requests: cancel own pending" on public.requests
  for delete using (user_id = auth.uid() and status = 'pending');

drop policy if exists "notifications: read" on public.notifications;
create policy "notifications: read" on public.notifications
  for select using (is_approved() and (user_id is null or user_id = auth.uid()));
drop policy if exists "notifications: admin insert" on public.notifications;
create policy "notifications: admin insert" on public.notifications
  for insert with check (is_admin());

-- ---------- Admin approves / rejects a request ----------

create or replace function public.approve_request(rid uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  r      requests;
  p      jsonb;
  pid    uuid;
  pname  text;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into r from requests where id = rid for update;
  if r.id is null or r.status <> 'pending' then raise exception 'Request is not pending'; end if;
  p := r.payload;

  if r.kind = 'add_person' then
    insert into people (full_name, gender, birth_date, death_date, place, bio, parent_id, spouse_id, photo_path, created_by)
    values (p->>'full_name',
            coalesce(nullif(p->>'gender',''), 'm'),
            nullif(p->>'birth_date','')::date,
            nullif(p->>'death_date','')::date,
            coalesce(p->>'place',''),
            coalesce(p->>'bio',''),
            nullif(p->>'parent_id','')::uuid,
            nullif(p->>'spouse_id','')::uuid,
            r.photo_path,
            r.user_id)
    returning id into pid;
    if nullif(p->>'spouse_id','') is not null then
      update people set spouse_id = pid where id = (p->>'spouse_id')::uuid;
    end if;
    if coalesce((p->>'is_me')::boolean, false) then
      update profiles set person_id = pid where id = r.user_id;
    end if;

  elsif r.kind = 'edit_person' then
    pid := r.person_id;
    update people set
      full_name  = case when p ? 'full_name'  then p->>'full_name' else full_name end,
      gender     = case when p ? 'gender'     then p->>'gender' else gender end,
      birth_date = case when p ? 'birth_date' then nullif(p->>'birth_date','')::date else birth_date end,
      death_date = case when p ? 'death_date' then nullif(p->>'death_date','')::date else death_date end,
      place      = case when p ? 'place'      then p->>'place' else place end,
      bio        = case when p ? 'bio'        then p->>'bio' else bio end,
      parent_id  = case when p ? 'parent_id'  then nullif(p->>'parent_id','')::uuid else parent_id end,
      updated_at = now()
    where id = pid;
    if p ? 'spouse_id' then
      update people set spouse_id = null where spouse_id = pid;
      update people set spouse_id = nullif(p->>'spouse_id','')::uuid where id = pid;
      if nullif(p->>'spouse_id','') is not null then
        update people set spouse_id = null where spouse_id = (p->>'spouse_id')::uuid;
        update people set spouse_id = pid where id = (p->>'spouse_id')::uuid;
      end if;
    end if;

  elsif r.kind = 'photo' then
    pid := r.person_id;
    update people set photo_path = r.photo_path, updated_at = now() where id = pid;

  elsif r.kind = 'link_me' then
    pid := r.person_id;
    update profiles set person_id = pid where id = r.user_id;

  elsif r.kind = 'delete_person' then
    select full_name into pname from people where id = r.person_id;
    delete from people where id = r.person_id;
  end if;

  if pid is not null then
    select full_name into pname from people where id = pid;
  end if;

  update requests set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = rid;

  insert into notifications (user_id, kind, person_id, data)
  values (null, r.kind, pid, jsonb_build_object('name', coalesce(pname, ''),
          'by', (select full_name from profiles where id = r.user_id)));
  if r.user_id <> auth.uid() then
    insert into notifications (user_id, kind, person_id, data)
    values (r.user_id, 'approved', pid, jsonb_build_object('name', coalesce(pname, ''), 'request', r.kind));
  end if;
  return pid;
end $$;

create or replace function public.reject_request(rid uuid, note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r requests; pname text;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into r from requests where id = rid for update;
  if r.id is null or r.status <> 'pending' then raise exception 'Request is not pending'; end if;
  pname := coalesce(r.payload->>'full_name', (select full_name from people where id = r.person_id), '');
  update requests set status = 'rejected', review_note = note, reviewed_by = auth.uid(), reviewed_at = now() where id = rid;
  insert into notifications (user_id, kind, person_id, data)
  values (r.user_id, 'rejected', r.person_id, jsonb_build_object('name', pname, 'request', r.kind, 'note', coalesce(note, '')));
end $$;

revoke execute on function public.approve_request(uuid) from anon;
revoke execute on function public.reject_request(uuid, text) from anon;

-- ---------- Photo storage (private bucket) ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "photos: approved can view" on storage.objects;
create policy "photos: approved can view" on storage.objects
  for select using (bucket_id = 'photos' and public.is_approved());
drop policy if exists "photos: upload into own folder" on storage.objects;
create policy "photos: upload into own folder" on storage.objects
  for insert with check (bucket_id = 'photos' and public.is_approved()
                         and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: admin delete" on storage.objects;
create policy "photos: admin delete" on storage.objects
  for delete using (bucket_id = 'photos' and public.is_admin());

-- ---------- Live updates ----------

do $$
begin
  begin alter publication supabase_realtime add table public.people;        exception when others then null; end;
  begin alter publication supabase_realtime add table public.profiles;      exception when others then null; end;
  begin alter publication supabase_realtime add table public.requests;      exception when others then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
end $$;

-- ---------- Table permissions ----------
-- Newer Supabase projects don't expose new tables automatically.
-- Logged-in users get access here; Row Level Security above still decides which rows they see.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.people, public.profiles, public.requests, public.notifications to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_approved(), public.is_admin(), public.approve_request(uuid), public.reject_request(uuid, text) to authenticated;
