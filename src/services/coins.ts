/**
 * 코인 (면접 1회 = 1코인). 서버 `/api/coins`, `/api/admin/coins`를 부른다.
 * 코인이 바뀌는 일은 모두 서버·DB가 확인한다. 화면은 결과만 보여 준다.
 */
import { ApiRequestError, postJson } from '@/services/api';
import {
  AdminCoinListResponseSchema,
  CoinStatusResponseSchema,
  StartInterviewResponseSchema,
} from '@/schemas';
import type { AdminCoinRequest, CoinStatusResponse, StartInterviewResponse } from '@/types';

/** 정가 5,000원, 지금은 80% 할인해 990원 (실제 금액은 DB 함수 coin_unit_price()가 정하고 unitPrice로 알려 준다. 할인율은 화면이 계산) */
export const COIN_LIST_PRICE = 5000;
/** 관리자가 입금을 확인하고 충전하는 데 걸리는 시간 안내 */
export const CHARGE_WINDOW_TEXT = '1~12시간';
/** 이 시간이 지나도록 처리하지 않은 요청은 관리자 화면에서 빨갛게 보인다 */
export const CHARGE_DEADLINE_HOURS = 12;

const BAD_RESPONSE = '서버 응답을 읽지 못했어요. 새로고침해 주세요.';

async function getJson(url: string): Promise<unknown> {
  return postJson(url, undefined, 'GET');
}

export async function fetchCoinStatus(): Promise<CoinStatusResponse> {
  const parsed = CoinStatusResponseSchema.safeParse(await getJson('/api/coins'));
  if (!parsed.success) throw new ApiRequestError(BAD_RESPONSE);
  return parsed.data;
}

/** 면접 시작 버튼: 면접권을 받는다. 코인이 없으면 code 'no_coins'인 ApiRequestError */
export async function startInterview(): Promise<StartInterviewResponse> {
  const parsed = StartInterviewResponseSchema.safeParse(await postJson('/api/coins/start', {}));
  if (!parsed.success) throw new ApiRequestError(BAD_RESPONSE);
  return parsed.data;
}

export async function requestCoinPurchase(coins: number, depositorName: string): Promise<void> {
  await postJson('/api/coins/requests', { coins, depositorName });
}

export async function cancelCoinPurchase(id: string): Promise<void> {
  await postJson(`/api/coins/requests/${encodeURIComponent(id)}`, undefined, 'DELETE');
}

export async function fetchAdminRequests(status: 'pending' | 'done'): Promise<AdminCoinRequest[]> {
  const parsed = AdminCoinListResponseSchema.safeParse(await getJson(`/api/admin/coins?status=${status}`));
  if (!parsed.success) throw new ApiRequestError(BAD_RESPONSE);
  return parsed.data.requests;
}

export async function decideCoinRequest(id: string, action: 'approve' | 'reject', memo?: string): Promise<void> {
  await postJson(`/api/admin/coins/${encodeURIComponent(id)}`, action === 'approve' ? { action } : { action, memo });
}

export async function adjustCoins(email: string, delta: number, memo?: string): Promise<void> {
  await postJson('/api/admin/coins/adjust', { email, delta, memo });
}

export const formatWon = (n: number) => `${n.toLocaleString('ko-KR')}원`;
