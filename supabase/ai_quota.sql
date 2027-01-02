-- Fiszki 6.22: independent AI quota. No changes to learning data.
create schema if not exists fiszki_ai_private;
revoke all on schema fiszki_ai_private from public, anon, authenticated;
create table if not exists fiszki_ai_private.quota (
 user_id uuid primary key, day_utc date not null, day_count integer not null,
 minute_at timestamptz not null, minute_count integer not null
);
revoke all on fiszki_ai_private.quota from public, anon, authenticated;
alter table fiszki_ai_private.quota enable row level security;
create or replace function public.fiszki_ai_reserve(p_count integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); now_at timestamptz := clock_timestamp();
 d date := (now_at at time zone 'UTC')::date;
 m timestamptz := date_trunc('minute',now_at);
 ok boolean;
begin
 if u is null or p_count is null or p_count not in (1,2) then return false; end if;
 insert into fiszki_ai_private.quota as q (user_id,day_utc,day_count,minute_at,minute_count)
 values (u,d,p_count,m,p_count)
 on conflict (user_id) do update set
 day_count=case when q.day_utc=d then q.day_count+p_count else p_count end,
 day_utc=d,
 minute_count=case when q.minute_at=m then q.minute_count+p_count else p_count end,
 minute_at=m
 where (case when q.day_utc=d then q.day_count else 0 end)+p_count<=60
 and (case when q.minute_at=m then q.minute_count else 0 end)+p_count<=10
 returning true into ok;
 return coalesce(ok,false);
end; $$;
revoke all on function public.fiszki_ai_reserve(integer) from public, anon;
grant execute on function public.fiszki_ai_reserve(integer) to authenticated;
notify pgrst,'reload schema';
