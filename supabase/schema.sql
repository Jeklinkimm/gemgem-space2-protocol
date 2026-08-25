create extension if not exists pgcrypto;

create table if not exists public.reviewer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  institution text not null check (institution in ('잼잼-김정은','세브란스','충남대','계명대','국제성모','유타대','델러웨어대')),
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.protocol_comments (
  id uuid primary key default gen_random_uuid(),
  document_id text not null default 'space2-protocol-20260825',
  anchor text not null,
  section_id text not null,
  quote text not null,
  language text not null default 'ko' check (language in ('ko','en')),
  parent_id uuid references public.protocol_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  institution text not null,
  display_name text not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists protocol_comments_document_anchor_idx
  on public.protocol_comments(document_id, anchor, created_at);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reviewer_profiles_touch on public.reviewer_profiles;
create trigger reviewer_profiles_touch before update on public.reviewer_profiles
for each row execute function public.touch_updated_at();
drop trigger if exists protocol_comments_touch on public.protocol_comments;
create trigger protocol_comments_touch before update on public.protocol_comments
for each row execute function public.touch_updated_at();

alter table public.reviewer_profiles enable row level security;
alter table public.protocol_comments enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update on public.reviewer_profiles to authenticated;
grant select, insert, update, delete on public.protocol_comments to authenticated;

drop policy if exists "authenticated reviewers read profiles" on public.reviewer_profiles;
create policy "authenticated reviewers read profiles" on public.reviewer_profiles
for select to authenticated using (true);
drop policy if exists "reviewers create own profile" on public.reviewer_profiles;
create policy "reviewers create own profile" on public.reviewer_profiles
for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "reviewers update own profile" on public.reviewer_profiles;
create policy "reviewers update own profile" on public.reviewer_profiles
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "authenticated reviewers read comments" on public.protocol_comments;
create policy "authenticated reviewers read comments" on public.protocol_comments
for select to authenticated using (true);
drop policy if exists "reviewers create own comments" on public.protocol_comments;
create policy "reviewers create own comments" on public.protocol_comments
for insert to authenticated with check (
  auth.uid() = user_id and exists (
    select 1 from public.reviewer_profiles p
    where p.user_id = auth.uid()
      and p.institution = protocol_comments.institution
      and p.display_name = protocol_comments.display_name
  )
);
drop policy if exists "reviewers update own comments" on public.protocol_comments;
create policy "reviewers update own comments" on public.protocol_comments
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "reviewers delete own comments" on public.protocol_comments;
create policy "reviewers delete own comments" on public.protocol_comments
for delete to authenticated using (auth.uid() = user_id);

do $$ begin
  alter publication supabase_realtime add table public.protocol_comments;
exception when duplicate_object then null;
end $$;
