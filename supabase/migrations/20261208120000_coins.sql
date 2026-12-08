-- 코인: 면접 1회 = 1코인, 계좌이체로 구매하고 관리자가 확인해 충전한다.
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run 한다. 20261208000000_interview_sessions.sql 다음에 실행한다.
--
-- 원칙
-- - 사용자는 표를 직접 고칠 수 없다. 코인이 바뀌는 일은 모두 아래 함수(security definer)로만 한다.
-- - 함수는 auth.uid()로 부른 사람을 확인한다. 관리자 함수는 app_admins에 있는 이메일만 부를 수 있다.
-- - 사용자는 본인 지갑·내역·구매 요청·면접권만 읽을 수 있다 (RLS).
-- - 코인이 바뀔 때마다 coin_ledger에 한 줄씩 남긴다 (누가, 왜, 몇 개, 바뀐 뒤 잔액).

-- ─── 관리자 ─────────────────────────────────────────────
-- 이 표에 있는 Google 계정은 코인 없이 면접을 하고, 구매 요청을 승인할 수 있다.
create table if not exists public.app_admins (
  email text primary key check (email = lower(email))
);
alter table public.app_admins enable row level security; -- 정책 없음: API로는 읽을 수 없다

insert into public.app_admins (email) values
  ('songchaewoo0@gmail.com'),
  ('taei0518@gmail.com')
on conflict do nothing;

-- ─── 지갑 ───────────────────────────────────────────────
create table if not exists public.coin_wallets (
  user_id    uuid        primary key references auth.users (id) on delete cascade,
  balance    integer     not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
alter table public.coin_wallets enable row level security;
drop policy if exists "본인 지갑 읽기" on public.coin_wallets;
create policy "본인 지갑 읽기" on public.coin_wallets
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── 구매 요청 (계좌이체) ────────────────────────────────
create table if not exists public.coin_purchase_requests (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references auth.users (id) on delete cascade,
  user_email     text        not null,
  coins          integer     not null check (coins between 1 and 10),
  unit_price     integer     not null check (unit_price > 0),
  amount         integer     not null check (amount > 0),
  depositor_name text        not null check (char_length(depositor_name) between 1 and 30),
  status         text        not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'canceled')),
  admin_memo     text        check (char_length(admin_memo) <= 200),
  created_at     timestamptz not null default now(),
  decided_at     timestamptz,
  decided_by     uuid        references auth.users (id) on delete set null
);
create index if not exists coin_purchase_requests_status_idx
  on public.coin_purchase_requests (status, created_at);
create index if not exists coin_purchase_requests_user_idx
  on public.coin_purchase_requests (user_id, created_at desc);
alter table public.coin_purchase_requests enable row level security;
drop policy if exists "본인 구매 요청 읽기" on public.coin_purchase_requests;
create policy "본인 구매 요청 읽기" on public.coin_purchase_requests
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── 면접권 ─────────────────────────────────────────────
-- 시작 버튼을 누르면 1장 생긴다(코인 1개 차감, 관리자는 차감 없음).
-- 질문을 만들 때마다 generations가 1씩 늘고, 3번까지·24시간 안에만 쓸 수 있다.
-- 질문을 만들기 전(generations = 0)이면 다시 시작해도 새로 차감하지 않고 이 면접권을 다시 쓴다.
create table if not exists public.interview_tickets (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  charged     boolean     not null,
  generations integer     not null default 0 check (generations >= 0),
  -- 한 트랜잭션에서 여러 장이 생겨도 순서가 갈리게 now() 대신 clock_timestamp()
  created_at  timestamptz not null default clock_timestamp()
);
create index if not exists interview_tickets_user_idx
  on public.interview_tickets (user_id, created_at desc);
alter table public.interview_tickets enable row level security;
drop policy if exists "본인 면접권 읽기" on public.interview_tickets;
create policy "본인 면접권 읽기" on public.interview_tickets
  for select to authenticated using ((select auth.uid()) = user_id);

-- ─── 코인 내역 ──────────────────────────────────────────
create table if not exists public.coin_ledger (
  id                  bigint      generated always as identity primary key,
  user_id             uuid        not null references auth.users (id) on delete cascade,
  delta               integer     not null check (delta <> 0),
  balance_after       integer     not null check (balance_after >= 0),
  reason              text        not null check (reason in ('purchase', 'interview', 'admin_adjust')),
  purchase_request_id uuid        references public.coin_purchase_requests (id) on delete set null,
  ticket_id           uuid        references public.interview_tickets (id) on delete set null,
  memo                text        check (char_length(memo) <= 200),
  created_by          uuid        references auth.users (id) on delete set null,
  created_at          timestamptz not null default now()
);
create index if not exists coin_ledger_user_idx on public.coin_ledger (user_id, created_at desc);
alter table public.coin_ledger enable row level security;
drop policy if exists "본인 코인 내역 읽기" on public.coin_ledger;
create policy "본인 코인 내역 읽기" on public.coin_ledger
  for select to authenticated using ((select auth.uid()) = user_id);

