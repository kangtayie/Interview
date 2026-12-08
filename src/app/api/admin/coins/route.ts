import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AdminCoinListResponseSchema } from '@/schemas';
import { rpcError } from '@/server/coins';
import { noStore, requireUser } from '@/server/sessionsDb';
import type { AdminCoinListResponse } from '@/types';

const RowSchema = z.object({
  id: z.string(),
  user_email: z.string(),
  coins: z.number(),
  amount: z.number(),
  depositor_name: z.string(),
  status: z.enum(['pending', 'approved', 'rejected', 'canceled']),
  admin_memo: z.string().nullable(),
  created_at: z.string(),
  decided_at: z.string().nullable(),
  balance: z.number(),
});

/** GET /api/admin/coins?status=pending|done : 관리자용 구매 요청 목록 (관리자 확인은 DB 함수가 한다) */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;
  const { supabase, applyTo } = auth;

  const status = new URL(request.url).searchParams.get('status') === 'done' ? 'done' : 'pending';
  const { data, error } = await supabase.rpc('admin_list_coin_requests', { p_status: status });
  if (error) return applyTo(rpcError(error));

  const rows = z.array(RowSchema).parse(data ?? []);
  const body: AdminCoinListResponse = {
    requests: rows.map((r) => ({
      id: r.id,
      userEmail: r.user_email,
      coins: r.coins,
      amount: r.amount,
      depositorName: r.depositor_name,
      status: r.status,
      adminMemo: r.admin_memo,
      createdAt: r.created_at,
      decidedAt: r.decided_at,
      balance: r.balance,
    })),
  };
  return noStore(applyTo(NextResponse.json(AdminCoinListResponseSchema.parse(body))));
}
