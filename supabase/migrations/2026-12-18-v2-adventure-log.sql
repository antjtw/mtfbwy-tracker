-- v2: a record of what the Games Master changes in an adventure (Despair adjustments, vitals), kept so nothing is lost between sessions. Additive only.
create table if not exists v2.adventure_log (
  id            bigserial primary key,
  adventure_id  uuid not null references v2.adventures(id) on delete cascade,
  at            timestamptz not null default now(),
  actor         uuid,
  kind          text not null,
  data          jsonb not null default '{}'::jsonb
);
create index if not exists adventure_log_adventure_at on v2.adventure_log (adventure_id, at desc);
alter table v2.adventure_log enable row level security;
