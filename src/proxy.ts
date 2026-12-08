import { NextResponse, type NextRequest } from 'next/server';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';

/**
 * 화면·API 요청마다 Supabase 로그인 토큰이 만료됐으면 갱신해 쿠키를 새로 쓴다 (#39).
 *
 * 로그인 기능이 켜져 있으면(SUPABASE_URL·KEY가 있으면) 면접 화면은 로그인해야 연다.
 * 로그인하지 않았으면 시작 화면(/)으로 보내고, 로그인을 마치면 원래 화면으로 돌아오게 next를 붙인다.
 * 키가 없으면 지금처럼 로그인 없이 쓴다 (기록은 브라우저에만).
 * 기록 API(/api/sessions)는 여기와 별도로 직접 로그인 여부를 확인한다.
 */

/** 로그인해야 여는 화면. 시작 화면(/)과 개인정보처리방침·이용약관은 누구나 연다 */
const PROTECTED_PATHS = ['/setup', '/check', '/interview', '/review', '/history', '/coins', '/admin'];

const isProtected = (path: string) =>
  PROTECTED_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

export async function proxy(request: NextRequest) {
  const config = supabaseConfig();
  if (!config) return NextResponse.next();

  const path = request.nextUrl.pathname;
  // 로그인 쿠키가 없으면 갱신할 것도 없다
  if (!request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) {
    return isProtected(path) ? toStart(request) : NextResponse.next();
  }

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { data } = await supabase.auth.getClaims();
  // 쿠키가 있어도 토큰이 만료돼 갱신하지 못했으면 로그인하지 않은 것으로 본다
  if (!data?.claims && isProtected(path)) return applyTo(toStart(request));
  return applyTo(NextResponse.next());
}

/** 시작 화면(로그인)으로 보낸다. 로그인 뒤 돌아올 경로를 next로 넘긴다 */
function toStart(request: NextRequest) {
  const url = new URL('/', request.url);
  url.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // 정적 파일·이미지·로그인 처리 경로는 건너뛴다
  matcher: ['/((?!_next/static|_next/image|favicon.ico|auth/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
