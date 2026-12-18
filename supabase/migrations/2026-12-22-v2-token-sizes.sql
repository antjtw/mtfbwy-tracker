-- v2: the grid square is 64px, and tokens have a size of their own (tiny 24, small 32, medium 48, large 96, huge 160). Additive only.
alter table v2.scenes alter column grid_size set default 64;
alter table v2.scene_tokens add column if not exists size text not null default 'medium';
