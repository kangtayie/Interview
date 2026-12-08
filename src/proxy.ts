import { NextResponse, type NextRequest } from 'next/server';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';

/**
 * 화면·API 요청마다 Supabase 로그인 토큰이 만료됐으면 갱신해 쿠키를 새로 쓴다 (#39).
 * 여기서는 막거나 돌려보내지 않는다. 로그인하지 않아도 면접은 할 수 있고,
 * 기록 API(/api/sessions)가 직접 로그인 여부를 확인한다.
 */
export async function proxy(request: NextRequest) {
  const config = supabaseConfig();
  if (!config) return NextResponse.next();
  // 로그인 쿠키가 없으면 갱신할 것도 없다
  if (!request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) return NextResponse.next();

  const { supabase, applyTo } = supabaseForRequest(request, config);
  await supabase.auth.getClaims();
  return applyTo(NextResponse.next());
}

export const config = {
  // 정적 파일·이미지·로그인 처리 경로는 건너뛴다
  matcher: ['/((?!_next/static|_next/image|favicon.ico|auth/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
