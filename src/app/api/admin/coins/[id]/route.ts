import { NextResponse } from 'next/server';
import { AdminDecisionBodySchema } from '@/schemas';
import { rpcError } from '@/server/coins';
import { jsonError, readJson } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';

/**
 * POST /api/admin/coins/{id} : 구매 요청 승인(입금 확인 → 충전) 또는 거절.
 * 관리자인지는 DB 함수가 확인한다. 같은 요청을 두 번 승인할 수 없다.
 */
export async function POST(request: Request, ctx: RouteContext<'/api/admin/coins/[id]'>) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;
  const { id } = await ctx.params;

  const parsed = AdminDecisionBodySchema.safeParse(await readJson(request));
  if (!parsed.success) return applyTo(jsonError('invalid_request', '요청 형식이 올바르지 않아요.'));

  const { error } =
    parsed.data.action === 'approve'
      ? await supabase.rpc('admin_approve_coin_request', { p_id: id })
      : await supabase.rpc('admin_reject_coin_request', { p_id: id, p_memo: parsed.data.memo ?? null });
  if (error) return applyTo(rpcError(error));
  return noStore(applyTo(NextResponse.json({ ok: true })));
}
