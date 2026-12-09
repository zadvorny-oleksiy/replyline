-- Cost guard for a public deployment: answers written by Claude are marked, so the server can
-- cap them per day across all assistants (AI_DAILY_ANSWER_LIMIT). Over the cap the assistant
-- keeps working in offline mode (quoted excerpts).
alter table public.messages add column ai_generated boolean not null default false;

create index messages_ai_generated_idx on public.messages (created_at) where ai_generated;
