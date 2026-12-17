-- v2: a group has an owner, and every adventure in it has its own Games Master (whoever started it). Additive only.
alter table v2.adventures add column if not exists gm_id uuid;
update v2.adventures a set gm_id = g.owner_id from v2.adventure_groups g where g.id = a.group_id and a.gm_id is null;
