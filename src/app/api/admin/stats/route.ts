import { NextResponse } from 'next/server';
import { ANALYTICS_RANGES, AdminStatsResponseSchema } from '@/schemas';
import { jsonError } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';
import type { AdminStatsRange } from '@/types';

const FAILED = '통계를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

/** GET /api/admin/stats?range=today|7d|all : 관리자 방문·이탈 통계 (#55). 관리자 확인과 계산은 DB 함수가 한다 */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  const asked = new URL(request.url).searchParams.get('range');
  const range: AdminStatsRange = ANALYTICS_RANGES.find((r) => r === asked) ?? '7d';

  const { data, error } = await supabase.rpc('admin_analytics', { p_range: range });
  if (error) {
    if (error.message.includes('forbidden')) return applyTo(jsonError('forbidden', '관리자만 볼 수 있어요.'));
    console.error('[admin/stats]', error.message);
    return applyTo(jsonError('internal', FAILED));
  }

  const parsed = AdminStatsResponseSchema.safeParse(data);
  if (!parsed.success) {
    console.error('[admin/stats] 응답 모양이 다름', parsed.error.issues[0]);
    return applyTo(jsonError('internal', FAILED));
  }
  return noStore(applyTo(NextResponse.json(parsed.data)));
}
