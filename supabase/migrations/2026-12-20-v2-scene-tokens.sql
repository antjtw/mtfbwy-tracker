-- v2: tokens on a scene (Heroes and Games Master markers) and a Hero start point. Additive only.
create table if not exists v2.scene_tokens (
  id        uuid primary key default gen_random_uuid(),
  scene_id  uuid not null references v2.scenes(id) on delete cascade,
  kind      text not null check (kind in ('hero', 'marker')),
  hero_id   text,
  label     text not null default '',
  colour    text not null default '#d84a4a',
  x         real not null default 140,
  y         real not null default 140,
  created_at timestamptz not null default now(),
  check ((kind = 'hero') = (hero_id is not null))
);
create unique index if not exists scene_tokens_hero on v2.scene_tokens (scene_id, hero_id) where hero_id is not null;
create index if not exists scene_tokens_scene on v2.scene_tokens (scene_id);
alter table v2.scene_tokens enable row level security;
alter table v2.scenes add column if not exists start_x real;
alter table v2.scenes add column if not exists start_y real;
