-- v2: a group (a table of players) runs several adventures. Additive only, safe to run twice.
-- The group keeps its title, description, members and invite link. Each adventure has its own title, canon year (BBY or ABY),
-- description, tabletop link and whether it is active or past, and says which of the group's Heroes are in it.
-- Despair will belong to the adventure (a later step); until then the old despair table still works by name.
create table if not exists v2.adventures (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references v2.adventure_groups(id) on delete cascade,
  title       text not null,
  year        integer not null default 0 check (year between 0 and 99999),
  era         text not null default 'BBY' check (era in ('BBY', 'ABY')),
  blurb       text not null default '',
  vtt_url     text not null default '',
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists adventures_group_idx on v2.adventures (group_id);
alter table v2.adventures enable row level security;

create table if not exists v2.adventure_heroes (
  adventure_id  uuid not null references v2.adventures(id) on delete cascade,
  hero_id       text not null,
  active        boolean not null default true,
  added_at      timestamptz not null default now(),
  primary key (adventure_id, hero_id)
);
alter table v2.adventure_heroes enable row level security;

-- A group no longer needs a year of its own
alter table v2.adventure_groups alter column year set default 0;
alter table v2.adventure_groups alter column era set default 'BBY';

-- Every existing group becomes a group with one adventure, which keeps its id so nothing that points at it breaks
insert into v2.adventures (id, group_id, title, year, era, blurb, vtt_url, created_at)
select g.id, g.id, g.title, g.year, g.era, g.blurb, coalesce(g.vtt_url, ''), g.created_at
from v2.adventure_groups g
where g.archived_at is null
on conflict do nothing;

insert into v2.adventure_heroes (adventure_id, hero_id, active)
select gh.group_id, gh.hero_id, gh.active
from v2.group_heroes gh
join v2.adventures a on a.id = gh.group_id
on conflict do nothing;
