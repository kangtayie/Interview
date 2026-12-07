import 'server-only';
import { FEEDBACK_CRITERIA, QUESTION_COUNT } from '@/schemas';
import type {
  CriterionScore,
  FeedbackRequest,
  GeneratedQuestion,
  QuestionFeedback,
  SentenceImprovement,
} from '@/types';

/**
 * 테스트 모드(AI_MODE=mock)에서 돌려줄 가짜 데이터.
 * 실제 AI 결과와 **같은 모양**이어야 화면을 미리 만들어 볼 수 있다 (schemas.ts 기준).
 * 꼬리질문(#8)·피드백(#13) API가 생기면 아래 함수를 그대로 쓴다.
 */

/** 실제 API처럼 잠깐 기다리게 해서 로딩 화면을 확인할 수 있게 한다 */
export const MOCK_DELAY_MS = 800;
export const mockDelay = () => new Promise<void>((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

/** 자소서에서 질문 근거로 쓸 만한 문장 (너무 짧거나 긴 문장 제외) */
function extractSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && s.length <= 140);
}

const shorten = (s: string, max = 50) => (s.length > max ? `${s.slice(0, max)}…` : s);

// ─── 질문 (POST /api/questions) ───────────────────────

export function mockQuestions(role: string, resumeText: string): GeneratedQuestion[] {
  const fromResume = extractSentences(resumeText)
    .slice(0, 2)
    .map((s) => ({
      text: `자기소개서에 "${shorten(s)}"라고 쓰셨는데, 구체적으로 어떤 상황이었는지 설명해 주시겠어요?`,
      intent: '자소서에 쓴 경험이 사실인지, 그 안에서 본인이 맡은 역할',
      source: s,
    }));

  const general = [
    { text: '간단하게 1분 자기소개 부탁드립니다.', intent: '첫인상과 핵심 역량 요약' },
    {
      text: `${role} 직무에 필요한 핵심 역량이 무엇이라고 생각하고, 본인은 그 역량을 어떻게 갖췄나요?`,
      intent: '직무 이해도',
    },
    {
      text: '팀원과 의견이 충돌했던 경험과, 그것을 어떻게 해결했는지 말씀해 주세요.',
      intent: '갈등 해결 방식과 협업 태도',
    },
    { text: `최근에 ${role} 관련해서 새롭게 공부한 것이 있다면 설명해 주세요.`, intent: '학습 태도' },
    { text: `${role}로서 입사 후 3년 안에 이루고 싶은 목표는 무엇인가요?`, intent: '성장 계획과 지원 동기' },
  ].map((q) => ({ ...q, source: null }));

  // 자기소개 → 자소서 기반 → 나머지 일반 질문 순서로 QUESTION_COUNT개
  const ordered = [general[0], ...fromResume, ...general.slice(1)].slice(0, QUESTION_COUNT);
  return ordered.map((q, i) => ({ id: `q${i + 1}`, ...q }));
}

// ─── 꼬리질문 (POST /api/follow-up, #8에서 사용) ──────

/** 답변 속 단어를 짚어 묻는 흉내를 낸다 (실제 AI는 #25에서) */
export function mockFollowUp(answerTranscript: string): string {
  const words = answerTranscript
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const keyword = words.sort((a, b) => b.length - a.length)[0];

  // 압박형 꼬리질문
  return keyword
    ? `방금 "${keyword}"라고 하셨는데, 그건 팀이 한 일 아닌가요? 본인이 직접 한 일만 정확히 말씀해 보세요.`
    : '지금 답변은 질문에 대한 답이 아닙니다. 실제로 겪은 사례 하나를 들어 다시 정확히 답해 보세요.';
}

// ─── 피드백 (POST /api/feedback, #13에서 사용) ────────

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** 답변 길이·숫자 포함 여부로 점수를 흉내 낸다. 근거 문장은 실제 답변에서 고른다 */
export function mockFeedback(req: FeedbackRequest): QuestionFeedback[] {
  return req.turns.map((turn) => {
    const answer = [turn.answerTranscript, turn.followUpTranscript ?? ''].join(' ').trim();
    const len = answer.length;
    const hasNumber = /\d/.test(answer);
    const base = len === 0 ? 0 : 45 + len / 6;

    const scores: Record<(typeof FEEDBACK_CRITERIA)[number], number> = {
      specificity: base + (hasNumber ? 10 : -5),
      structure: base,
      relevance: base - 5,
      delivery: base - (turn.metrics ? turn.metrics.fillerCount * 3 : 0),
    };
    const criteria: CriterionScore[] = FEEDBACK_CRITERIA.map((criterion) => ({
      criterion,
      score: clamp(scores[criterion]),
      reason: len === 0 ? '답변이 없어 평가할 수 없습니다.' : '테스트 모드의 임시 평가입니다.',
    }));

    const firstSentence = splitSentences(turn.answerTranscript)[0];
    const improvements: SentenceImprovement[] = firstSentence
      ? [
          {
            quote: firstSentence,
            problem: hasNumber
              ? '결론이 문장 끝에 있어 핵심이 늦게 전달됩니다.'
              : '성과를 숫자로 보여 주지 않아 설득력이 약합니다.',
            suggestion: hasNumber
              ? '결론을 먼저 말하고, 근거가 되는 숫자를 이어서 말해 보세요.'
              : '기간·인원·비율 같은 숫자를 넣어 결과를 구체적으로 말해 보세요.',
          },
        ]
      : [];

    const overallScore = clamp(criteria.reduce((sum, c) => sum + c.score, 0) / criteria.length);

    return {
      questionId: turn.question.id,
      criteria,
      overallScore,
      summary:
        len === 0
          ? '답변이 비어 있습니다. 짧더라도 핵심을 먼저 말하는 연습을 해 보세요.'
          : overallScore >= 70
            ? '구체적인 내용을 담아 안정적으로 답했습니다.'
            : '경험을 상황 → 행동 → 결과 순서로 더 구체적으로 풀어 보세요.',
      improvements,
    };
  });
}
