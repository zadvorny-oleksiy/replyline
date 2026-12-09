-- Stage 5: the Chrome extension "Add to knowledge base".
--
-- * Web pages become documents with source_type 'web' and their URL. Saving the same URL again
--   replaces the old copy instead of creating a duplicate.
-- * The extension authenticates with an API key the owner creates in the dashboard. Only the
--   SHA-256 of the key is stored; the key itself is shown once.

-- ---------------------------------------------------------------------------
-- Documents: web pages
-- ---------------------------------------------------------------------------
alter table public.documents drop constraint documents_source_type_check;
alter table public.documents
  add constraint documents_source_type_check check (source_type in ('file', 'text', 'web'));

alter table public.documents
  add column source_url text check (
    source_url is null or (char_length(source_url) <= 2000 and source_url ~ '^https?://')
  ),
  add column updated_at timestamptz not null default now();

-- One copy per page and assistant.
create unique index documents_assistant_source_url_idx
  on public.documents (assistant_id, source_url)
  where source_url is not null;

-- ---------------------------------------------------------------------------
-- API keys (used by the Chrome extension)
-- ---------------------------------------------------------------------------
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete cascade
    on update cascade,
  name text not null check (char_length(name) between 1 and 60),
  -- SHA-256 (hex) of the key. The key itself is never stored.
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  -- First characters of the key, so the owner can tell keys apart.
  key_prefix text not null check (char_length(key_prefix) between 4 and 16),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  -- Fixed one-hour window for rate limiting requests made with this key.
  window_started_at timestamptz not null default now(),
  window_count integer not null default 0 check (window_count >= 0)
);

create index api_keys_assistant_idx on public.api_keys (assistant_id, created_at desc);

alter table public.api_keys enable row level security;

-- Owners see their keys (never the hash) and nothing else. Keys are created and revoked by
-- validated server actions with the service role, scoped to the owner's assistant.
revoke all on public.api_keys from anon, authenticated;
grant select (id, assistant_id, name, key_prefix, created_at, last_used_at)
  on public.api_keys to authenticated;

create policy "owner reads own api keys" on public.api_keys
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));

-- At most 5 keys per assistant.
create function private.check_api_key_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.api_keys where assistant_id = new.assistant_id) >= 5 then
    raise exception 'api key limit reached' using errcode = 'P0003';
  end if;
  return new;
end;
$$;

revoke execute on function private.check_api_key_limit() from public, anon, authenticated;

create trigger api_keys_limit
  before insert on public.api_keys
  for each row execute function private.check_api_key_limit();

-- Looks up a key by its hash, records the use and counts it against the hourly limit.
-- Returns no row for an unknown key.
create function public.use_api_key(p_key_hash text, p_hourly_limit integer default 120)
returns table (assistant_id uuid, allowed boolean)
language sql
set search_path = ''
as $$
  update public.api_keys k
  set last_used_at = now(),
      window_count = case
        when k.window_started_at <= now() - interval '1 hour' then 1
        else k.window_count + 1
      end,
      window_started_at = case
        when k.window_started_at <= now() - interval '1 hour' then now()
        else k.window_started_at
      end
  where k.key_hash = p_key_hash
  returning k.assistant_id, k.window_count <= p_hourly_limit
$$;

revoke execute on function public.use_api_key(text, integer) from public, anon, authenticated;
grant execute on function public.use_api_key(text, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Saving a web page, atomically
-- ---------------------------------------------------------------------------
-- Creates the document (the plan's document limit applies) or, if this assistant already has
-- the URL, replaces its title, text and chunks. All or nothing.
create function public.save_web_document(
  p_assistant_id uuid,
  p_title text,
  p_source_url text,
  p_char_count integer,
  p_chunks text[]
)
returns table (document_id uuid, created boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if coalesce(array_length(p_chunks, 1), 0) = 0 then
    raise exception 'a document needs at least one chunk' using errcode = '22023';
  end if;

  select d.id into v_id
  from public.documents d
  where d.assistant_id = p_assistant_id and d.source_url = p_source_url
  for update;

  if v_id is null then
    insert into public.documents
      (assistant_id, title, source_type, source_url, char_count, chunk_count)
    values
      (p_assistant_id, p_title, 'web', p_source_url, p_char_count, array_length(p_chunks, 1))
    returning id into v_id;
    created := true;
  else
    update public.documents
    set title = p_title,
        char_count = p_char_count,
        chunk_count = array_length(p_chunks, 1),
        updated_at = now()
    where id = v_id;
    delete from public.chunks where chunks.document_id = v_id;
    created := false;
  end if;

  insert into public.chunks (document_id, assistant_id, position, content)
  select v_id, p_assistant_id, (c.ord - 1)::integer, c.content
  from unnest(p_chunks) with ordinality as c (content, ord);

  document_id := v_id;
  return next;
end;
$$;

revoke execute on function public.save_web_document(uuid, text, text, integer, text[])
  from public, anon, authenticated;
grant execute on function public.save_web_document(uuid, text, text, integer, text[])
  to service_role;
