-- v2 admin: an admin flag and an account status on profiles, and per-account content pack overrides.
-- Additive only, in the v2 schema. Safe to run twice.
alter table v2.profiles add column if not exists is_admin boolean not null default false;
alter table v2.profiles add column if not exists status text not null default 'active';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_status_check') then
    alter table v2.profiles add constraint profiles_status_check check (status in ('active', 'suspended'));
  end if;
end $$;

-- Which content packs an account has switched on or off. Packs themselves (the base rules and the add-on books)
-- are listed in code; only the per-account choices live here. The base rules are always on.
create table if not exists v2.account_packs (
  user_id     uuid not null,
  pack_id     text not null,
  enabled     boolean not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, pack_id)
);
alter table v2.account_packs enable row level security;

do $$
begin
  if to_regclass('auth.users') is not null and not exists (select 1 from pg_constraint where conname = 'account_packs_user_fk') then
    alter table v2.account_packs add constraint account_packs_user_fk foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
