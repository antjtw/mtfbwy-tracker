-- v2 Phase 1: accounts. Additive only: a new `v2` schema, nothing in `public` is touched.
-- Safe to run twice. The app reaches these tables from the server only (service connection),
-- so row level security is on with no policies: nobody else can read or write them.
create schema if not exists v2;

-- One profile per Supabase Auth user. The email lives in auth.users; the username is what people log in with.
create table if not exists v2.profiles (
  user_id                uuid primary key,
  username               text not null,
  username_lower         text not null,
  display_name           text not null default '',
  email_updates          boolean not null default false,  -- opt-in, separate from activating the account
  email_updates_at       timestamptz,                     -- when they chose, and which wording they saw
  email_updates_version  text,
  prefs                  jsonb not null default '{}'::jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint profiles_username_shape check (username_lower ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_username_lower_matches check (username_lower = lower(username))
);
create unique index if not exists profiles_username_lower_key on v2.profiles (username_lower);

-- Each old passcode-era player slot can be claimed by one account, once.
create table if not exists v2.legacy_claims (
  player_id   text primary key references public.players(id) on delete cascade,
  user_id     uuid not null,
  claimed_at  timestamptz not null default now()
);
create index if not exists legacy_claims_user_idx on v2.legacy_claims (user_id);

alter table v2.profiles enable row level security;
alter table v2.legacy_claims enable row level security;

-- Tie both to Supabase Auth when it is there (a plain Postgres, as in the tests, has no auth schema).
do $$
begin
  if to_regclass('auth.users') is not null then
    if not exists (select 1 from pg_constraint where conname = 'profiles_user_fk') then
      alter table v2.profiles add constraint profiles_user_fk foreign key (user_id) references auth.users(id) on delete cascade;
    end if;
    if not exists (select 1 from pg_constraint where conname = 'legacy_claims_user_fk') then
      alter table v2.legacy_claims add constraint legacy_claims_user_fk foreign key (user_id) references auth.users(id) on delete cascade;
    end if;
  end if;
end $$;
