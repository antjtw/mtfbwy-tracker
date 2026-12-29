-- v2: hyperspace navigation for the virtual tabletop. Where the crew is, the ships they can use, and journeys. Additive only.
create table if not exists v2.nav_state (
  adventure_id      uuid primary key references v2.adventures(id) on delete cascade,
  current_system    text,
  ship_id           uuid,
  pace              numeric not null default 1 check (pace > 0 and pace <= 12),
  heat              int not null default 0 check (heat between 0 and 6),
  show_odds         boolean not null default false,
  lane_overrides    jsonb not null default '{}'::jsonb,
  unlocked          text[] not null default '{}',
  service_overrides jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);
alter table v2.nav_state enable row level security;

create table if not exists v2.ships (
  id             uuid primary key default gen_random_uuid(),
  adventure_id   uuid not null references v2.adventures(id) on delete cascade,
  name           text not null,
  hyperdrive     numeric not null default 1 check (hyperdrive >= 0.5 and hyperdrive <= 4),
  plotting       numeric not null default 1 check (plotting > 0 and plotting <= 3),
  backup_class   numeric check (backup_class is null or (backup_class >= 0.5 and backup_class <= 20)),
  weapons        text not null default '',
  notes          text not null default '',
  created_at     timestamptz not null default now()
);
create index if not exists ships_adventure on v2.ships (adventure_id, created_at);
alter table v2.ships enable row level security;

create table if not exists v2.journeys (
  id             uuid primary key default gen_random_uuid(),
  adventure_id   uuid not null references v2.adventures(id) on delete cascade,
  ship_id        uuid,
  mode           text not null default 'ship' check (mode in ('ship', 'service')),
  request        jsonb not null,
  route          jsonb not null,
  status         text not null default 'planned' check (status in ('planned', 'travelling', 'interrupted', 'arrived', 'cancelled')),
  progress       jsonb not null default '{}'::jsonb,
  route_key      text,
  created_by     uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists journeys_adventure on v2.journeys (adventure_id, created_at desc);
alter table v2.journeys enable row level security;
