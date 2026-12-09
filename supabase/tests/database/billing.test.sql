-- Billing: owners read but never change their plan; only apply_subscription (service role)
-- does, safely against retries and out-of-order events; plan limits are enforced in SQL.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

delete from auth.users;
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.example'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.example');

select set_config('test.alice',
  (select id::text from public.assistants where owner_id = '11111111-1111-4111-8111-111111111111'), true);

select is((select count(*)::int from public.billing), 2, 'every new assistant gets a billing row');
select is((select plan from public.billing where assistant_id = current_setting('test.alice')::uuid),
  'free', 'new accounts start on Free');
select is((select monthly_message_limit from public.assistants where id = current_setting('test.alice')::uuid),
  100, 'Free allows 100 answers');

-- Owner view.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.billing), 1, 'owner sees only own billing row');
select throws_ok($$update public.billing set plan = 'pro'$$, '42501', null, 'owner cannot upgrade themselves');
select throws_ok(
  $$select public.apply_subscription(private.my_assistant_id(), 'cus', 'sub', 'active', false, now(), now())$$,
  '42501', null, 'owner cannot call apply_subscription');
select throws_ok($$select * from public.stripe_events$$, '42501', null, 'owner cannot read Stripe events');

-- Document limit on Free: 5.
insert into public.documents (assistant_id, title, source_type, char_count)
select private.my_assistant_id(), 'Doc ' || n, 'text', 10 from generate_series(1, 5) n;
select throws_ok(
  $$insert into public.documents (assistant_id, title, source_type, char_count)
    values (private.my_assistant_id(), 'Sixth', 'text', 10)$$,
  'P0002', null, 'Free plan stops at 5 documents');
reset role;

-- Webhook path (service role).
set local role service_role;
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_1', 'active', false,
  '2027-01-09', '2026-12-09 10:00'), 'pro', 'active subscription → Pro');
select is((select monthly_message_limit from public.assistants where id = current_setting('test.alice')::uuid),
  2000, 'Pro raises the answer limit');
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_1', 'canceled', false,
  null, '2026-12-09 09:00'), null, 'an older event is ignored');
select is((select plan from public.billing where assistant_id = current_setting('test.alice')::uuid),
  'pro', 'plan unchanged by the stale event');
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_1', 'past_due', false,
  '2027-01-09', '2026-12-10'), 'pro', 'past_due keeps Pro during payment retries');
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_1', 'canceled', false,
  null, '2026-12-11'), 'free', 'cancelled subscription → Free');
select is((select monthly_message_limit from public.assistants where id = current_setting('test.alice')::uuid),
  100, 'Free limit restored');
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_2', 'active', false,
  '2027-02-12', '2026-12-12'), 'pro', 're-subscribing → Pro');
select is(public.apply_subscription(current_setting('test.alice')::uuid, 'cus_a', 'sub_1', 'canceled', false,
  null, '2026-12-13'), null, 'a late event about the old subscription does not downgrade the new one');
select is(public.apply_subscription('00000000-0000-4000-8000-000000000000', 'cus', 'sub', 'active', false,
  null, now()), null, 'unknown assistant → nothing happens');
reset role;

-- Pro allows more documents.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select lives_ok(
  $$insert into public.documents (assistant_id, title, source_type, char_count)
    values (private.my_assistant_id(), 'Sixth', 'text', 10)$$,
  'Pro allows a sixth document');
reset role;

select * from finish();
rollback;
