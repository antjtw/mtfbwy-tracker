-- v2: scenes for the virtual tabletop. A scene is a map with an optional grid; the adventure has one live scene. Additive only.
create table if not exists v2.scenes (
  id            uuid primary key default gen_random_uuid(),
  adventure_id  uuid not null references v2.adventures(id) on delete cascade,
  name          text not null,
  map_path      text,
  grid_on       boolean not null default false,
  grid_size     int not null default 70 check (grid_size between 10 and 400),
  grid_x        int not null default 0,
  grid_y        int not null default 0,
  position      int not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists scenes_adventure on v2.scenes (adventure_id, position, created_at);
alter table v2.scenes enable row level security;
alter table v2.adventures add column if not exists active_scene_id uuid;

-- Map images: a public bucket (paths are unguessable), up to 10 MB each
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('maps', 'maps', true, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
