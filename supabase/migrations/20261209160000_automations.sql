-- Automations: owners get notified about new leads and unanswered questions in Telegram, and can
-- send events to any HTTPS endpoint (Google Sheets via Apps Script, Zapier, Make, n8n…).
--
-- Every notification goes through an outbox table first: it is written in the same request that
-- created the lead, then delivered (and retried with backoff) by the server. A slow or broken
-- endpoint never makes the chat fail, and nothing is lost if delivery fails once.

create table public.integrations (
  assistant_id uuid primary key
    references public.assistants (id) on delete cascade on update cascade,
  telegram_chat_id bigint,
  telegram_username text,
  telegram_connected_at timestamptz,
  webhook_url text check (webhook_url is null or (char_length(webhook_url) <= 500 and webhook_url ~ '^https?://')),
  -- HMAC-SHA256 key for the X-Replyline-Signature header. Shown to the owner so their endpoint
  -- can verify that a request really came from Replyline.
  webhook_secret text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  notify_leads boolean not null default true,
  notify_unanswered boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.integrations (assistant_id) select id from public.assistants
on conflict do nothing;

create function private.create_integrations_for_assistant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.integrations (assistant_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke execute on function private.create_integrations_for_assistant() from public, anon, authenticated;

create trigger on_assistant_created_integrations
  after insert on public.assistants
  for each row execute function private.create_integrations_for_assistant();

-- One-time codes for connecting a Telegram chat: the owner opens t.me/<bot>?start=<code>.
-- Only a hash is stored; codes expire after 15 minutes and are deleted when used.
create table public.telegram_link_codes (
  code_hash text primary key,
  assistant_id uuid not null references public.assistants (id) on delete cascade on update cascade,
  expires_at timestamptz not null default now() + interval '15 minutes'
);

create table public.outbox (
  id bigint generated always as identity primary key,
  -- null = a message for the platform operator (e.g. a new paying customer).
  assistant_id uuid references public.assistants (id) on delete cascade on update cascade,
  channel text not null check (channel in ('telegram', 'webhook')),
  event text not null check (char_length(event) <= 60),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index outbox_due_idx on public.outbox (next_attempt_at) where status in ('pending', 'sending');
create index outbox_assistant_idx on public.outbox (assistant_id, id desc);

alter table public.integrations enable row level security;
alter table public.telegram_link_codes enable row level security;
alter table public.outbox enable row level security;

revoke all on public.integrations, public.telegram_link_codes, public.outbox from anon;
revoke all on public.telegram_link_codes from authenticated;
-- Owners change integrations only through validated server actions (the webhook URL must be
-- checked against internal addresses on the server), so no direct writes.
revoke insert, update, delete on public.integrations, public.outbox from authenticated;

create policy "owner reads own integrations" on public.integrations
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));
create policy "owner reads own deliveries" on public.outbox
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));

-- Picks due notifications for delivery and marks them as being sent, so two workers never send
-- the same one. A row stuck in 'sending' (worker crashed) becomes due again after 5 minutes.
create function public.claim_outbox(p_limit integer default 20)
returns setof public.outbox
language sql
set search_path = ''
as $$
  update public.outbox o
  set status = 'sending', attempts = o.attempts + 1, next_attempt_at = now() + interval '5 minutes'
  where o.id in (
    select id from public.outbox
    where status in ('pending', 'sending') and next_attempt_at <= now()
    order by id
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  returning o.*
$$;

revoke execute on function public.claim_outbox(integer) from public, anon, authenticated;
grant execute on function public.claim_outbox(integer) to service_role;

-- Old delivery log entries are not needed forever.
create function public.prune_outbox()
returns integer
language sql
set search_path = ''
as $$
  with deleted as (
    delete from public.outbox
    where status in ('sent', 'failed') and created_at < now() - interval '30 days'
    returning 1
  )
  select count(*)::int from deleted
$$;

revoke execute on function public.prune_outbox() from public, anon, authenticated;
grant execute on function public.prune_outbox() to service_role;
