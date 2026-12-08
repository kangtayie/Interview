import { NextResponse } from 'next/server';
import { rpcError } from '@/server/coins';
import { noStore, requireUser } from '@/server/sessionsDb';

/** DELETE /api/coins/requests/{id} : 아직 확인 전인 내 구매 요청을 취소한다 */
export async function DELETE(request: Request, ctx: RouteContext<'/api/coins/requests/[id]'>) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;
  const { id } = await ctx.params;

  const { error } = await supabase.rpc('cancel_coin_purchase', { p_id: id });
  if (error) return applyTo(rpcError(error));
  return noStore(applyTo(NextResponse.json({ ok: true })));
}
