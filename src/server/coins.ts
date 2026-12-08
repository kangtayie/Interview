import 'server-only';
import { jsonError } from '@/server/http';
import { requireUser } from '@/server/sessionsDb';
import { supabaseConfig } from '@/server/supabase';

/**
 * 코인과 면접권 (면접 1회 = 1코인).
 *
 * 코인이 바뀌는 일은 모두 DB 함수(supabase/migrations/20261208120000_coins.sql)가 한다.
 * 함수는 로그인한 사람(auth.uid())을 직접 확인하고, 관리자 함수는 app_admins에 있는 계정만 부를 수 있다.
 * 서버는 사용자 권한으로 함수를 부르기만 하므로, 서버에 관리자 키(service_role)를 두지 않는다.
 */

/** DB 함수가 낸 오류를 사용자에게 보여 줄 문장으로 바꾼다 */
const RPC_MESSAGES: Record<string, string> = {
  forbidden: '관리자만 할 수 있어요.',
  not_pending: '이미 처리된 요청이에요. 새로고침해 주세요.',
  invalid_coins: '코인은 한 번에 1~10개까지 살 수 있어요.',
  invalid_depositor: '입금자 이름을 1~30자로 적어 주세요.',
  too_many_pending: '확인을 기다리는 요청이 3개 있어요. 충전된 뒤에 다시 요청해 주세요.',
  invalid_delta: '코인은 한 번에 -100~100개까지 넣고 뺄 수 있어요.',
  user_not_found: '그 이메일로 로그인한 계정이 없어요. 한 번 이상 로그인한 계정만 찾을 수 있어요.',
  insufficient_balance: '가진 코인보다 많이 뺄 수 없어요.',
};

export function rpcError(error: { message: string }) {
  const key = Object.keys(RPC_MESSAGES).find((k) => error.message.includes(k));
  if (key === 'forbidden') return jsonError('forbidden', RPC_MESSAGES.forbidden);
  if (key) return jsonError('invalid_request', RPC_MESSAGES[key]);
  console.error('[coins]', error.message);
  return jsonError('internal', '코인 정보를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
}

const NO_TICKET = "면접권이 없어요. 홈에서 '면접 연습 시작하기'를 눌러 주세요. (면접 1회에 코인 1개)";

/**
 * AI를 부르기 전에 면접권을 확인한다.
 * - consume: 질문 만들기. 면접권을 1번 쓴다 (면접권 1장으로 3번까지·24시간 안에)
 * - 그 밖(꼬리질문·면접관 음성): 질문을 만든 면접권이 24시간 안에 있으면 통과
 *
 * 로그인 기능이 꺼진 서버(로컬 개발)는 코인 없이 통과한다.
 * @returns 막아야 하면 돌려줄 응답, 통과면 null
 */
export async function ticketGate(request: Request, { consume }: { consume: boolean }) {
  if (!supabaseConfig()) return null;
  const auth = await requireUser(request);
  if ('response' in auth) return auth.response;

  const { data, error } = await auth.supabase.rpc(consume ? 'use_interview_ticket' : 'has_active_ticket');
  if (error) return auth.applyTo(rpcError(error));
  if (data !== true) return auth.applyTo(jsonError('no_ticket', NO_TICKET));
  return null;
}

/** 입금 계좌. 서버 환경변수에만 둔다 (README '코인 설정'). 은행과 계좌번호가 있어야 하고 예금주는 없어도 된다 */
export function bankAccount() {
  const bankName = process.env.COIN_BANK_NAME?.trim();
  const accountNumber = process.env.COIN_BANK_ACCOUNT?.trim();
  const holder = process.env.COIN_BANK_HOLDER?.trim() || null;
  return bankName && accountNumber ? { bankName, accountNumber, holder } : null;
}
