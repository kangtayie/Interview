import { NextResponse } from 'next/server';
import { AdminAdjustBodySchema } from '@/schemas';
import { rpcError } from '@/server/coins';
import { jsonError, readJson } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';

/** POST /api/admin/coins/adjust : 이메일로 계정을 찾아 코인을 직접 넣거나 뺀다 (요청 없는 충전, 환불, 보상) */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  const parsed = AdminAdjustBodySchema.safeParse(await readJson(request));
  if (!parsed.success) return applyTo(jsonError('invalid_request', '이메일과 코인 수(-100~100, 0 제외)를 확인해 주세요.'));

  const { data, error } = await supabase.rpc('admin_adjust_coins', {
    p_email: parsed.data.email,
    p_delta: parsed.data.delta,
    p_memo: parsed.data.memo ?? null,
  });
  if (error) return applyTo(rpcError(error));
  return noStore(applyTo(NextResponse.json({ balance: data as number })));
}
