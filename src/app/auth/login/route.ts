import { NextResponse } from 'next/server';
import { safeNextPath, supabaseConfig, supabaseForRequest } from '@/server/supabase';

/**
 * GET /auth/login?next=/history : Google 로그인 화면으로 보낸다 (#39).
 * 로그인을 마치면 Google → Supabase → /auth/callback 순서로 돌아온다.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get('next'));
  const config = supabaseConfig();
  if (!config) return NextResponse.redirect(new URL(`${next}?login=disabled`, url.origin));

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const callback = new URL('/auth/callback', url.origin);
  callback.searchParams.set('next', next);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error('[auth/login]', error?.message ?? 'no url');
    return NextResponse.redirect(new URL(`${next}?login=failed`, url.origin));
  }
  // PKCE 확인용 쿠키를 붙여 Google로 보낸다
  return applyTo(NextResponse.redirect(data.url));
}
