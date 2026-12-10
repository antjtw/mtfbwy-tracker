-- v2: a group can point at the virtual tabletop where its game runs. Additive, safe to run twice.
alter table v2.adventure_groups add column if not exists vtt_url text not null default '';
