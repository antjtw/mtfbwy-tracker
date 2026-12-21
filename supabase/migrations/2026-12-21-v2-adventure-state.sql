-- v2: what a table shares during an adventure (who holds the Focus, Countdowns, a rest being voted on, ammunition tracking).
-- Additive only, safe to run twice. Read and written through the app, never by hand.
alter table v2.adventures add column if not exists state jsonb not null default '{}'::jsonb;
