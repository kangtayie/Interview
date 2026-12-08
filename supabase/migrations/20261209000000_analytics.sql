-- 이용 기록과 관리자 방문·이탈 통계 (#55)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run 한다. 20261208120000_coins.sql 다음에 실행한다
-- (app_admins 표와 is_coin_admin() 함수를 쓴다). 여러 번 실행해도 된다.
--
-- 원칙
-- - 기록은 우리 서버(POST /api/events)가 log_event()로만 넣는다. 표는 누구도 직접 읽거나 쓰지 못한다.
-- - IP·이름·이메일은 넣지 않는다. 방문자는 브라우저에 저장한 무작위 번호(visitor_id)로만 구분한다.
-- - 관리자 행동은 기록하지 않고, 그 브라우저 번호를 제외 목록에 넣어 로그인 전 기록도 통계에서 뺀다.
-- - 1년 지난 기록은 지운다. 통계는 관리자만 admin_analytics()로 읽는다.

-- ─── 이용 기록 ───────────────────────────────────────────
create table if not exists public.analytics_events (
  id          bigint      generated always as identity primary key,
  created_at  timestamptz not null default now(),
  -- 브라우저에 저장한 무작위 번호 (사람 단위)
  visitor_id  text        not null check (visitor_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  -- 방문 번호. 30분 넘게 쉬었다가 다시 오면 새 방문
  visit_id    text        not null check (visit_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  -- 로그인했으면 계정. log_event가 auth.uid()로 채운다 (화면이 보낸 값은 믿지 않는다)
  user_id     uuid        references auth.users (id) on delete set null,
  event       text        not null,
  path        text        not null default '' check (char_length(path) <= 200),
  -- 처음 들어온 경로: ?from=값, eta(에브리타임), 다른 사이트 주소, direct
  source      text        not null check (char_length(source) between 1 and 60),
  device      text        not null check (device in ('mobile', 'desktop')),
  -- 이 방문 전에 온 적이 있는 브라우저인지
  is_return   boolean     not null,
  props       jsonb       not null default '{}'::jsonb
                check (jsonb_typeof(props) = 'object' and pg_column_size(props) < 1024)
);

-- 이벤트 이름 목록 (src/schemas.ts ANALYTICS_EVENTS와 같은 값). 목록을 바꿔도 다시 Run 하면 맞춰진다
alter table public.analytics_events drop constraint if exists analytics_events_event_check;
alter table public.analytics_events add constraint analytics_events_event_check check (event in (
  'visit_start', 'login_click', 'login_complete', 'setup_start', 'setup_submit', 'questions_ready',
  'check_done', 'interview_start', 'interview_complete', 'review_view', 'coins_view',
  'coin_blocked', 'purchase_request'
));

create index if not exists analytics_events_created_idx on public.analytics_events (created_at);
create index if not exists analytics_events_visitor_idx on public.analytics_events (visitor_id);
create index if not exists analytics_events_event_idx on public.analytics_events (event, created_at);

-- 관리자가 쓴 브라우저. 이 번호의 기록은 통계에서 모두 뺀다
create table if not exists public.analytics_excluded_visitors (
  visitor_id text        primary key,
  created_at timestamptz not null default now()
);

alter table public.analytics_events enable row level security;            -- 정책 없음: API로는 읽을 수 없다
alter table public.analytics_excluded_visitors enable row level security; -- 정책 없음
revoke all on public.analytics_events, public.analytics_excluded_visitors from anon, authenticated;

-- ─── 기록 넣기 ───────────────────────────────────────────
create or replace function public.log_event(
  p_visitor_id text, p_visit_id text, p_event text, p_path text,
  p_source text, p_device text, p_is_return boolean, p_props jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  -- 이벤트 이름은 표의 check 제약이 막는다
  if p_visitor_id is null or p_visitor_id !~ v_uuid or p_visit_id is null or p_visit_id !~ v_uuid
     or p_source is null or p_source !~ '^[a-z0-9._-]{1,60}$'
     or p_device is null or p_device not in ('mobile', 'desktop') or p_is_return is null
     or (p_props is not null and (jsonb_typeof(p_props) <> 'object' or pg_column_size(p_props) >= 1024))
  then
    raise exception 'invalid_event';
  end if;

  if exists (select 1 from public.analytics_excluded_visitors where visitor_id = p_visitor_id) then
    return;
  end if;

  -- 관리자면 기록하지 않고 이 브라우저를 제외 목록에 넣는다 (로그인 전 기록도 통계에서 빠진다)
  if v_uid is not null and public.is_coin_admin() then
    insert into public.analytics_excluded_visitors (visitor_id) values (p_visitor_id) on conflict do nothing;
    return;
  end if;

  insert into public.analytics_events (visitor_id, visit_id, user_id, event, path, source, device, is_return, props)
  values (p_visitor_id, p_visit_id, v_uid, p_event, left(coalesce(p_path, ''), 200), p_source, p_device,
          p_is_return, coalesce(p_props, '{}'::jsonb));

  -- 보관 1년: 100번에 1번꼴로 지난 기록을 지운다
  if random() < 0.01 then
    delete from public.analytics_events where created_at < now() - interval '1 year';
  end if;
end;
$$;

-- ─── 관리자 통계 ─────────────────────────────────────────
-- p_range: today | 7d | all. 하루 경계는 한국 시간. 퍼널은 방문 기준(재방문 포함)이고 순서는 보지 않는다
create or replace function public.admin_analytics(p_range text default '7d') returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_first date;
  v_from  timestamptz;
  v_result json;
begin
  if not public.is_coin_admin() then raise exception 'forbidden'; end if;
  if p_range is null or p_range not in ('today', '7d', 'all') then raise exception 'invalid_range'; end if;

  v_first := case p_range when 'today' then v_today when '7d' then v_today - 6 end;
  if v_first is null then -- 전체: 가장 이른 기록이나 가입일부터
    v_first := coalesce(least(
      (select min((created_at at time zone 'Asia/Seoul')::date) from public.analytics_events),
      (select min((created_at at time zone 'Asia/Seoul')::date) from auth.users)
    ), v_today);
  end if;
  v_from := v_first::timestamp at time zone 'Asia/Seoul'; -- 그날 서울 0시

  with admin_users as (
    select u.id from auth.users u join public.app_admins a on a.email = lower(u.email)
  ),
  ev as (
    select e.* from public.analytics_events e
    where e.created_at >= v_from
      and (e.user_id is null or e.user_id not in (select id from admin_users))
      and not exists (select 1 from public.analytics_excluded_visitors x where x.visitor_id = e.visitor_id)
  ),
  visits as (
    select visit_id,
      min(visitor_id) as visitor_id,
      (min(created_at) at time zone 'Asia/Seoul')::date as day,
      bool_or(is_return) as is_return,
      (array_agg(source order by created_at, id))[1] as source,
      (array_agg(device order by created_at, id))[1] as device,
      (array_agg(user_id order by created_at, id))[1] is null as started_guest,
      bool_or(user_id is not null) as signed_in,
      array_agg(distinct event) as events
    from ev group by visit_id
  ),
  steps(ord, step) as (
    values (1, 'visit'), (2, 'login'), (3, 'setup_start'), (4, 'questions_ready'),
           (5, 'check_done'), (6, 'interview_start'), (7, 'interview_complete'), (8, 'review_view')
  ),
  funnel as (
    select s.ord, s.step,
      count(v.visit_id) as total,
      count(v.visit_id) filter (where not v.is_return) as new_visits,
      count(v.visit_id) filter (where v.is_return) as return_visits
    from steps s
    left join visits v
      on s.step = 'visit' or (s.step = 'login' and v.signed_in) or s.step = any (v.events)
    group by s.ord, s.step
  ),
  blocked as (
    select visit_id, min(visitor_id) as visitor_id, min(created_at) as blocked_at,
      bool_or(props ->> 'where' = 'start') as at_start,
      bool_or(props ->> 'where' = 'setup') as at_setup
    from ev where event = 'coin_blocked' group by visit_id
  ),
  blocked2 as (
    select b.*, exists (
      select 1 from ev p
      where p.event = 'purchase_request'
        and (p.visit_id = b.visit_id
             or (p.visitor_id = b.visitor_id and p.created_at >= b.blocked_at
                 and p.created_at < b.blocked_at + interval '24 hours'))
    ) as purchased
    from blocked b
  ),
  signups as (
    select (u.created_at at time zone 'Asia/Seoul')::date as day, count(*) as n
    from auth.users u
    where u.created_at >= v_from and u.id not in (select id from admin_users)
    group by 1
  ),
  days as (
    select d::date as day from generate_series(v_first::timestamp, v_today::timestamp, interval '1 day') d
  ),
  daily as (
    select d.day,
      count(v.visit_id) as visits,
      count(distinct v.visitor_id) as visitors,
      count(v.visit_id) filter (where not v.is_return) as new_visits,
      count(v.visit_id) filter (where v.is_return) as return_visits,
      coalesce(max(s.n), 0) as signups
    from days d
    left join visits v on v.day = d.day
    left join signups s on s.day = d.day
    group by d.day
  )
  select json_build_object(
    'range', p_range,
    'firstDay', v_first,
    'today', v_today,
    'summary', (
      select json_build_object(
        'visits', count(*),
        'visitors', count(distinct visitor_id),
        'newVisits', count(*) filter (where not is_return),
        'returnVisits', count(*) filter (where is_return),
        'mobileVisits', count(*) filter (where device = 'mobile'),
        'signups', (select coalesce(sum(n), 0) from signups))
      from visits),
    'daily', coalesce((
      select json_agg(json_build_object(
        'day', day, 'visits', visits, 'visitors', visitors, 'newVisits', new_visits,
        'returnVisits', return_visits, 'signups', signups) order by day desc)
      from daily), '[]'::json),
    'funnel', (
      select json_agg(json_build_object(
        'step', step, 'total', total, 'newVisits', new_visits, 'returnVisits', return_visits) order by ord)
      from funnel),
    'login', (
      select json_build_object(
        'guestVisits', count(*) filter (where started_guest),
        'clicked', count(*) filter (where started_guest and 'login_click' = any (events)),
        'completed', count(*) filter (where started_guest and 'login_complete' = any (events)))
      from visits),
    'coins', json_build_object(
      'blockedVisits', (select count(*) from blocked2),
      'blockedAtStart', (select count(*) from blocked2 where at_start),
      'blockedAtSetup', (select count(*) from blocked2 where at_setup),
      'purchasedAfterBlock', (select count(*) from blocked2 where purchased),
      'coinsViewVisits', (select count(*) from visits where 'coins_view' = any (events)),
      'purchaseVisits', (select count(*) from visits where 'purchase_request' = any (events)),
      'setupSubmitVisits', (select count(*) from visits where 'setup_submit' = any (events))),
    'sources', coalesce((
      select json_agg(json_build_object(
        'source', source, 'visits', visits, 'visitors', visitors, 'returningVisitors', returning_visitors)
        order by visits desc)
      from (
        select source, count(*) as visits, count(distinct visitor_id) as visitors,
          count(distinct visitor_id) filter (where is_return) as returning_visitors
        from visits group by source order by count(*) desc limit 20
      ) r), '[]'::json),
    'devices', coalesce((
      select json_agg(json_build_object('device', device, 'visits', n) order by device)
      from (select device, count(*) as n from visits group by device) d), '[]'::json),
    'totals', json_build_object(
      'users', (select count(*) from auth.users where id not in (select id from admin_users)),
      'sessions', (select count(*) from public.interview_sessions where user_id not in (select id from admin_users)),
      'purchaseRequests', (select count(*) from public.coin_purchase_requests),
      'approvedRequests', (select count(*) from public.coin_purchase_requests where status = 'approved'))
  ) into v_result;

  return v_result;
end;
$$;

-- ─── 실행 권한 ───────────────────────────────────────────
-- 기록은 로그인하지 않은 방문자도 넣는다 (우리 서버가 부른다). 통계는 로그인한 사람만 부르고 함수가 관리자를 확인한다
revoke execute on function public.log_event(text, text, text, text, text, text, boolean, jsonb) from public;
grant execute on function public.log_event(text, text, text, text, text, text, boolean, jsonb) to anon, authenticated;
revoke execute on function public.admin_analytics(text) from public, anon;
grant execute on function public.admin_analytics(text) to authenticated;
