-- MED26: owner-only usage analytics with bounded authenticated sessions.
-- A heartbeat-based session avoids counting abandoned browser tabs forever.
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint user_sessions_time_check check (ended_at is null or ended_at >= started_at)
);

create index if not exists user_sessions_user_started_idx
  on public.user_sessions(user_id, started_at desc);
create index if not exists user_sessions_heartbeat_idx
  on public.user_sessions(last_heartbeat_at desc);

alter table public.user_sessions enable row level security;
revoke all on public.user_sessions from anon, authenticated;

create or replace function public.start_user_session()
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  insert into public.user_sessions(user_id) values (auth.uid()) returning id into v_id;
  return v_id;
end $$;

create or replace function public.heartbeat_user_session(p_session uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.user_sessions
  set last_heartbeat_at = now()
  where id = p_session and user_id = auth.uid() and ended_at is null;
end $$;

create or replace function public.end_user_session(p_session uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.user_sessions
  set ended_at = greatest(last_heartbeat_at, now())
  where id = p_session and user_id = auth.uid() and ended_at is null;
end $$;

create or replace function public.owner_usage_analytics()
returns table (
  user_id uuid,
  full_name text,
  email text,
  role text,
  registered_at timestamptz,
  last_seen_at timestamptz,
  week_seconds bigint,
  month_seconds bigint,
  total_seconds bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'owner only' using errcode = '42501'; end if;
  return query
  with bounds as (
    select date_trunc('week', now()) as week_start,
           date_trunc('month', now()) as month_start
  ), sessions as (
    select s.user_id, s.started_at, s.last_heartbeat_at,
      least(coalesce(s.ended_at, s.last_heartbeat_at + interval '90 seconds'), now()) as effective_end
    from public.user_sessions s
    where s.started_at < now()
  ), clipped as (
    select s.user_id,
      greatest(0, extract(epoch from (s.effective_end - greatest(s.started_at, b.week_start))))::bigint as week_seconds,
      greatest(0, extract(epoch from (s.effective_end - greatest(s.started_at, b.month_start))))::bigint as month_seconds,
      greatest(0, extract(epoch from (s.effective_end - s.started_at)))::bigint as total_seconds
    from sessions s cross join bounds b
  ), totals as (
    select c.user_id, sum(c.week_seconds)::bigint week_seconds,
      sum(c.month_seconds)::bigint month_seconds, sum(c.total_seconds)::bigint total_seconds
    from clipped c group by c.user_id
  ), seen as (
    select s.user_id, max(s.last_heartbeat_at) last_seen_at from public.user_sessions s group by s.user_id
  )
  select p.id, p.full_name, p.email, p.role::text, p.created_at, seen.last_seen_at,
    coalesce(t.week_seconds,0), coalesce(t.month_seconds,0), coalesce(t.total_seconds,0)
  from public.profiles p
  left join totals t on t.user_id = p.id
  left join seen on seen.user_id = p.id
  order by coalesce(t.month_seconds,0) desc, p.created_at desc, p.id;
end $$;

grant execute on function public.start_user_session() to authenticated;
grant execute on function public.heartbeat_user_session(uuid) to authenticated;
grant execute on function public.end_user_session(uuid) to authenticated;
grant execute on function public.owner_usage_analytics() to authenticated;
