-- ============================================================================
-- iLmi OS Cloud Relay Schema (@ilmi.os Messages + Mail)
-- Paste into Supabase SQL Editor and run once.
-- Security design:
--   * Device secrets are stored hashed (SHA-256) in a private table with NO
--     public SELECT policy.
--   * All handle claims, message sends, mail sends, and inbox reads go through
--     SECURITY DEFINER RPCs that verify the caller's handle + token hash.
--   * Strict regex, length caps, and per-minute database rate limits prevent
--     spoofing, XSS payloads, and spam flooding.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Public handle directory (safe fields only — zero secrets)
create table if not exists public.ilmi_profiles (
  handle text primary key
    check (handle ~ '^[a-z0-9][a-z0-9._-]{1,23}$'),
  display_name text not null
    check (char_length(display_name) between 1 and 40),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Private handle ownership hashes (NO public select/insert/update policies)
create table if not exists public.ilmi_profile_secrets (
  handle text primary key references public.ilmi_profiles(handle) on delete cascade,
  owner_token_hash text not null
    check (owner_token_hash ~ '^[0-9a-f]{64}$')
);

-- 3. Live Messages table
create table if not exists public.ilmi_messages (
  id uuid primary key default gen_random_uuid(),
  from_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  to_handle text not null
    check (to_handle ~ '^[a-z0-9][a-z0-9._-]{1,23}$'),
  body text not null
    check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_ilmi_messages_to_created
  on public.ilmi_messages (to_handle, created_at desc);
create index if not exists idx_ilmi_messages_from_created
  on public.ilmi_messages (from_handle, created_at desc);

-- 4. Live Mail table
create table if not exists public.ilmi_mails (
  id uuid primary key default gen_random_uuid(),
  from_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  from_name text not null
    check (char_length(from_name) between 1 and 40),
  to_handle text not null
    check (to_handle ~ '^[a-z0-9][a-z0-9._-]{1,23}$'),
  subject text not null
    check (char_length(subject) between 1 and 140),
  body text not null
    check (char_length(body) between 1 and 8000),
  created_at timestamptz not null default now()
);

create index if not exists idx_ilmi_mails_to_created
  on public.ilmi_mails (to_handle, created_at desc);
create index if not exists idx_ilmi_mails_from_created
  on public.ilmi_mails (from_handle, created_at desc);

-- 5. Enable Row Level Security everywhere
alter table public.ilmi_profiles enable row level security;
alter table public.ilmi_profile_secrets enable row level security;
alter table public.ilmi_messages enable row level security;
alter table public.ilmi_mails enable row level security;

-- Public directory read policy (profiles only; secrets/messages/mails remain locked down)
drop policy if exists "Public can read ilmi profiles" on public.ilmi_profiles;
create policy "Public can read ilmi profiles"
  on public.ilmi_profiles for select
  using (true);

-- 6. RPC: Claim or refresh ownership of a @ilmi.os handle
create or replace function public.ilmi_claim_handle(
  p_handle text,
  p_display_name text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_hash text;
begin
  if p_handle !~ '^[a-z0-9][a-z0-9._-]{1,23}$' then
    raise exception 'Invalid handle format';
  end if;
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid token hash';
  end if;

  select owner_token_hash into v_existing_hash
  from public.ilmi_profile_secrets
  where handle = p_handle;

  if v_existing_hash is null then
    insert into public.ilmi_profiles (handle, display_name, last_seen_at)
    values (p_handle, left(trim(p_display_name), 40), now());

    insert into public.ilmi_profile_secrets (handle, owner_token_hash)
    values (p_handle, p_token_hash);
    return true;
  end if;

  if v_existing_hash <> p_token_hash then
    return false;
  end if;

  update public.ilmi_profiles
  set display_name = left(trim(p_display_name), 40),
      last_seen_at = now()
  where handle = p_handle;

  return true;
end;
$$;

-- 7. RPC: Send a verified @ilmi.os message (rate-limited: max 25 / 60s)
create or replace function public.ilmi_send_message(
  p_from_handle text,
  p_token_hash text,
  p_to_handle text,
  p_body text
)
returns public.ilmi_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_recent_count integer;
  v_row public.ilmi_messages;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_from_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized sender handle';
  end if;

  select count(*) into v_recent_count
  from public.ilmi_messages
  where from_handle = p_from_handle
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 25 then
    raise exception 'Rate limit exceeded';
  end if;

  insert into public.ilmi_messages (from_handle, to_handle, body)
  values (p_from_handle, p_to_handle, left(trim(p_body), 2000))
  returning * into v_row;

  return v_row;
end;
$$;

-- 8. RPC: Fetch verified inbox + sent messages for the authenticated handle
create or replace function public.ilmi_fetch_messages(
  p_handle text,
  p_token_hash text,
  p_since timestamptz default null
)
returns setof public.ilmi_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  return query
  select * from public.ilmi_messages
  where (to_handle = p_handle or from_handle = p_handle)
    and (p_since is null or created_at > p_since)
  order by created_at asc
  limit 200;
end;
$$;

-- 9. RPC: Send a verified @ilmi.os mail (rate-limited: max 12 / 60s)
create or replace function public.ilmi_send_mail(
  p_from_handle text,
  p_from_name text,
  p_token_hash text,
  p_to_handle text,
  p_subject text,
  p_body text
)
returns public.ilmi_mails
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_recent_count integer;
  v_row public.ilmi_mails;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_from_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized sender handle';
  end if;

  select count(*) into v_recent_count
  from public.ilmi_mails
  where from_handle = p_from_handle
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 12 then
    raise exception 'Rate limit exceeded';
  end if;

  insert into public.ilmi_mails (from_handle, from_name, to_handle, subject, body)
  values (
    p_from_handle,
    left(trim(p_from_name), 40),
    p_to_handle,
    left(trim(p_subject), 140),
    left(trim(p_body), 8000)
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- 10. RPC: Fetch verified inbox mails for the authenticated handle
create or replace function public.ilmi_fetch_mails(
  p_handle text,
  p_token_hash text,
  p_since timestamptz default null
)
returns setof public.ilmi_mails
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  return query
  select * from public.ilmi_mails
  where to_handle = p_handle
    and (p_since is null or created_at > p_since)
  order by created_at desc
  limit 100;
end;
$$;

grant execute on function public.ilmi_claim_handle(text, text, text) to anon, authenticated;
grant execute on function public.ilmi_send_message(text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_fetch_messages(text, text, timestamptz) to anon, authenticated;
grant execute on function public.ilmi_send_mail(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_fetch_mails(text, text, timestamptz) to anon, authenticated;

-- 11. Public Lounge chat table (global room for all iLmi OS visitors)
create table if not exists public.ilmi_lounge_messages (
  id uuid primary key default gen_random_uuid(),
  from_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  from_name text not null
    check (char_length(from_name) between 1 and 40),
  body text not null
    check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_ilmi_lounge_created
  on public.ilmi_lounge_messages (created_at desc);

alter table public.ilmi_lounge_messages enable row level security;

drop policy if exists "Public can read ilmi lounge" on public.ilmi_lounge_messages;
create policy "Public can read ilmi lounge"
  on public.ilmi_lounge_messages for select
  using (true);

create or replace function public.ilmi_send_lounge_message(
  p_from_handle text,
  p_from_name text,
  p_token_hash text,
  p_body text
)
returns public.ilmi_lounge_messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_recent_count integer;
  v_row public.ilmi_lounge_messages;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_from_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized sender handle';
  end if;

  select count(*) into v_recent_count
  from public.ilmi_lounge_messages
  where from_handle = p_from_handle
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 20 then
    raise exception 'Rate limit exceeded';
  end if;

  update public.ilmi_profiles
  set last_seen_at = now()
  where handle = p_from_handle;

  insert into public.ilmi_lounge_messages (from_handle, from_name, body)
  values (
    p_from_handle,
    left(trim(p_from_name), 40),
    left(trim(p_body), 2000)
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- 12. Tapback reactions table (1 reaction per user per message, toggleable)
create table if not exists public.ilmi_reactions (
  message_id text not null
    check (char_length(message_id) between 3 and 64),
  from_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  reaction text not null
    check (reaction in ('heart', 'thumbs_up', 'thumbs_down', 'haha', 'exclaim', 'question')),
  created_at timestamptz not null default now(),
  primary key (message_id, from_handle)
);

create index if not exists idx_ilmi_reactions_msg
  on public.ilmi_reactions (message_id);

alter table public.ilmi_reactions enable row level security;

drop policy if exists "Public can read ilmi reactions" on public.ilmi_reactions;
create policy "Public can read ilmi reactions"
  on public.ilmi_reactions for select
  using (true);

create or replace function public.ilmi_toggle_reaction(
  p_from_handle text,
  p_token_hash text,
  p_message_id text,
  p_reaction text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_existing text;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_from_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized sender handle';
  end if;

  if p_reaction not in ('heart', 'thumbs_up', 'thumbs_down', 'haha', 'exclaim', 'question') then
    raise exception 'Invalid reaction';
  end if;

  select reaction into v_existing
  from public.ilmi_reactions
  where message_id = p_message_id and from_handle = p_from_handle;

  if v_existing = p_reaction then
    delete from public.ilmi_reactions
    where message_id = p_message_id and from_handle = p_from_handle;
    return 'removed';
  elsif v_existing is not null then
    update public.ilmi_reactions
    set reaction = p_reaction, created_at = now()
    where message_id = p_message_id and from_handle = p_from_handle;
    return 'updated';
  else
    insert into public.ilmi_reactions (message_id, from_handle, reaction)
    values (p_message_id, p_from_handle, p_reaction);
    return 'added';
  end if;
end;
$$;

grant execute on function public.ilmi_send_lounge_message(text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_toggle_reaction(text, text, text, text) to anon, authenticated;

-- 13. Collaborative Shared Notes table (live multi-user notes & public guestbook)
create table if not exists public.ilmi_shared_notes (
  id text primary key
    check (id ~ '^[a-z0-9][a-z0-9_-]{1,47}$'),
  title text not null default ''
    check (char_length(title) <= 120),
  content text not null default ''
    check (char_length(content) <= 20000),
  owner_handle text not null,
  updated_by_handle text not null,
  updated_by_name text not null
    check (char_length(updated_by_name) between 1 and 40),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ilmi_shared_notes_updated
  on public.ilmi_shared_notes (is_pinned desc, updated_at desc);

alter table public.ilmi_shared_notes enable row level security;

drop policy if exists "Public can read ilmi shared notes" on public.ilmi_shared_notes;
create policy "Public can read ilmi shared notes"
  on public.ilmi_shared_notes for select
  using (true);

insert into public.ilmi_shared_notes (
  id, title, content, owner_handle, updated_by_handle, updated_by_name, is_pinned
)
values (
  'guestbook',
  'Visitor Guestbook',
  E'# Welcome to iLmi OS\n\nLeave a note, say hello, or drop your @ilmi.os handle below so other visitors can message or email you!\n\n- [x] Explore macOS & iOS Liquid Glass\n- [ ] Say hi in iLmi Lounge\n- [ ] Sign this guestbook with your name\n',
  'ilmi',
  'ilmi',
  'iLmi OS',
  true
)
on conflict (id) do nothing;

create or replace function public.ilmi_create_shared_note(
  p_handle text,
  p_name text,
  p_token_hash text,
  p_title text,
  p_content text
)
returns public.ilmi_shared_notes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_recent_count integer;
  v_id text;
  v_row public.ilmi_shared_notes;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  select count(*) into v_recent_count
  from public.ilmi_shared_notes
  where owner_handle = p_handle
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 10 then
    raise exception 'Rate limit exceeded';
  end if;

  v_id := 'note-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);

  insert into public.ilmi_shared_notes (
    id, title, content, owner_handle, updated_by_handle, updated_by_name, is_pinned
  )
  values (
    v_id,
    left(trim(coalesce(p_title, '')), 120),
    left(coalesce(p_content, ''), 20000),
    p_handle,
    p_handle,
    left(coalesce(nullif(trim(p_name), ''), p_handle), 40),
    false
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ilmi_update_shared_note(
  p_id text,
  p_handle text,
  p_name text,
  p_token_hash text,
  p_title text,
  p_content text
)
returns public.ilmi_shared_notes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_row public.ilmi_shared_notes;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  update public.ilmi_shared_notes
  set title = left(trim(coalesce(p_title, '')), 120),
      content = left(coalesce(p_content, ''), 20000),
      updated_by_handle = p_handle,
      updated_by_name = left(coalesce(nullif(trim(p_name), ''), p_handle), 40),
      updated_at = now()
  where id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Shared note not found';
  end if;

  return v_row;
end;
$$;

create or replace function public.ilmi_delete_shared_note(
  p_id text,
  p_handle text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_deleted integer;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  delete from public.ilmi_shared_notes
  where id = p_id
    and owner_handle = p_handle
    and is_pinned = false;

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

grant execute on function public.ilmi_create_shared_note(text, text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_update_shared_note(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_delete_shared_note(text, text, text) to anon, authenticated;

-- 14. Private per-user Cloud Contacts table (NO public select/insert/update policies)
create table if not exists public.ilmi_user_contacts (
  owner_handle text primary key references public.ilmi_profiles(handle) on delete cascade,
  contacts_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.ilmi_user_contacts enable row level security;

create or replace function public.ilmi_verify_account(
  p_handle text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;
  return coalesce(v_valid, false);
end;
$$;

create or replace function public.ilmi_fetch_contacts(
  p_handle text,
  p_token_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_contacts jsonb;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  select contacts_json into v_contacts
  from public.ilmi_user_contacts
  where owner_handle = p_handle;

  return v_contacts;
end;
$$;

create or replace function public.ilmi_save_contacts(
  p_handle text,
  p_token_hash text,
  p_contacts jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  if p_contacts is null or jsonb_typeof(p_contacts) <> 'array' then
    raise exception 'Contacts payload must be a JSON array';
  end if;

  if jsonb_array_length(p_contacts) > 150 or octet_length(p_contacts::text) > 150000 then
    raise exception 'Contacts payload too large';
  end if;

  insert into public.ilmi_user_contacts (owner_handle, contacts_json, updated_at)
  values (p_handle, p_contacts, now())
  on conflict (owner_handle) do update
    set contacts_json = excluded.contacts_json,
        updated_at = now();

  return true;
end;
$$;

grant execute on function public.ilmi_verify_account(text, text) to anon, authenticated;
grant execute on function public.ilmi_fetch_contacts(text, text) to anon, authenticated;
grant execute on function public.ilmi_save_contacts(text, text, jsonb) to anon, authenticated;

-- 15. Profile avatar column + verified profile update RPC (display_name + avatar_url)
alter table public.ilmi_profiles
  add column if not exists avatar_url text not null default '';

create or replace function public.ilmi_update_profile(
  p_handle text,
  p_token_hash text,
  p_display_name text,
  p_avatar_url text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_avatar text;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  v_avatar := coalesce(p_avatar_url, '');
  if v_avatar <> '' and (
    char_length(v_avatar) > 45000
    or v_avatar !~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$'
  ) then
    raise exception 'Invalid avatar payload';
  end if;

  update public.ilmi_profiles
  set display_name = left(coalesce(nullif(trim(p_display_name), ''), p_handle), 40),
      avatar_url = v_avatar,
      last_seen_at = now()
  where handle = p_handle;

  return true;
end;
$$;

grant execute on function public.ilmi_update_profile(text, text, text, text) to anon, authenticated;

-- 16. Shared Album / Community Photo Wall (compressed WebP/JPEG <= 180k chars + live likes)
create table if not exists public.ilmi_shared_photos (
  id uuid primary key default gen_random_uuid(),
  owner_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  owner_name text not null
    check (char_length(owner_name) between 1 and 40),
  image_data text not null
    check (
      char_length(image_data) between 30 and 180000
      and image_data ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$'
    ),
  caption text not null default ''
    check (char_length(caption) <= 140),
  created_at timestamptz not null default now()
);

create index if not exists idx_ilmi_shared_photos_created
  on public.ilmi_shared_photos (created_at desc);

create table if not exists public.ilmi_shared_photo_likes (
  photo_id uuid not null references public.ilmi_shared_photos(id) on delete cascade,
  from_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, from_handle)
);

create index if not exists idx_ilmi_shared_photo_likes_photo
  on public.ilmi_shared_photo_likes (photo_id);

alter table public.ilmi_shared_photos enable row level security;
alter table public.ilmi_shared_photo_likes enable row level security;

drop policy if exists "Public can read ilmi shared photos" on public.ilmi_shared_photos;
create policy "Public can read ilmi shared photos"
  on public.ilmi_shared_photos for select
  using (true);

drop policy if exists "Public can read ilmi shared photo likes" on public.ilmi_shared_photo_likes;
create policy "Public can read ilmi shared photo likes"
  on public.ilmi_shared_photo_likes for select
  using (true);

create or replace function public.ilmi_publish_shared_photo(
  p_handle text,
  p_name text,
  p_token_hash text,
  p_image_data text,
  p_caption text default ''
)
returns public.ilmi_shared_photos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_recent_count integer;
  v_row public.ilmi_shared_photos;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  select count(*) into v_recent_count
  from public.ilmi_shared_photos
  where owner_handle = p_handle
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 6 then
    raise exception 'Rate limit exceeded';
  end if;

  if p_image_data is null
    or char_length(p_image_data) > 180000
    or p_image_data !~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$'
  then
    raise exception 'Invalid or oversized photo payload';
  end if;

  insert into public.ilmi_shared_photos (owner_handle, owner_name, image_data, caption)
  values (
    p_handle,
    left(coalesce(nullif(trim(p_name), ''), p_handle), 40),
    p_image_data,
    left(trim(coalesce(p_caption, '')), 140)
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ilmi_toggle_shared_photo_like(
  p_handle text,
  p_token_hash text,
  p_photo_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_exists boolean;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  select exists(
    select 1 from public.ilmi_shared_photo_likes
    where photo_id = p_photo_id and from_handle = p_handle
  ) into v_exists;

  if v_exists then
    delete from public.ilmi_shared_photo_likes
    where photo_id = p_photo_id and from_handle = p_handle;
    return false;
  else
    insert into public.ilmi_shared_photo_likes (photo_id, from_handle)
    values (p_photo_id, p_handle);
    return true;
  end if;
end;
$$;

create or replace function public.ilmi_delete_shared_photo(
  p_handle text,
  p_token_hash text,
  p_photo_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_deleted integer;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  delete from public.ilmi_shared_photos
  where id = p_photo_id and owner_handle = p_handle;

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

grant execute on function public.ilmi_publish_shared_photo(text, text, text, text, text) to anon, authenticated;
grant execute on function public.ilmi_toggle_shared_photo_like(text, text, uuid) to anon, authenticated;
grant execute on function public.ilmi_delete_shared_photo(text, text, uuid) to anon, authenticated;

-- 17. Live Visitor Map Pins (privacy-safe: coords strictly rounded to ~1.1km city precision)
create table if not exists public.ilmi_map_pins (
  owner_handle text primary key references public.ilmi_profiles(handle) on delete cascade,
  owner_name text not null
    check (char_length(owner_name) between 1 and 40),
  city_label text not null
    check (char_length(city_label) between 1 and 60),
  note text not null default ''
    check (char_length(note) <= 100),
  lat double precision not null
    check (lat between -85 and 85),
  lon double precision not null
    check (lon between -180 and 180),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ilmi_map_pins_updated
  on public.ilmi_map_pins (updated_at desc);

alter table public.ilmi_map_pins enable row level security;

drop policy if exists "Public can read ilmi map pins" on public.ilmi_map_pins;
create policy "Public can read ilmi map pins"
  on public.ilmi_map_pins for select
  using (true);

create or replace function public.ilmi_upsert_map_pin(
  p_handle text,
  p_name text,
  p_token_hash text,
  p_city_label text,
  p_note text,
  p_lat double precision,
  p_lon double precision
)
returns public.ilmi_map_pins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_lat double precision;
  v_lon double precision;
  v_row public.ilmi_map_pins;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  if p_lat is null or p_lon is null or p_lat < -85 or p_lat > 85 or p_lon < -180 or p_lon > 180 then
    raise exception 'Invalid coordinates';
  end if;

  -- Round to 2 decimals (~1.1km) so exact home addresses are never stored.
  v_lat := round(p_lat::numeric, 2)::double precision;
  v_lon := round(p_lon::numeric, 2)::double precision;

  insert into public.ilmi_map_pins (owner_handle, owner_name, city_label, note, lat, lon, updated_at)
  values (
    p_handle,
    left(coalesce(nullif(trim(p_name), ''), p_handle), 40),
    left(coalesce(nullif(trim(p_city_label), ''), 'Earth'), 60),
    left(trim(coalesce(p_note, '')), 100),
    v_lat,
    v_lon,
    now()
  )
  on conflict (owner_handle) do update
    set owner_name = excluded.owner_name,
        city_label = excluded.city_label,
        note = excluded.note,
        lat = excluded.lat,
        lon = excluded.lon,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.ilmi_delete_map_pin(
  p_handle text,
  p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_deleted integer;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  delete from public.ilmi_map_pins
  where owner_handle = p_handle;

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

grant execute on function public.ilmi_upsert_map_pin(text, text, text, text, text, double precision, double precision) to anon, authenticated;
grant execute on function public.ilmi_delete_map_pin(text, text) to anon, authenticated;

-- 18. Live Arcade Game Leaderboard (Flappy iLmi)
create table if not exists public.ilmi_game_scores (
  game_id text not null
    check (game_id in ('flappy')),
  owner_handle text not null references public.ilmi_profiles(handle) on delete cascade,
  owner_name text not null
    check (char_length(owner_name) between 1 and 40),
  best_score integer not null
    check (best_score between 0 and 999),
  plays integer not null default 1
    check (plays >= 1),
  updated_at timestamptz not null default now(),
  primary key (game_id, owner_handle)
);

create index if not exists idx_ilmi_game_scores_rank
  on public.ilmi_game_scores (game_id, best_score desc, updated_at asc);

alter table public.ilmi_game_scores enable row level security;

drop policy if exists "Public can read ilmi game scores" on public.ilmi_game_scores;
create policy "Public can read ilmi game scores"
  on public.ilmi_game_scores for select
  using (true);

create or replace function public.ilmi_submit_game_score(
  p_handle text,
  p_name text,
  p_token_hash text,
  p_game_id text,
  p_score integer,
  p_duration_ms integer
)
returns public.ilmi_game_scores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid boolean;
  v_row public.ilmi_game_scores;
begin
  select exists(
    select 1 from public.ilmi_profile_secrets
    where handle = p_handle and owner_token_hash = p_token_hash
  ) into v_valid;

  if not v_valid then
    raise exception 'Unauthorized handle';
  end if;

  if p_game_id <> 'flappy' then
    raise exception 'Unknown game';
  end if;

  if p_score is null or p_score < 1 or p_score > 999 then
    raise exception 'Score out of range';
  end if;

  -- Basic duration sanity guard (~650ms min per pipe cleared once score >= 3)
  if p_duration_ms is null or p_duration_ms < 0 or (p_score >= 3 and p_duration_ms < p_score * 650) then
    raise exception 'Implausible score duration';
  end if;

  insert into public.ilmi_game_scores (game_id, owner_handle, owner_name, best_score, plays, updated_at)
  values (
    p_game_id,
    p_handle,
    left(coalesce(nullif(trim(p_name), ''), p_handle), 40),
    p_score,
    1,
    now()
  )
  on conflict (game_id, owner_handle) do update
    set owner_name = excluded.owner_name,
        plays = ilmi_game_scores.plays + 1,
        best_score = greatest(ilmi_game_scores.best_score, excluded.best_score),
        updated_at = case
          when excluded.best_score > ilmi_game_scores.best_score then now()
          else ilmi_game_scores.updated_at
        end
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.ilmi_submit_game_score(text, text, text, text, integer, integer) to anon, authenticated;

-- Reload PostgREST schema cache so newly created tables & RPCs are immediately callable
notify pgrst, 'reload schema';
