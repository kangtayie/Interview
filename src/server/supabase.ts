import 'server-only';
import { createServerClient } from '@supabase/ssr';
import type { NextResponse } from 'next/server';

/**
 * 로그인(Google)과 사용자별 면접 기록 저장에 쓰는 Supabase (#39).
 *
 * 브라우저는 Supabase에 직접 붙지 않는다. 로그인·기록 읽기/쓰기는 모두 서버 라우트를 거치고,
 * 로그인 상태는 Supabase가 만든 쿠키로 서버가 확인한다. 그래서 URL·키를 NEXT_PUBLIC_으로 두지 않는다.
 * 키가 없으면 로그인 없이(기록은 브라우저에만) 동작한다.
 */

export type SupabaseConfig = { url: string; key: string };

export function supabaseConfig(): SupabaseConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key ? { url, key } : null;
}

type PendingCookie = { name: string; value: string; options: Parameters<NextResponse['cookies']['set']>[2] };

/**
 * 요청 하나에 쓸 Supabase 클라이언트.
 * 로그인·토큰 갱신으로 바뀐 쿠키는 모아 두었다가 applyTo(response)로 응답에 붙인다.
 * 요청마다 새로 만든다 (클라이언트를 요청끼리 나눠 쓰면 다른 사람 세션이 섞일 수 있다).
 */
export function supabaseForRequest(request: Request, config: SupabaseConfig) {
  const pending: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return parseCookies(request.headers.get('cookie') ?? '');
      },
      setAll(cookies, headers) {
        pending.push(...cookies);
        Object.assign(pendingHeaders, headers);
      },
    },
  });

  function applyTo<T extends NextResponse>(response: T): T {
    for (const { name, value, options } of pending) response.cookies.set(name, value, options);
    for (const [key, value] of Object.entries(pendingHeaders)) response.headers.set(key, value);
    return response;
  }

  return { supabase, applyTo };
}

function parseCookies(header: string): { name: string; value: string }[] {
  return header
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const eq = part.indexOf('=');
      const name = eq === -1 ? part : part.slice(0, eq);
      const raw = eq === -1 ? '' : part.slice(eq + 1);
      let value = raw;
      try {
        value = decodeURIComponent(raw);
      } catch {
        // 잘못 인코딩된 쿠키는 그대로 둔다
      }
      return { name, value };
    });
}

/** 로그인 뒤 돌아갈 경로. 우리 사이트 안의 경로만 받는다 (다른 사이트로 보내는 열린 리디렉션 막기) */
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  return next;
}
