-- Billing: one row per assistant with its plan and Stripe subscription state.
--
-- The plan decides the limits (AI answers per month, number of documents). Only Stripe webhooks
-- (verified on the server) change it, through public.apply_subscription, which runs as the
-- service role. Owners can read their own billing row.

create table public.billing (
  -- on update cascade: the demo seed gives its assistant a fixed id after sign-up.
  assistant_id uuid primary key
    references public.assistants (id) on delete cascade on update cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text,
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz,
  -- `created` of the last Stripe event applied. Stripe does not guarantee delivery order; an
  -- event older than what is already applied is ignored.
  last_event_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Stripe event ids already processed (Stripe retries deliveries; each event applies once).
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

alter table public.billing enable row level security;
alter table public.stripe_events enable row level security;

revoke all on public.billing, public.stripe_events from anon;
revoke all on public.stripe_events from authenticated;
revoke insert, update, delete on public.billing from authenticated;

create policy "owner reads own billing" on public.billing
  for select to authenticated using (assistant_id = (select private.my_assistant_id()));

-- Existing assistants start on the free plan; new ones get a row from the trigger below.
insert into public.billing (assistant_id) select id from public.assistants
on conflict do nothing;

create function private.create_billing_for_assistant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.billing (assistant_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke execute on function private.create_billing_for_assistant() from public, anon, authenticated;

create trigger on_assistant_created_billing
  after insert on public.assistants
  for each row execute function private.create_billing_for_assistant();

-- Plan limits. Kept in SQL so the database is the single source of truth for enforcement.
create function public.plan_message_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'pro' then 2000 else 100 end
$$;

create function public.plan_document_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'pro' then 100 else 5 end
$$;

-- Applies a Stripe subscription state to an assistant, atomically:
--   * ignores events older than the last applied one (out-of-order delivery);
--   * sets the plan from the status (active/trialing/past_due keep Pro; anything else is Free);
--   * updates the assistant's monthly answer limit to match.
-- Returns the resulting plan, or null when the event was stale or the assistant is unknown.
create function public.apply_subscription(
  p_assistant_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_status text,
  p_cancel_at_period_end boolean,
  p_current_period_end timestamptz,
  p_event_at timestamptz
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_plan text := case when p_status in ('active', 'trialing', 'past_due') then 'pro' else 'free' end;
  v_updated integer;
begin
  update public.billing b
  set plan = v_plan,
      stripe_customer_id = coalesce(p_customer_id, b.stripe_customer_id),
      stripe_subscription_id = case when v_plan = 'pro' then p_subscription_id
                                    when b.stripe_subscription_id = p_subscription_id then null
                                    else b.stripe_subscription_id end,
      subscription_status = p_status,
      cancel_at_period_end = coalesce(p_cancel_at_period_end, false),
      current_period_end = p_current_period_end,
      last_event_at = p_event_at,
      updated_at = now()
  where b.assistant_id = p_assistant_id
    and (b.last_event_at is null or b.last_event_at <= p_event_at)
    -- A stale event about an older, replaced subscription must not downgrade a newer one.
    and not (v_plan = 'free' and b.stripe_subscription_id is not null
             and b.stripe_subscription_id <> p_subscription_id);
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return null;
  end if;

  update public.assistants
  set monthly_message_limit = public.plan_message_limit(v_plan), updated_at = now()
  where id = p_assistant_id;
  return v_plan;
end;
$$;

revoke execute on function public.apply_subscription(uuid, text, text, text, boolean, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_subscription(uuid, text, text, text, boolean, timestamptz, timestamptz)
  to service_role;

-- Document limit, enforced in the database so no code path can exceed it.
create function private.check_document_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  select plan into v_plan from public.billing where assistant_id = new.assistant_id;
  select count(*) into v_count from public.documents where assistant_id = new.assistant_id;
  if v_count >= public.plan_document_limit(coalesce(v_plan, 'free')) then
    raise exception 'document limit reached for plan %', coalesce(v_plan, 'free')
      using errcode = 'P0002', hint = 'upgrade';
  end if;
  return new;
end;
$$;

revoke execute on function private.check_document_limit() from public, anon, authenticated;

create trigger documents_plan_limit
  before insert on public.documents
  for each row execute function private.check_document_limit();
