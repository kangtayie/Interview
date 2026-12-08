import { NextResponse } from 'next/server';
import { AnalyticsEventBodySchema } from '@/schemas';
import { readJson } from '@/server/http';
import { supabaseConfig, supabaseForRequest } from '@/server/supabase';

/**
 * POST /api/events : 이용 기록 1건 (#55). 화면의 src/lib/analytics.ts가 보낸다.
 *
 * - 기록은 서비스 동작과 상관없으므로 성공·실패와 상관없이 항상 204로 답한다.
 * - IP·이름·이메일은 저장하지 않는다. 로그인했으면 계정은 DB 함수(log_event)가 auth.uid()로 채운다.
 * - 관리자 기록은 DB 함수가 버린다. 봇, 다른 사이트에서 보낸 요청, 너무 큰 본문, 형식이 틀린 기록은 여기서 버린다.
 */

const BOT_UA = /bot|crawl|spider|slurp|scrap|preview|headless|lighthouse|facebookexternalhit|curl|wget|python/i;
const MAX_BODY_BYTES = 2048;

const done = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const config = supabaseConfig();
  if (!config) return done();

  const ua = request.headers.get('user-agent') ?? '';
  if (!ua || BOT_UA.test(ua)) return done();
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return done();
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return done();

  const parsed = AnalyticsEventBodySchema.safeParse(await readJson(request));
  if (!parsed.success) return done();
  const e = parsed.data;

  const { supabase, applyTo } = supabaseForRequest(request, config);
  const { error } = await supabase.rpc('log_event', {
    p_visitor_id: e.visitorId,
    p_visit_id: e.visitId,
    p_event: e.event,
    p_path: e.path,
    p_source: e.source,
    p_device: e.device,
    p_is_return: e.isReturn,
    p_props: e.props ?? {},
  });
  if (error) console.error('[events]', error.message);
  return applyTo(done());
}
