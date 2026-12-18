-- v2: a token can have several conditions. The single `condition` column stays (unused from now on); its values are copied across. Additive only.
alter table v2.scene_tokens add column if not exists conditions text[] not null default '{}';
update v2.scene_tokens set conditions = array[condition] where condition is not null and conditions = '{}';
