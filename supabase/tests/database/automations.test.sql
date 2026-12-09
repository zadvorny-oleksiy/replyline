-- Automations: owners read but never write their integrations, codes and delivery log;
-- the delivery queue hands each job to one worker only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

delete from auth.users;
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.example'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.example');

select is((select count(*)::int from public.integrations), 2, 'every new assistant gets an integrations row');
select ok((select length(webhook_secret) = 48 from public.integrations limit 1), 'a random signing secret is generated');

insert into public.outbox (assistant_id, channel, event, payload)
select assistant_id, 'telegram', 'test', '{}'::jsonb from public.integrations;
insert into public.telegram_link_codes (code_hash, assistant_id)
select 'hash-' || assistant_id, assistant_id from public.integrations;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.integrations), 1, 'owner sees only own integrations');
select is((select count(*)::int from public.outbox), 1, 'owner sees only own delivery log');
select throws_ok($$update public.integrations set webhook_url = 'http://169.254.169.254/'$$, '42501', null,
  'owner cannot set a webhook URL directly (server validates it)');
select throws_ok($$update public.integrations set telegram_chat_id = 42$$, '42501', null,
  'owner cannot point notifications at an arbitrary chat');
select throws_ok($$select * from public.telegram_link_codes$$, '42501', null, 'link codes are not readable');
select throws_ok($$select * from public.claim_outbox(10)$$, '42501', null, 'owners cannot run the delivery queue');
reset role;

set local role service_role;
select is((select count(*)::int from public.claim_outbox(10)), 2, 'claim takes the due jobs');
select is((select count(*)::int from public.claim_outbox(10)), 0, 'a claimed job is not handed out twice');
reset role;

update public.outbox set next_attempt_at = now() - interval '1 second';
set local role service_role;
select is((select max(attempts) from public.claim_outbox(10)), 2, 'a job stuck in sending is retried, counting attempts');
reset role;

select * from finish();
rollback;
