import { NextResponse } from 'next/server';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';

/** POST /auth/logout : 로그인 쿠키를 지운다 (#39). 화면은 응답을 받은 뒤 새로 불러온다 */
export async function POST(request: Request) {
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ ok: true });
  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { error } = await supabase.auth.signOut();
  if (error) console.error('[auth/logout]', error.message);
  return applyTo(NextResponse.json({ ok: !error }, { headers: { 'Cache-Control': 'no-store' } }));
}
