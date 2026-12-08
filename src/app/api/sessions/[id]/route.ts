import { NextResponse } from 'next/server';
import { jsonError } from '@/server/http';
import { SESSIONS_TABLE, noStore, requireUser } from '@/server/sessionsDb';

/** DELETE /api/sessions/{id} : 내 면접 기록 하나를 지운다 (#39). 다른 사람의 기록은 RLS가 막아 지워지지 않는다 */
export async function DELETE(request: Request, ctx: RouteContext<'/api/sessions/[id]'>) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, user, applyTo } = auth;
  const { id } = await ctx.params;

  const { error } = await supabase.from(SESSIONS_TABLE).delete().eq('user_id', user.id).eq('id', id);
  if (error) {
    console.error('[sessions:delete]', error.message);
    return applyTo(jsonError('upstream_error', '면접 기록을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요.'));
  }
  return noStore(applyTo(NextResponse.json({ ok: true })));
}
