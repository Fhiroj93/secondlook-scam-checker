-- Run once in the Supabase SQL editor. Only the server (service role) may read or write.
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(), scam_type text not null, sample text not null,
  signature jsonb not null, indicators jsonb not null default '[]', reports integer not null default 1,
  approved boolean not null default false, first_seen timestamptz not null default now(), last_seen timestamptz not null default now());
create table if not exists campaign_keys (key text not null, campaign_id uuid not null references campaigns(id) on delete cascade, primary key (key, campaign_id));
create table if not exists reports (campaign_id uuid not null references campaigns(id) on delete cascade, reporter text not null, created_at timestamptz not null default now(), primary key (campaign_id, reporter));
create index if not exists campaigns_seen on campaigns (last_seen desc);

alter table campaigns enable row level security;
alter table campaign_keys enable row level security;
alter table reports enable row level security;

create or replace function find_campaigns(lookup text[]) returns setof campaigns language sql stable as $$
  select * from campaigns where id in (select campaign_id from campaign_keys where key = any(lookup)) order by reports desc limit 50;
$$;
create or replace function add_report(campaign uuid, who text, new_indicators jsonb) returns boolean language plpgsql as $$
declare added integer;
begin
  insert into reports (campaign_id, reporter) values (campaign, who) on conflict do nothing;
  get diagnostics added = row_count;
  if added = 0 then return false; end if;
  update campaigns set reports = reports + 1, last_seen = now(),
    indicators = (select coalesce(jsonb_agg(distinct v), '[]') from jsonb_array_elements(indicators || new_indicators) v) where id = campaign;
  return true;
end $$;
revoke execute on function find_campaigns(text[]), add_report(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function find_campaigns(text[]), add_report(uuid, text, jsonb) to service_role;
