-- Replyline core schema: one AI assistant per account, its knowledge base (documents split
-- into searchable chunks), visitor conversations from the website widget, and captured leads.
--
-- Access model
--   * Owners (signed-in users) read and manage only their own assistant's rows (RLS below).
--   * Website visitors are anonymous. They never talk to the database directly: the widget
--     calls validated, rate-limited server routes, which use the service role for the narrow
--     writes a visitor needs (a conversation, its messages, a lead).

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Assistants
-- ---------------------------------------------------------------------------
create table public.assistants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default 'My business' check (char_length(name) between 1 and 80),
  greeting text not null default 'Hi! Ask me anything about our business.'
    check (char_length(greeting) between 1 and 300),
  accent_color text not null default '#2563eb' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  -- Optional extra instructions from the owner (tone, what to promote). Appended to the
  -- system prompt; the safety rules in the prompt always come first.
  instructions text not null default '' check (char_length(instructions) <= 2000),
  -- Hard monthly cap on AI answers. Stage 2 (billing) raises it for paid plans.
  monthly_message_limit integer not null default 100 check (monthly_message_limit >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.assistants is
  'One assistant per owner. The id is public: it is the widget key on the owner''s website.';

-- Every new account gets an assistant right away, so the dashboard never has an empty state
-- to special-case.
create function private.create_assistant_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.assistants (owner_id) values (new.id);
  return new;
end;
$$;

revoke execute on function private.create_assistant_for_new_user() from public, anon, authenticated;

create trigger on_auth_user_created_assistant
  after insert on auth.users
  for each row execute function private.create_assistant_for_new_user();

-- The caller's assistant id (null for guests). Used by policies; stable within a statement.
create function private.my_assistant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.assistants where owner_id = (select auth.uid())
$$;

revoke execute on function private.my_assistant_id() from public, anon;
grant execute on function private.my_assistant_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Knowledge base
-- ---------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  source_type text not null check (source_type in ('file', 'text')),
  char_count integer not null check (char_count >= 0),
  chunk_count integer not null default 0 check (chunk_count >= 0),
  created_at timestamptz not null default now()
);

create index documents_assistant_idx on public.documents (assistant_id, created_at desc);

create table public.chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  assistant_id uuid not null references public.assistants (id) on delete cascade,
  position integer not null check (position >= 0),
  content text not null check (char_length(content) between 1 and 4000),
  -- 'simple' config: no language-specific stemming, so Ukrainian, English and mixed documents
  -- all work. Stop words are removed in the app before querying.
  fts tsvector generated always as (to_tsvector('simple', content)) stored,
  unique (document_id, position)
);

create index chunks_fts_idx on public.chunks using gin (fts);
create index chunks_trgm_idx on public.chunks using gin (content extensions.gin_trgm_ops);
create index chunks_assistant_idx on public.chunks (assistant_id);

-- Chunks always belong to the same assistant as their document.
create function private.check_chunk_assistant()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assistant_id is distinct from
     (select assistant_id from public.documents where id = new.document_id) then
    raise exception 'chunk assistant_id must match its document';
  end if;
  return new;
end;
$$;

create trigger chunks_assistant_matches_document
  before insert or update on public.chunks
  for each row execute function private.check_chunk_assistant();

-- ---------------------------------------------------------------------------
-- Conversations, messages, leads (written by the server on behalf of visitors)
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete cascade,
  -- Random id kept in the visitor's browser; lets a visitor continue their own conversation.
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  -- SHA-256 of the visitor's IP with a server secret: enough for rate limiting, not reversible.
  ip_hash text,
  page_url text check (char_length(page_url) <= 500),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create index conversations_assistant_idx on public.conversations (assistant_id, last_message_at desc);
