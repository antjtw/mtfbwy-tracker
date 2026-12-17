-- v2: a small profile picture (a data URL, resized in the browser) shown beside a player's name in groups. Additive only.
alter table v2.profiles add column if not exists avatar text;
