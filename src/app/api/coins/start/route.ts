import { NextResponse } from 'next/server';
import { z } from 'zod';
import { rpcError } from '@/server/coins';
import { jsonError } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';
import type { StartInterviewResponse } from '@/types';

const DbStartSchema = z.object({
  error: z.literal('no_coins').optional(),
  charged: z.boolean().optional(),
  reused: z.boolean().optional(),
  balance: z.number(),
  is_admin: z.boolean(),
});

/**
 * POST /api/coins/start : 면접 시작 버튼. 면접권을 받는다.
 * 코인 1개를 쓰고(관리자는 쓰지 않음), 질문을 만들기 전에 나갔던 면접권이 24시간 안에 있으면 그것을 다시 쓴다.
 * 코인이 없으면 402 no_coins → 화면은 코인 구매 화면으로 보낸다.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  const { data, error } = await supabase.rpc('start_interview');
  if (error) return applyTo(rpcError(error));
  const r = DbStartSchema.safeParse(data);
  if (!r.success) return applyTo(jsonError('internal', '면접을 시작하지 못했어요. 다시 시도해 주세요.'));
  if (r.data.error === 'no_coins') {
    return applyTo(jsonError('no_coins', '코인이 없어요. 코인을 구매하면 면접을 시작할 수 있어요.'));
  }
  const body: StartInterviewResponse = {
    charged: r.data.charged ?? false,
    reused: r.data.reused ?? false,
    balance: r.data.balance,
    isAdmin: r.data.is_admin,
  };
  return noStore(applyTo(NextResponse.json(body)));
}
