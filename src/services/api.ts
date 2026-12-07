/**
 * API 레이어 (현재는 전부 목업)
 *
 * 화면 컴포넌트는 이 파일의 함수만 호출합니다.
 * 나중에 백엔드/LLM을 붙일 때는 각 함수 안쪽만 실제 fetch 호출로 바꾸면 되고,
 * 함수 이름·입력·반환 형태는 그대로 유지하세요.
 *
 * ⚠️ API 키는 절대 프론트엔드에 두지 마세요. 키는 백엔드(또는 서버리스 함수)에 두고,
 *    프론트는 우리 백엔드 엔드포인트만 호출하는 구조로 가야 합니다.
 */

import type {
  EvaluationResult,
  FeedbackItem,
  InterviewSetup,
  InterviewerResponse,
  Question,
  Turn,
} from '@/types';

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const ROLE_QUESTIONS = [
  '{role} 직무에 필요한 핵심 역량이 무엇이라고 생각하고, 본인은 그 역량을 어떻게 갖췄나요?',
  '최근에 {role} 관련해서 새롭게 공부한 것이 있다면 설명해 주세요.',
  '{company}의 서비스 중 하나를 골라, 본인이라면 어떻게 개선하겠습니까?',
  '{role}로서 입사 후 3년 안에 이루고 싶은 목표는 무엇인가요?',
];

const PERSONALITY_QUESTIONS = [
  '간단하게 1분 자기소개 부탁드립니다.',
  '{company}에 지원한 이유는 무엇인가요?',
  '팀원과 의견이 충돌했던 경험과, 그것을 어떻게 해결했는지 말씀해 주세요.',
  '본인의 가장 큰 단점은 무엇이고, 그것을 보완하기 위해 어떤 노력을 하고 있나요?',
  '실패했던 경험과 그로부터 배운 점을 이야기해 주세요.',
];

const FOLLOW_UPS = [
  '방금 말씀하신 부분에서, 본인이 직접 맡았던 역할을 더 구체적으로 설명해 주시겠어요?',
  '그때 다른 선택지는 없었나요? 왜 그 방법을 선택하셨는지 궁금합니다.',
  '그 결과를 수치로 표현한다면 어느 정도였나요?',
  '같은 상황이 다시 온다면 무엇을 다르게 하시겠어요?',
];

const REACTIONS = ['네, 잘 들었습니다.', '알겠습니다.', '네, 감사합니다.', '좋습니다.'];

function fill(template: string, { company, role }: Pick<InterviewSetup, 'company' | 'role'>) {
  return template
    .replaceAll('{company}', company || '저희 회사')
    .replaceAll('{role}', role || '해당');
}

/** 자소서에서 질문 근거로 쓸 만한 문장을 뽑는다 (목업용 단순 규칙) */
function extractSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && s.length <= 140);
}

/**
 * 자소서 기반 질문 후보 생성
 * TODO(API): POST /api/questions  { company, role, interviewType, resumeText, count }
 *            → LLM이 자소서를 분석해 질문 후보 + 근거 문장 + 추천 여부를 반환
 *
 */
export async function generateQuestions(setup: InterviewSetup): Promise<Question[]> {
  await delay(1400);

  const { interviewType, resumeText, count } = setup;
  const sentences = extractSentences(resumeText || '');

  const resumeQs: Question[] = sentences.slice(0, 4).map((s, i) => ({
    id: `resume-${i}`,
    category: '자소서 기반',
    text: `자기소개서에 "${s.length > 50 ? s.slice(0, 50) + '…' : s}"라고 쓰셨는데, 구체적으로 어떤 상황이었는지 설명해 주시겠어요?`,
    source: s,
  }));

  const roleQs: Question[] = ROLE_QUESTIONS.map((t, i) => ({
    id: `role-${i}`,
    category: '직무',
    text: fill(t, setup),
    source: null,
  }));

  const personalityQs: Question[] = PERSONALITY_QUESTIONS.map((t, i) => ({
    id: `personality-${i}`,
    category: '인성',
    text: fill(t, setup),
    source: null,
  }));

  let pool: Question[];
  if (interviewType === 'personality') pool = [...resumeQs, ...personalityQs, ...roleQs.slice(0, 1)];
  else if (interviewType === 'role') pool = [...resumeQs, ...roleQs, ...personalityQs.slice(0, 2)];
  else pool = [...personalityQs.slice(0, 2), ...resumeQs, ...roleQs, ...personalityQs.slice(2)];

  // 앞에서부터 count개를 'AI 추천'으로 표시
  return pool.map((q, i) => ({ ...q, recommended: i < count }));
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
