-- v2: adversaries and environments for an adventure (the stat block is one jsonb document), and tokens that point at them. Additive only.
create table if not exists v2.adversaries (
  id           uuid primary key default gen_random_uuid(),
  adventure_id uuid not null references v2.adventures(id) on delete cascade,
  kind         text not null check (kind in ('adversary', 'environment')),
  name         text not null,
  sheet        jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists adversaries_adventure on v2.adversaries (adventure_id, kind);
alter table v2.adversaries enable row level security;
alter table v2.scene_tokens add column if not exists adversary_id uuid references v2.adversaries(id) on delete cascade;
alter table v2.scene_tokens add column if not exists hp_marked int not null default 0 check (hp_marked >= 0);
