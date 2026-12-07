/**
 * 화면이 서버와 이야기하는 창구.
 *
 * 화면 컴포넌트는 이 파일의 함수만 호출한다.
 * - generateQuestions: 서버 `POST /api/questions`를 부른다.
 * - getFollowUp: 아직 화면 안의 임시 목업이다. 꼬리질문 API(#8)가 생기면 서버 호출로 바꾼다.
 *
 * ⚠️ API 키는 절대 화면 코드에 두지 않는다. 키는 서버(`src/server`, `/api/*`)에서만 읽는다.
 */

import { ApiErrorSchema, QuestionsResponseSchema } from '@/schemas';
import type { GeneratedQuestion, QuestionsRequest } from '@/types';

/** 서버가 돌려준 에러 문구를 담는다. 화면은 message를 그대로 보여 주면 된다 */
export class ApiRequestError extends Error {}

const NETWORK_ERROR_MESSAGE = '서버와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 서버 API를 부르고, 실패하면 사용자에게 보여 줄 문구로 ApiRequestError를 던진다 */
async function postJson(url: string, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE);
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    throw new ApiRequestError(parsed.success ? parsed.data.error.message : NETWORK_ERROR_MESSAGE);
  }
  return data;
}

/**
 * 직무와 자소서로 면접 질문 5개를 받는다 (POST /api/questions)
 * @returns questions: 질문 5개, notice: 화면에 보여 줄 안내(없으면 null)
 */
export async function generateQuestions(
  role: string,
  resumeText: string,
): Promise<{ questions: GeneratedQuestion[]; notice: string | null }> {
  const request: QuestionsRequest = { role, resume: { kind: 'text', text: resumeText } };
  const parsed = QuestionsResponseSchema.safeParse(await postJson('/api/questions', request));
  if (!parsed.success) throw new ApiRequestError(NETWORK_ERROR_MESSAGE);
  return { questions: parsed.data.questions, notice: parsed.data.meta.notice };
}

const TEMP_FOLLOW_UPS = [
  '방금 말씀하신 부분에서, 본인이 직접 맡았던 역할을 더 구체적으로 설명해 주시겠어요?',
  '그때 다른 선택지는 없었나요? 왜 그 방법을 선택하셨는지 궁금합니다.',
  '그 결과를 수치로 표현한다면 어느 정도였나요?',
  '같은 상황이 다시 온다면 무엇을 다르게 하시겠어요?',
];

/**
 * 본 답변을 듣고 꼬리질문 1개를 받는다.
 * TODO(#8): POST /api/follow-up 호출로 바꾼다 (서버 mock은 `server/mock.ts`의 mockFollowUp)
 *
 * @returns followUp: 꼬리질문, latencyMs: 받아 오는 데 걸린 시간
 */
export async function getFollowUp(
  question: GeneratedQuestion,
): Promise<{ followUp: string; latencyMs: number }> {
  const started = performance.now();
  await new Promise((resolve) => setTimeout(resolve, 700));
  const index = Number(question.id.replace(/\D/g, '')) || 0;
  return {
    followUp: TEMP_FOLLOW_UPS[index % TEMP_FOLLOW_UPS.length],
    latencyMs: Math.round(performance.now() - started),
  };
}
