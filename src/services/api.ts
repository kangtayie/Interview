/**
 * 화면이 서버와 이야기하는 창구.
 *
 * 화면 컴포넌트는 이 파일의 함수만 호출한다.
 * - generateQuestions: 서버 `POST /api/questions`를 부른다.
 * - getFollowUp: 서버 `POST /api/follow-up`을 부른다.
 * - getRealtimeToken: 면접관 음성(OpenAI Realtime)에 연결할 임시 키를 받는다.
 * - isTtsAvailable / fetchTtsAudio: 면접관 음성(Azure 무료 음성)을 쓸 수 있는지 묻고, 문장을 mp3로 받는다.
 *
 * ⚠️ API 키는 절대 화면 코드에 두지 않는다. 키는 서버(`src/server`, `/api/*`)에서만 읽는다.
 */

import {
  ApiErrorSchema,
  FollowUpResponseSchema,
  QuestionsResponseSchema,
  RealtimeTokenResponseSchema,
} from '@/schemas';
import type {
  ApiError,
  FollowUpRequest,
  GeneratedQuestion,
  QuestionsRequest,
  RealtimeTokenResponse,
  ResumeInput,
} from '@/types';

/** 서버가 돌려준 에러 문구를 담는다. 화면은 message를 그대로 보여 주면 된다. code로 할 일을 고른다 (예: no_coins → 구매 화면) */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly code: ApiError['error']['code'] | 'network' = 'network',
  ) {
    super(message);
  }
}

const NETWORK_ERROR_MESSAGE = '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 서버 API를 부르고, 실패하면 사용자에게 보여 줄 문구로 ApiRequestError를 던진다 */
export async function postJson(url: string, body: unknown, method = 'POST'): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    if (parsed.success) throw new ApiRequestError(parsed.data.error.message, parsed.data.error.code);
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE);
  }
  return data;
}

/**
 * 직무와 자소서(글 또는 PDF)로 면접 질문 3개를 받는다 (POST /api/questions)
 * PDF는 이 요청 본문에만 담기고 서버·OpenAI에 저장되지 않는다 (#22)
 * @returns questions: 질문 3개, notice: 화면에 보여 줄 안내(없으면 null)
 */
export async function generateQuestions(
  role: string,
  resume: ResumeInput,
): Promise<{ questions: GeneratedQuestion[]; notice: string | null }> {
  const request: QuestionsRequest = { role, resume };
  const parsed = QuestionsResponseSchema.safeParse(await postJson('/api/questions', request));
  if (!parsed.success) throw new ApiRequestError(NETWORK_ERROR_MESSAGE);
  return { questions: parsed.data.questions, notice: parsed.data.meta.notice };
}

/** 꼬리질문을 못 받았을 때 면접이 멈추지 않게 쓰는 문장 */
const OFFLINE_FOLLOW_UP = '방금 말씀하신 것 중에 본인이 직접 한 일은 정확히 뭐였죠? 팀이 한 일 말고 본인 기여만 말씀해 보세요.';

/**
 * 본 답변을 듣고 꼬리질문 1개를 받는다 (POST /api/follow-up).
 * 면접 도중이므로 서버에 닿지 못해도 오류를 던지지 않고 기본 문장으로 이어 간다.
 *
 * @returns followUp: 꼬리질문, latencyMs: 받아 오는 데 걸린 시간 (#25), notice: 화면 안내
 */
export async function getFollowUp(
  role: string,
  question: GeneratedQuestion,
  answerTranscript: string,
): Promise<{ followUp: string; latencyMs: number; notice: string | null }> {
  const started = performance.now();
  const request: FollowUpRequest = { role, question, answerTranscript };
  const latency = () => Math.round(performance.now() - started);
  try {
    const parsed = FollowUpResponseSchema.safeParse(await postJson('/api/follow-up', request));
    if (parsed.success) {
      return { followUp: parsed.data.followUp, latencyMs: latency(), notice: parsed.data.meta.notice };
    }
  } catch {
    // 아래 기본 문장으로
  }
  return {
    followUp: OFFLINE_FOLLOW_UP,
    latencyMs: latency(),
    notice: '서버와 연결하지 못해 이번 꼬리질문은 기본 문장으로 대신했어요.',
  };
}

/** 면접관 음성용 임시 키. 받지 못하면 null (브라우저 음성으로 읽는다) */
export async function getRealtimeToken(): Promise<RealtimeTokenResponse['token']> {
  try {
    const parsed = RealtimeTokenResponseSchema.safeParse(await postJson('/api/realtime-token', {}));
    return parsed.success ? parsed.data.token : null;
  } catch {
    return null;
  }
}

/** 서버에 Azure 음성 키가 있는지. 묻지 못하면 false */
export async function isTtsAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/tts', { cache: 'no-store' });
    const data = (await res.json()) as { available?: unknown };
    return data.available === true;
  } catch {
    return false;
  }
}

/** Azure 음성이 이 면접 동안 더는 못 쓰는 상태 (이달 무료 한도를 다 썼거나 키가 틀림) */
export class TtsUnavailableError extends Error {}

/** 문장을 읽은 mp3. 실패하면 예외 (한도·키 문제면 TtsUnavailableError) */
export async function fetchTtsAudio(text: string, tone: 'calm' | 'firm', signal: AbortSignal): Promise<Blob> {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, tone }),
    signal,
  });
  if (res.ok) return res.blob();
  const data: unknown = await res.json().catch(() => null);
  const parsed = ApiErrorSchema.safeParse(data);
  const reason = parsed.success ? parsed.data.error.message : '';
  if (reason === 'quota' || reason === 'auth') throw new TtsUnavailableError(reason);
  throw new Error(`음성 만들기 실패 ${res.status}`);
}
