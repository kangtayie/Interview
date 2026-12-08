import { NextResponse } from 'next/server';
import { CoinPurchaseBodySchema } from '@/schemas';
import { bankAccount, rpcError } from '@/server/coins';
import { jsonError, readJson } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';

/**
 * POST /api/coins/requests : 계좌이체로 코인 구매 요청.
 * 금액은 DB가 정한다(코인 수 × 1코인 가격). 관리자가 입금을 확인하고 승인하면 충전된다.
 */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  if (!bankAccount()) return applyTo(jsonError('internal', '입금 계좌가 아직 준비되지 않았어요. 문의 메일로 알려 주세요.'));
  const parsed = CoinPurchaseBodySchema.safeParse(await readJson(request));
  if (!parsed.success) return applyTo(jsonError('invalid_request', '코인 수(1~10개)와 입금자 이름(1~30자)을 확인해 주세요.'));

  const { data, error } = await supabase.rpc('request_coin_purchase', {
    p_coins: parsed.data.coins,
    p_depositor: parsed.data.depositorName,
  });
  if (error) return applyTo(rpcError(error));
  return noStore(applyTo(NextResponse.json({ id: data as string })));
}
