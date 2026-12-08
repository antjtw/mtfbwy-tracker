-- v2: adventure groups. Additive only, in the v2 schema. Safe to run twice.
-- A group has a title, a canon year (before or after the Battle of Yavin: BBY / ABY), a short blurb and an invite code.
-- Its members are accounts: the creator is the Games Master ('gm'); players join from the invite link and may bring one Hero.
create table if not exists v2.adventure_groups (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null,
  title        text not null,
  year         integer not null check (year between 0 and 99999),
  era          text not null check (era in ('BBY', 'ABY')),
  blurb        text not null default '',
  invite_code  text not null unique,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table v2.adventure_groups enable row level security;

create table if not exists v2.group_members (
  group_id   uuid not null references v2.adventure_groups(id) on delete cascade,
  user_id    uuid not null,
  role       text not null default 'player' check (role in ('gm', 'player', 'spectator')),
  hero_id    text,
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on v2.group_members (user_id);
alter table v2.group_members enable row level security;

do $$
begin
  if to_regclass('auth.users') is not null and not exists (select 1 from pg_constraint where conname = 'v2_groups_owner_fk') then
    alter table v2.adventure_groups add constraint v2_groups_owner_fk foreign key (owner_id) references auth.users(id) on delete cascade;
  end if;
  if to_regclass('auth.users') is not null and not exists (select 1 from pg_constraint where conname = 'v2_group_members_user_fk') then
    alter table v2.group_members add constraint v2_group_members_user_fk foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
