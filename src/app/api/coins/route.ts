import { NextResponse } from 'next/server';
import { z } from 'zod';
import { CoinStatusResponseSchema } from '@/schemas';
import { bankAccount, rpcError } from '@/server/coins';
import { jsonError } from '@/server/http';
import { noStore, requireUser } from '@/server/sessionsDb';
import { supabaseConfig } from '@/server/supabase';
import type { CoinStatusResponse } from '@/types';

const DbStatusSchema = z.object({
  balance: z.number(),
  is_admin: z.boolean(),
  unit_price: z.number(),
  pending_requests: z.number(),
  admin_pending: z.number(),
});

/** GET /api/coins : 내 코인, 최근 구매 요청 10개, 입금 계좌 */
export async function GET(request: Request) {
  if (!supabaseConfig()) {
    const body: CoinStatusResponse = {
      enabled: false, balance: 0, isAdmin: false, unitPrice: 0,
      pendingRequests: 0, adminPending: 0, requests: [], bank: null,
    };
    return noStore(NextResponse.json(body));
  }
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, user, applyTo } = auth;

  const [status, requests] = await Promise.all([
    supabase.rpc('get_coin_status'),
    supabase
      .from('coin_purchase_requests')
      .select('id, coins, amount, depositor_name, status, admin_memo, created_at, decided_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);
  if (status.error) return applyTo(rpcError(status.error));
  if (requests.error) return applyTo(rpcError(requests.error));
  const s = DbStatusSchema.safeParse(status.data);
  if (!s.success) return applyTo(jsonError('internal', '코인 정보를 읽지 못했어요.'));

  const body: CoinStatusResponse = {
    enabled: true,
    balance: s.data.balance,
    isAdmin: s.data.is_admin,
    unitPrice: s.data.unit_price,
    pendingRequests: s.data.pending_requests,
    adminPending: s.data.admin_pending,
    requests: (requests.data ?? []).map((r) => ({
      id: r.id,
      coins: r.coins,
      amount: r.amount,
      depositorName: r.depositor_name,
      status: r.status,
      adminMemo: r.admin_memo,
      createdAt: r.created_at,
      decidedAt: r.decided_at,
    })),
    bank: bankAccount(),
  };
  return noStore(applyTo(NextResponse.json(CoinStatusResponseSchema.parse(body))));
}
