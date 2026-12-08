import 'server-only';
import type { User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { jsonError } from '@/server/http';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';

/**
 * 로그인한 사용자를 확인하고, 그 사용자 권한으로 DB를 쓰는 클라이언트를 돌려준다 (#39).
 * DB는 행 단위 권한(RLS)으로 본인 기록만 읽고 쓰게 막는다 (supabase/migrations 참고).
 * 로그인하지 않았거나 Supabase 설정이 없으면 401 응답을 돌려준다.
 */
export async function requireUser(request: Request) {
  const config = supabaseConfig();
  if (!config) return { response: jsonError('unauthorized', '이 서버에는 로그인 기능이 꺼져 있어요.') } as const;

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { response: applyTo(jsonError('unauthorized', '로그인이 필요해요.')) } as const;
  return { supabase, user: data.user as User, applyTo } as const;
}

export const SESSIONS_TABLE = 'interview_sessions';

/** 기록 응답은 사람마다 다르므로 캐시하지 않는다 */
export function noStore<T extends NextResponse>(response: T): T {
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
