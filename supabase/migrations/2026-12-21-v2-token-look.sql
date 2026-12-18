-- v2: how a token looks on the map: a condition (one at a time, like the design's swap), a facing in degrees, and an optional number. Additive only.
alter table v2.scene_tokens add column if not exists condition text;
alter table v2.scene_tokens add column if not exists facing int not null default 0;
alter table v2.scene_tokens add column if not exists number int;
