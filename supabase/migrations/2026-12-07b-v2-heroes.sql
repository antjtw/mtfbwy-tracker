-- v2 Phase 1: Heroes that belong to an account. Additive only, in the v2 schema. Safe to run twice.
-- `hero` is the builder's record (what the player chose, plus play state). `tracker` is the sheet's slot record
-- (name, build line, hit points, Willpower and usage), the same shape the existing tracker already reads.
-- Both are kept as one JSON each for now; they split into proper columns when groups need them (Phase 2).
create table if not exists v2.heroes (
  id           text primary key,
  owner_id     uuid not null,
  name         text not null,
  hero         jsonb not null,
  tracker      jsonb not null,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists heroes_owner_idx on v2.heroes (owner_id) where archived_at is null;
alter table v2.heroes enable row level security;

do $$
begin
  if to_regclass('auth.users') is not null and not exists (select 1 from pg_constraint where conname = 'v2_heroes_owner_fk') then
    alter table v2.heroes add constraint v2_heroes_owner_fk foreign key (owner_id) references auth.users(id) on delete cascade;
  end if;
end $$;
