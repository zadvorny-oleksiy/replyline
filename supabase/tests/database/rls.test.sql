-- Row Level Security: an owner sees and changes only their own assistant's data; guests see
-- nothing; visitors' rows are created only by the server (service role).
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Start from an empty set of accounts (all of this is rolled back at the end).
delete from auth.users;

-- Two owners (the trigger gives each an assistant).
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.example'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.example');

select is((select count(*)::int from public.assistants), 2, 'trigger creates an assistant per new user');

-- Seed data for both, as the service role.
set local role service_role;
insert into public.documents (id, assistant_id, title, source_type, char_count)
select gen_random_uuid(), id, 'Doc of ' || owner_id, 'text', 10 from public.assistants;
insert into public.chunks (document_id, assistant_id, position, content)
select d.id, d.assistant_id, 0, 'Delivery costs five dollars' from public.documents d;
insert into public.conversations (id, assistant_id, visitor_id)
select gen_random_uuid(), id, 'visitor-123' from public.assistants;
insert into public.messages (conversation_id, assistant_id, role, content)
select c.id, c.assistant_id, 'user', 'hello' from public.conversations c;
insert into public.leads (assistant_id, name, contact)
select id, 'Lead', 'lead@test.example' from public.assistants;
reset role;
select set_config('test.bob_assistant',
  (select id::text from public.assistants where owner_id = '22222222-2222-4222-8222-222222222222'), true);

-- Alice signs in.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

select is((select count(*)::int from public.assistants), 1, 'owner sees only own assistant');
select is((select count(*)::int from public.documents), 1, 'owner sees only own documents');
select is((select count(*)::int from public.chunks), 1, 'owner sees only own chunks');
select is((select count(*)::int from public.conversations), 1, 'owner sees only own conversations');
select is((select count(*)::int from public.messages), 1, 'owner sees only own messages');
select is((select count(*)::int from public.leads), 1, 'owner sees only own leads');

select lives_ok(
  $$update public.assistants set name = 'Alice Cafe' where owner_id = auth.uid()$$,
  'owner can rename own assistant');
select throws_ok(
  $$update public.assistants set monthly_message_limit = 999999$$,
  '42501', null, 'owner cannot raise own message limit');
select throws_ok(
  $$update public.assistants set owner_id = '22222222-2222-4222-8222-222222222222'$$,
  '42501', null, 'owner cannot transfer the assistant');

-- Bob's rows are invisible, so updates/deletes on them affect nothing.
update public.assistants set name = 'hacked' where owner_id = '22222222-2222-4222-8222-222222222222';
delete from public.documents where assistant_id <> private.my_assistant_id();
delete from public.leads where assistant_id <> private.my_assistant_id();

select throws_ok(
  $$insert into public.documents (assistant_id, title, source_type, char_count)
    values (current_setting('test.bob_assistant')::uuid, 'x', 'text', 1)$$,
  '42501', null, 'owner cannot add documents to another assistant');
select throws_ok(
  $$insert into public.chunks (document_id, assistant_id, position, content)
    select d.id, current_setting('test.bob_assistant')::uuid, 7, 'x' from public.documents d$$,
  'P0001', 'chunk assistant_id must match its document',
  'owner cannot add chunks to another assistant (blocked by the consistency trigger, then RLS)');
select throws_ok(
  $$insert into public.messages (conversation_id, assistant_id, role, content)
    select id, assistant_id, 'assistant', 'fake' from public.conversations$$,
  '42501', null, 'owner cannot write messages (server only)');
select throws_ok(
  $$insert into public.leads (assistant_id, name, contact) values (private.my_assistant_id(), 'x', 'y@z.com')$$,
  '42501', null, 'owner cannot create leads (server only)');
select throws_ok(
  $$update public.chunks set content = 'changed'$$,
  '42501', null, 'chunks are immutable for owners');
select throws_ok(
  $$select * from public.match_chunks(private.my_assistant_id(), array['delivery'], 'delivery', 5)$$,
  '42501', null, 'owners cannot call the search function directly');

reset role;
select is((select name from public.assistants where owner_id = '22222222-2222-4222-8222-222222222222'),
  'My business', 'other owner''s assistant unchanged');
select is((select count(*)::int from public.documents), 2, 'other owner''s documents not deleted');
select is((select count(*)::int from public.leads), 2, 'other owner''s leads not deleted');

-- Guests get nothing.
set local role anon;
select throws_ok($$select * from public.assistants$$, '42501', null, 'guests cannot read assistants');
select throws_ok($$select * from public.leads$$, '42501', null, 'guests cannot read leads');
reset role;

-- Search (service role) returns only the requested assistant's chunks.
set local role service_role;
select is(
  (select count(*)::int from public.match_chunks(
    (select id from public.assistants where owner_id = '11111111-1111-4111-8111-111111111111'),
    array['delivery'], 'delivery', 10)),
  1, 'search is scoped to one assistant');
reset role;

select * from finish();
rollback;
