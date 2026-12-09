-- Chrome extension: API keys are visible only to their owner (never the hash), are created and
-- used only by the server, and saving the same web page twice replaces it atomically.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

delete from auth.users;
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.example'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.example');

select set_config('test.alice', (select id::text from public.assistants
  where owner_id = '11111111-1111-4111-8111-111111111111'), true);
select set_config('test.bob', (select id::text from public.assistants
  where owner_id = '22222222-2222-4222-8222-222222222222'), true);

insert into public.api_keys (assistant_id, name, key_hash, key_prefix) values
  (current_setting('test.alice')::uuid, 'Alice laptop', repeat('a', 64), 'rlk_aaaa'),
  (current_setting('test.bob')::uuid, 'Bob laptop', repeat('b', 64), 'rlk_bbbb');

-- Owners -------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.api_keys), 1, 'owner sees only own keys');
select is((select name from public.api_keys), 'Alice laptop', 'owner sees key name');
select throws_ok($$select key_hash from public.api_keys$$, '42501', null, 'the key hash is not readable');
select throws_ok(
  $$insert into public.api_keys (assistant_id, name, key_hash, key_prefix)
    values (private.my_assistant_id(), 'mine', repeat('c', 64), 'rlk_cccc')$$,
  '42501', null, 'owners cannot insert keys directly (the server generates them)');
select throws_ok($$delete from public.api_keys$$, '42501', null,
  'owners cannot delete keys directly (revoking goes through the server)');
select throws_ok($$select * from public.use_api_key(repeat('a', 64))$$, '42501', null,
  'owners cannot call use_api_key');
select throws_ok(
  $$select * from public.save_web_document(private.my_assistant_id(), 't', 'https://x.example/',
    30, array['some text here'])$$,
  '42501', null, 'owners cannot call save_web_document');
reset role;

set local role anon;
select throws_ok($$select * from public.api_keys$$, '42501', null, 'guests cannot read keys');
reset role;

-- Server: keys ---------------------------------------------------------------
set local role service_role;
select is((select assistant_id::text from public.use_api_key(repeat('a', 64))),
  current_setting('test.alice'), 'a valid key resolves to its assistant');
select is((select count(*)::int from public.use_api_key(repeat('f', 64))), 0, 'an unknown key resolves to nothing');
select ok((select allowed from public.use_api_key(repeat('a', 64), 2)), 'second request within the limit is allowed');
select ok(not (select allowed from public.use_api_key(repeat('a', 64), 2)), 'third request over the limit is refused');
reset role;

update public.api_keys set window_started_at = now() - interval '61 minutes'
where key_hash = repeat('a', 64);
set local role service_role;
select ok((select allowed from public.use_api_key(repeat('a', 64), 2)), 'the limit resets after an hour');
reset role;

insert into public.api_keys (assistant_id, name, key_hash, key_prefix)
select current_setting('test.alice')::uuid, 'k' || i, repeat(i::text, 64), 'rlk_' || i
from generate_series(1, 4) as i;
select throws_ok(
  $$insert into public.api_keys (assistant_id, name, key_hash, key_prefix)
    values (current_setting('test.alice')::uuid, 'sixth', repeat('9', 64), 'rlk_9999')$$,
  'P0003', null, 'at most 5 keys per assistant');

-- Server: web pages ----------------------------------------------------------
set local role service_role;
select is(
  (select created from public.save_web_document(current_setting('test.alice')::uuid, 'Delivery',
    'https://shop.example/delivery', 40, array['First version of the page.', 'Second part.'])),
  true, 'a new URL creates a document');
select is(
  (select created from public.save_web_document(current_setting('test.alice')::uuid, 'Delivery (new)',
    'https://shop.example/delivery', 30, array['Updated page text.'])),
  false, 'the same URL replaces the document');
reset role;

select is((select count(*)::int from public.documents
  where source_url = 'https://shop.example/delivery'), 1, 'no duplicate document for the same URL');
select is((select string_agg(c.content, '|' order by c.position) from public.chunks c
  join public.documents d on d.id = c.document_id
  where d.source_url = 'https://shop.example/delivery'),
  'Updated page text.', 'old chunks are replaced by the new ones');

insert into public.documents (assistant_id, title, source_type, char_count)
select current_setting('test.bob')::uuid, 'doc ' || i, 'text', 10 from generate_series(1, 5) as i;
set local role service_role;
select throws_ok(
  $$select * from public.save_web_document(current_setting('test.bob')::uuid, 'Page',
    'https://bob.example/', 30, array['text'])$$,
  'P0002', null, 'the plan document limit applies to web pages');
reset role;

select throws_ok(
  $$insert into public.documents (assistant_id, title, source_type, source_url, char_count)
    values (current_setting('test.alice')::uuid, 'x', 'web', 'javascript:alert(1)', 1)$$,
  '23514', null, 'only http(s) source URLs are stored');

select * from finish();
rollback;
