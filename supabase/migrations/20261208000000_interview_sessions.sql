-- 사용자별 면접 기록 (#39)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run 한다. 여러 번 실행해도 된다.
--
-- data에는 InterviewSession(src/schemas.ts) JSON을 그대로 넣는다. 답변 영상은 넣지 않는다 (브라우저에만 저장).
-- 행 단위 권한(RLS)으로 로그인한 본인 기록만 읽고·쓰고·지울 수 있다.

create table if not exists public.interview_sessions (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (char_length(id) between 1 and 100),
  role       text        not null,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  data       jsonb       not null check (pg_column_size(data) < 512 * 1024),
  primary key (user_id, id)
);

create index if not exists interview_sessions_user_created_idx
  on public.interview_sessions (user_id, created_at desc);

alter table public.interview_sessions enable row level security;

drop policy if exists "본인 기록 읽기" on public.interview_sessions;
create policy "본인 기록 읽기" on public.interview_sessions
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "본인 기록 추가" on public.interview_sessions;
create policy "본인 기록 추가" on public.interview_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "본인 기록 고치기" on public.interview_sessions;
create policy "본인 기록 고치기" on public.interview_sessions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "본인 기록 지우기" on public.interview_sessions;
create policy "본인 기록 지우기" on public.interview_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 고칠 때마다 updated_at 갱신
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists interview_sessions_touch on public.interview_sessions;
create trigger interview_sessions_touch before update on public.interview_sessions
  for each row execute function public.touch_updated_at();
