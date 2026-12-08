import { NextResponse } from 'next/server';
import { safeNextPath, supabaseConfig, supabaseForRequest } from '@/server/supabase';

/** GET /auth/callback?code=…&next=… : Google 로그인에서 돌아오면 로그인 쿠키를 만들고 원래 화면으로 보낸다 (#39) */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get('next'));
  const code = url.searchParams.get('code');
  const config = supabaseConfig();
  const fail = () => NextResponse.redirect(new URL(`${next}?login=failed`, url.origin));
  if (!config || !code) return fail();

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error('[auth/callback]', error.message);
    return fail();
  }
  return applyTo(NextResponse.redirect(new URL(next, url.origin)));
}
