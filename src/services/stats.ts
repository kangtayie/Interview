/** 관리자 방문·이탈 통계 (#55). 서버 `/api/admin/stats`를 부른다 */
import { ApiRequestError, postJson } from '@/services/api';
import { AdminStatsResponseSchema } from '@/schemas';
import type { AdminStatsRange, AdminStatsResponse } from '@/types';

export async function fetchAdminStats(range: AdminStatsRange): Promise<AdminStatsResponse> {
  const parsed = AdminStatsResponseSchema.safeParse(await postJson(`/api/admin/stats?range=${range}`, undefined, 'GET'));
  if (!parsed.success) throw new ApiRequestError('서버 응답을 읽지 못했어요. 새로고침해 주세요.');
  return parsed.data;
}
