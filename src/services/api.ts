/**
 * 화면이 서버와 이야기하는 창구.
 *
 * 화면 컴포넌트는 이 파일의 함수만 호출한다.
 * - generateQuestions: 서버 `POST /api/questions`를 부른다.
 * - getInterviewerResponse / evaluateInterview: 아직 화면 안의 임시 목업이다.
 *   꼬리질문(#8)·피드백(#13) API가 생기면 같은 방식으로 서버 호출로 바꾼다.
 *
 * ⚠️ API 키는 절대 화면 코드에 두지 않는다. 키는 서버(`src/server`, `/api/*`)에서만 읽는다.
 */

import { ApiErrorSchema, QuestionsResponseSchema } from '@/schemas';
import type {
  EvaluationResult,
  FeedbackItem,
  InterviewSetup,
  InterviewerResponse,
  Question,
  QuestionsRequest,
  Turn,
} from '@/types';

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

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

const FOLLOW_UPS = [
  '방금 말씀하신 부분에서, 본인이 직접 맡았던 역할을 더 구체적으로 설명해 주시겠어요?',
  '그때 다른 선택지는 없었나요? 왜 그 방법을 선택하셨는지 궁금합니다.',
  '그 결과를 수치로 표현한다면 어느 정도였나요?',
  '같은 상황이 다시 온다면 무엇을 다르게 하시겠어요?',
];

const REACTIONS = ['네, 잘 들었습니다.', '알겠습니다.', '네, 감사합니다.', '좋습니다.'];

/**
 * 자소서 기반 면접 질문 5개 (POST /api/questions)
 *
 * 지금 화면은 예전 질문 모양(분류·추천 표시)을 쓰므로 여기서 맞춰 바꿔 준다.
 * 화면 구성 변경(#5) 때 이 변환은 없앤다.
 *
 * @returns questions: 질문 5개, notice: 화면에 보여 줄 안내(없으면 null)
 */
export async function generateQuestions(
  setup: InterviewSetup,
): Promise<{ questions: Question[]; notice: string | null }> {
  const request: QuestionsRequest = {
    role: setup.role,
    resume: { kind: 'text', text: setup.resumeText },
  };
  const parsed = QuestionsResponseSchema.safeParse(await postJson('/api/questions', request));
  if (!parsed.success) throw new ApiRequestError(NETWORK_ERROR_MESSAGE);

  const questions: Question[] = parsed.data.questions.map((q) => ({
    id: q.id,
    category: q.source ? '자소서 기반' : '직무',
    text: q.text,
    source: q.source,
    recommended: true,
  }));
  return { questions, notice: parsed.data.meta.notice };
}

/**
 * 답변 직후 면접관 반응 + 꼬리질문 여부
 * TODO(API): POST /api/interview/turn  { setup, question, answer, history }
 *            → LLM 면접관의 리액션 문장, (선택) 꼬리질문
 *            음성 기능 연결 시: 답변은 STT 결과 텍스트, 반환 문장은 TTS로 재생
 *
 */
export async function getInterviewerResponse({
  question,
  answer,
  turnIndex,
}: {
  setup: InterviewSetup;
  question: Question;
  answer: string;
  turnIndex: number;
  history: Turn[];
}): Promise<InterviewerResponse> {
  await delay(900);

  // 목업 규칙: 꼬리질문이 아닌 질문에, 답변이 어느 정도 있으면 두 번에 한 번 꼬리질문
  const shouldFollowUp = !question.isFollowUp && answer.length >= 15 && turnIndex % 2 === 1;

  return {
    reaction: pick(REACTIONS),
    followUp: shouldFollowUp ? pick(FOLLOW_UPS) : null,
  };
}

/**
 * 면접 전체 평가
 * TODO(API): POST /api/interview/evaluate  { setup, turns }
 *            → 질문별 점수/강점/개선점 + 종합 평가
 *
 */
export async function evaluateInterview({
  turns,
}: {
  setup: InterviewSetup;
  turns: Turn[];
}): Promise<EvaluationResult> {
  await delay(1600);

  const items: FeedbackItem[] = turns.map((t) => {
    const len = t.answer.length;
    let score = len === 0 ? 0 : Math.min(92, 45 + Math.round(len / 5));
    if (t.durationSec > 120) score -= 5;
    score = Math.max(0, score);

    const strengths: string[] = [];
    const improvements: string[] = [];
    if (len === 0) {
      improvements.push('답변이 비어 있습니다. 짧더라도 핵심을 먼저 말하는 연습을 해보세요.');
    } else {
      if (len >= 120) strengths.push('구체적인 내용을 충분히 담아 답변했습니다.');
      else improvements.push('답변이 짧은 편입니다. 상황 → 행동 → 결과(STAR) 순서로 살을 붙여보세요.');
      if (/[0-9]/.test(t.answer)) strengths.push('수치를 활용해 성과를 설득력 있게 표현했습니다.');
      else improvements.push('성과를 숫자(기간, 비율, 인원 등)로 표현하면 더 설득력이 생깁니다.');
      if (t.durationSec > 120) improvements.push('답변 시간이 2분을 넘었습니다. 결론부터 말하는 연습이 필요합니다.');
      else if (t.durationSec > 0) strengths.push('적절한 시간 안에 답변을 마쳤습니다.');
    }

    return { id: t.id, score, strengths, improvements };
  });

  const overall = items.length
    ? Math.round(items.reduce((sum, it) => sum + it.score, 0) / items.length)
    : 0;

  const summary =
    overall >= 75
      ? '전반적으로 구체적이고 안정적인 답변이었습니다. 꼬리질문 대비만 조금 더 하면 좋겠습니다.'
      : overall >= 50
        ? '기본적인 답변 구조는 갖췄지만, 경험을 더 구체적으로 풀어내는 연습이 필요합니다.'
        : '답변의 분량과 구체성이 부족합니다. 자소서의 경험을 STAR 구조로 다시 정리해 보세요.';

  return { overall, summary, items };
}