create index conversations_ip_idx on public.conversations (ip_hash, last_message_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  assistant_id uuid not null references public.assistants (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  -- For assistant messages: the documents the answer was grounded in [{documentId, title}].
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  -- True when the assistant could not answer from the knowledge base (shown to the owner as a
  -- gap to fill).
  unanswered boolean not null default false,
  created_at timestamptz not null default now()
);

create index messages_conversation_idx on public.messages (conversation_id, id);
create index messages_assistant_month_idx on public.messages (assistant_id, created_at)
  where role = 'assistant';

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  assistant_id uuid not null references public.assistants (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  contact text not null check (char_length(contact) between 3 and 200),
  note text not null default '' check (char_length(note) <= 1000),
  ip_hash text,
  created_at timestamptz not null default now()
);

create index leads_assistant_idx on public.leads (assistant_id, created_at desc);
create index leads_ip_idx on public.leads (ip_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.assistants enable row level security;
alter table public.documents enable row level security;
alter table public.chunks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;

-- Guests get nothing from the Data API.
revoke all on public.assistants, public.documents, public.chunks, public.conversations,
  public.messages, public.leads from anon;

-- Assistants: owner reads and edits the presentation fields; the limit and owner are server-only.
create policy "owner reads own assistant" on public.assistants
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner updates own assistant" on public.assistants
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke insert, update, delete on public.assistants from authenticated;
grant update (name, greeting, accent_color, instructions, updated_at) on public.assistants
  to authenticated;

-- Documents and chunks: the owner manages them (uploads go through a validated server action
-- that acts as the user, so RLS still applies).
create policy "owner reads own documents" on public.documents
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));
create policy "owner adds own documents" on public.documents
  for insert to authenticated with check (assistant_id = (select private.my_assistant_id()));
create policy "owner updates own documents" on public.documents
  for update to authenticated
  using (assistant_id = (select private.my_assistant_id()))
  with check (assistant_id = (select private.my_assistant_id()));
create policy "owner deletes own documents" on public.documents
  for delete to authenticated using (assistant_id = (select private.my_assistant_id()));

revoke update on public.documents from authenticated;
grant update (title, chunk_count) on public.documents to authenticated;

create policy "owner reads own chunks" on public.chunks
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));
create policy "owner adds own chunks" on public.chunks
  for insert to authenticated with check (assistant_id = (select private.my_assistant_id()));

revoke update, delete on public.chunks from authenticated;

-- Conversations, messages, leads: the owner reads and deletes; only the server creates them.
create policy "owner reads own conversations" on public.conversations
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));
create policy "owner deletes own conversations" on public.conversations
  for delete to authenticated using (assistant_id = (select private.my_assistant_id()));

create policy "owner reads own messages" on public.messages
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));

create policy "owner reads own leads" on public.leads
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));
create policy "owner deletes own leads" on public.leads
  for delete to authenticated using (assistant_id = (select private.my_assistant_id()));

revoke insert, update on public.conversations, public.messages, public.leads from authenticated;
revoke delete on public.messages from authenticated;

-- ---------------------------------------------------------------------------
-- Retrieval
-- ---------------------------------------------------------------------------
-- Returns the chunks of one assistant that best match the search terms. Full-text match first
-- (any of the terms, prefix match), trigram similarity as a fallback for typos and inflected
-- forms. Called only by the server (service role) when answering a visitor.
create function public.match_chunks(
  p_assistant_id uuid,
  p_terms text[],
  p_query text,
  p_limit integer default 6
)
returns table (id bigint, document_id uuid, title text, content text, score real)
language sql
stable
set search_path = ''
as $$
  with q as (
    select case
      when coalesce(array_length(p_terms, 1), 0) = 0 then null
      else to_tsquery('simple', array_to_string(
        array(select quote_literal(t) || ':*' from unnest(p_terms) as t), ' | '))
    end as tsq
  )
  select c.id, c.document_id, d.title, c.content,
    (coalesce(ts_rank_cd(c.fts, q.tsq, 32), 0) * 2
      + extensions.word_similarity(p_query, c.content))::real as score
  from public.chunks c
  join public.documents d on d.id = c.document_id
  cross join q
  where c.assistant_id = p_assistant_id
    and ((q.tsq is not null and c.fts @@ q.tsq)
      or extensions.word_similarity(p_query, c.content) > 0.3)
  order by score desc, c.id
  limit least(greatest(p_limit, 1), 12)
$$;

revoke execute on function public.match_chunks(uuid, text[], text, integer)
  from public, anon, authenticated;
grant execute on function public.match_chunks(uuid, text[], text, integer) to service_role;
