-- v2: several Heroes per player in an adventure group, each active or inactive. Additive only, safe to run twice.
-- group_members still says who is in the group and in what role; group_heroes says which of their Heroes are in it.
-- visibility: 'gm' = only the Games Master (who can always read a sheet, never change it); 'group' = the other players too.
create table if not exists v2.group_heroes (
  group_id    uuid not null references v2.adventure_groups(id) on delete cascade,
  hero_id     text not null,
  user_id     uuid not null,
  active      boolean not null default true,
  visibility  text not null default 'gm' check (visibility in ('gm', 'group')),
  added_at    timestamptz not null default now(),
  primary key (group_id, hero_id)
);
create index if not exists group_heroes_user_idx on v2.group_heroes (group_id, user_id);
alter table v2.group_heroes enable row level security;

-- Heroes already brought to a group through group_members.hero_id
insert into v2.group_heroes (group_id, hero_id, user_id)
select group_id, hero_id, user_id from v2.group_members where hero_id is not null
on conflict do nothing;