-- 표는 함수로만 고친다
revoke insert, update, delete on public.app_admins, public.coin_wallets, public.coin_purchase_requests,
  public.interview_tickets, public.coin_ledger from anon, authenticated;

-- ─── 가격 ───────────────────────────────────────────────
-- 정가 5,000원, 지금은 90% 할인해 1코인 500원. 화면(src/lib/coins.ts)과 같은 값으로 둔다.
create or replace function public.coin_unit_price() returns integer
language sql immutable set search_path = '' as $$ select 500 $$;

-- ─── 관리자 확인 ─────────────────────────────────────────
create or replace function public.is_coin_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    join public.app_admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- 지갑 행을 만들고(없으면) 잠근 뒤 잔액을 돌려준다. 같은 사용자의 코인 변경을 한 줄로 세운다
create or replace function public.lock_coin_wallet(p_user uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_balance integer;
begin
  insert into public.coin_wallets (user_id) values (p_user) on conflict do nothing;
  select balance into v_balance from public.coin_wallets where user_id = p_user for update;
  return v_balance;
end;
$$;

-- ─── 사용자 함수 ─────────────────────────────────────────

-- 내 코인 상태
create or replace function public.get_coin_status() returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  return json_build_object(
    'balance', coalesce((select balance from public.coin_wallets where user_id = v_uid), 0),
    'is_admin', public.is_coin_admin(),
    'unit_price', public.coin_unit_price(),
    'pending_requests', (select count(*) from public.coin_purchase_requests where user_id = v_uid and status = 'pending'),
    'admin_pending', case when public.is_coin_admin()
      then (select count(*) from public.coin_purchase_requests where status = 'pending') else 0 end
  );
end;
$$;

-- 면접 시작: 면접권을 돌려준다. 코인이 없으면 {"error":"no_coins"}
create or replace function public.start_interview() returns json
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean;
  v_balance integer;
  v_ticket uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  v_admin := public.is_coin_admin();
  v_balance := public.lock_coin_wallet(v_uid);

  -- 질문을 만들기 전에 나갔던 면접권이 있으면 다시 쓴다 (중복 차감 방지)
  select id into v_ticket from public.interview_tickets
  where user_id = v_uid and generations = 0 and created_at > now() - interval '24 hours'
  order by created_at desc limit 1;
  if v_ticket is not null then
    return json_build_object('ticket_id', v_ticket, 'charged', false, 'reused', true,
      'balance', v_balance, 'is_admin', v_admin);
  end if;

  if v_admin then
    insert into public.interview_tickets (user_id, charged) values (v_uid, false) returning id into v_ticket;
    return json_build_object('ticket_id', v_ticket, 'charged', false, 'reused', false,
      'balance', v_balance, 'is_admin', true);
  end if;

  if v_balance < 1 then
    return json_build_object('error', 'no_coins', 'balance', v_balance, 'is_admin', false);
  end if;

  update public.coin_wallets set balance = balance - 1, updated_at = now()
  where user_id = v_uid returning balance into v_balance;
  insert into public.interview_tickets (user_id, charged) values (v_uid, true) returning id into v_ticket;
  insert into public.coin_ledger (user_id, delta, balance_after, reason, ticket_id, created_by)
  values (v_uid, -1, v_balance, 'interview', v_ticket, v_uid);
  return json_build_object('ticket_id', v_ticket, 'charged', true, 'reused', false,
    'balance', v_balance, 'is_admin', false);
end;
$$;

-- 질문 만들기 직전에 서버가 부른다. 쓸 수 있는 면접권이 있으면 1번 쓰고 true
create or replace function public.use_interview_ticket() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ticket uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select id into v_ticket from public.interview_tickets
  where user_id = v_uid and generations < 3 and created_at > now() - interval '24 hours'
  order by created_at desc limit 1
  for update;
  if v_ticket is null then return false; end if;
  update public.interview_tickets set generations = generations + 1 where id = v_ticket;
  return true;
end;
$$;

-- 계좌이체 구매 요청. 금액은 서버가 정한다
create or replace function public.request_coin_purchase(p_coins integer, p_depositor text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text := btrim(coalesce(p_depositor, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_coins is null or p_coins < 1 or p_coins > 10 then raise exception 'invalid_coins'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 30 then raise exception 'invalid_depositor'; end if;
  if (select count(*) from public.coin_purchase_requests where user_id = v_uid and status = 'pending') >= 3 then
    raise exception 'too_many_pending';
  end if;
  select email into v_email from auth.users where id = v_uid;
  insert into public.coin_purchase_requests (user_id, user_email, coins, unit_price, amount, depositor_name)
  values (v_uid, lower(v_email), p_coins, public.coin_unit_price(), p_coins * public.coin_unit_price(), v_name)
  returning id into v_id;
  return v_id;
end;
$$;

-- 아직 승인 전인 내 구매 요청 취소
create or replace function public.cancel_coin_purchase(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.coin_purchase_requests set status = 'canceled', decided_at = now(), decided_by = auth.uid()
  where id = p_id and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
end;
$$;

-- ─── 관리자 함수 ─────────────────────────────────────────

create or replace function public.admin_list_coin_requests(p_status text default 'pending')
returns table (
  id uuid, user_email text, coins integer, amount integer, depositor_name text, status text,
  admin_memo text, created_at timestamptz, decided_at timestamptz, balance integer
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_coin_admin() then raise exception 'forbidden'; end if;
  return query
    select r.id, r.user_email, r.coins, r.amount, r.depositor_name, r.status, r.admin_memo,
           r.created_at, r.decided_at, coalesce(w.balance, 0)
    from public.coin_purchase_requests r
    left join public.coin_wallets w on w.user_id = r.user_id
    where (p_status = 'pending' and r.status = 'pending')
       or (p_status = 'done' and r.status <> 'pending')
    order by case when p_status = 'pending' then r.created_at end asc,
             r.decided_at desc nulls last
    limit 100;
end;
$$;

-- 입금 확인 → 요청한 코인만큼 충전
create or replace function public.admin_approve_coin_request(p_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_req public.coin_purchase_requests%rowtype;
  v_balance integer;
begin
  if not public.is_coin_admin() then raise exception 'forbidden'; end if;
  select * into v_req from public.coin_purchase_requests where id = p_id for update;
  if v_req.id is null or v_req.status <> 'pending' then raise exception 'not_pending'; end if;
  perform public.lock_coin_wallet(v_req.user_id);
  update public.coin_wallets set balance = balance + v_req.coins, updated_at = now()
  where user_id = v_req.user_id returning balance into v_balance;
  update public.coin_purchase_requests set status = 'approved', decided_at = now(), decided_by = auth.uid()
  where id = p_id;
  insert into public.coin_ledger (user_id, delta, balance_after, reason, purchase_request_id, created_by)
  values (v_req.user_id, v_req.coins, v_balance, 'purchase', p_id, auth.uid());
  return v_balance;
end;
$$;

-- 입금이 확인되지 않음 → 거절
create or replace function public.admin_reject_coin_request(p_id uuid, p_memo text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_coin_admin() then raise exception 'forbidden'; end if;
  update public.coin_purchase_requests
  set status = 'rejected', admin_memo = left(nullif(btrim(p_memo), ''), 200), decided_at = now(), decided_by = auth.uid()
  where id = p_id and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
end;
$$;

-- 이메일로 계정을 찾아 코인을 직접 넣거나 뺀다 (요청 없이 충전, 환불, 보상 등)
create or replace function public.admin_adjust_coins(p_email text, p_delta integer, p_memo text default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_balance integer;
begin
  if not public.is_coin_admin() then raise exception 'forbidden'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100 then raise exception 'invalid_delta'; end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then raise exception 'user_not_found'; end if;
  v_balance := public.lock_coin_wallet(v_user);
  if v_balance + p_delta < 0 then raise exception 'insufficient_balance'; end if;
  update public.coin_wallets set balance = balance + p_delta, updated_at = now()
  where user_id = v_user returning balance into v_balance;
  insert into public.coin_ledger (user_id, delta, balance_after, reason, memo, created_by)
  values (v_user, p_delta, v_balance, 'admin_adjust', left(nullif(btrim(p_memo), ''), 200), auth.uid());
  return v_balance;
end;
$$;

-- ─── 실행 권한: 로그인한 사용자만 (anon·public 막기) ─────────
revoke execute on function
  public.is_coin_admin(), public.lock_coin_wallet(uuid), public.get_coin_status(), public.start_interview(),
  public.use_interview_ticket(), public.request_coin_purchase(integer, text), public.cancel_coin_purchase(uuid),
  public.admin_list_coin_requests(text), public.admin_approve_coin_request(uuid),
  public.admin_reject_coin_request(uuid, text), public.admin_adjust_coins(text, integer, text)
from public, anon;

grant execute on function
  public.is_coin_admin(), public.get_coin_status(), public.start_interview(),
  public.use_interview_ticket(), public.request_coin_purchase(integer, text), public.cancel_coin_purchase(uuid),
  public.admin_list_coin_requests(text), public.admin_approve_coin_request(uuid),
  public.admin_reject_coin_request(uuid, text), public.admin_adjust_coins(text, integer, text)
to authenticated;

-- lock_coin_wallet은 다른 함수 안에서만 쓴다. 사용자가 직접 부르지 못하게 한다
revoke execute on function public.lock_coin_wallet(uuid) from authenticated;

-- 면접 중 AI(꼬리질문·면접관 음성)는 질문을 만든 면접권이 24시간 안에 있을 때만 쓴다
create or replace function public.has_active_ticket() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.interview_tickets
    where user_id = auth.uid() and generations > 0 and created_at > now() - interval '24 hours'
  );
$$;
revoke execute on function public.has_active_ticket() from public, anon;
grant execute on function public.has_active_ticket() to authenticated;
