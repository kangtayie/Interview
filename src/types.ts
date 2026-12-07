/**
 * 화면과 서버가 함께 쓰는 타입.
 *
 * 1) 공통 계약 — `schemas.ts`의 zod 스키마에서 뽑은 타입. 새 코드는 이것만 쓴다.
 * 2) 기존 화면용 — 지금 화면(질문 선택·텍스트 답변)이 쓰는 타입.
 *    PRD #5(화면 구성 변경) 때 공통 계약으로 옮기고 지운다.
 */
import type { z } from 'zod';
import type {
  AnswerSchema,
  ApiErrorSchema,
  ApiMetaSchema,
  CriterionScoreSchema,
  FeedbackRequestSchema,
  FeedbackResponseSchema,
  FollowUpRequestSchema,
  FollowUpResponseSchema,
  FollowUpSchema,
  GeneratedQuestionSchema,
  InterviewSessionSchema,
  QuestionFeedbackSchema,
  QuestionTurnSchema,
  QuestionsRequestSchema,
  QuestionsResponseSchema,
  ResumeInputSchema,
  SentenceImprovementSchema,
  SpeechMetricsSchema,
  TranscriptSegmentSchema,
} from '@/schemas';

// ─── 1) 공통 계약 ──────────────────────────────────────

export type ResumeInput = z.infer<typeof ResumeInputSchema>;
export type GeneratedQuestion = z.infer<typeof GeneratedQuestionSchema>;
export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>;
export type Answer = z.infer<typeof AnswerSchema>;
export type SpeechMetrics = z.infer<typeof SpeechMetricsSchema>;
export type CriterionScore = z.infer<typeof CriterionScoreSchema>;
export type FeedbackCriterion = CriterionScore['criterion'];
export type SentenceImprovement = z.infer<typeof SentenceImprovementSchema>;
export type QuestionFeedback = z.infer<typeof QuestionFeedbackSchema>;
export type FollowUp = z.infer<typeof FollowUpSchema>;
export type QuestionTurn = z.infer<typeof QuestionTurnSchema>;
export type InterviewSession = z.infer<typeof InterviewSessionSchema>;

/** 면접 진행 상태 (PRD #7 상태 기계) */
export type InterviewPhase =
  | 'asking' // 면접관이 질문을 읽는 중
  | 'preparing' // 준비 시간
  | 'answering' // 답변 중 (녹화·받아쓰기)
  | 'askingFollowUp' // 꼬리질문을 받아 읽는 중
  | 'answeringFollowUp' // 꼬리질문 답변 중
  | 'done'; // 질문 5개 끝

export type ApiMeta = z.infer<typeof ApiMetaSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type QuestionsRequest = z.infer<typeof QuestionsRequestSchema>;
export type QuestionsResponse = z.infer<typeof QuestionsResponseSchema>;
export type FollowUpRequest = z.infer<typeof FollowUpRequestSchema>;
export type FollowUpResponse = z.infer<typeof FollowUpResponseSchema>;
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;
export type FeedbackResponse = z.infer<typeof FeedbackResponseSchema>;

// ─── 2) 기존 화면용 (PRD #5에서 삭제) ──────────────────

export type InterviewType = 'mixed' | 'personality' | 'role';

export type QuestionCategory = '자소서 기반' | '직무' | '인성' | '꼬리질문' | '직접 추가';

/** 설정 화면 입력값 */
export interface InterviewSetup {
  company: string;
  role: string;
  interviewType: InterviewType;
  count: number;
  resumeText: string;
  fileName: string;
}

/** AI가 뽑은 질문 후보 */
export interface Question {
  id: string;
  category: QuestionCategory;
  text: string;
  /** 질문의 근거가 된 자소서 문장 */
  source: string | null;
  recommended?: boolean;
  isFollowUp?: boolean;
}

/** 면접 진행 기록 한 건 */
export interface Turn {
  id: string;
  question: string;
  category: QuestionCategory;
  isFollowUp: boolean;
  answer: string;
  durationSec: number;
}

export interface InterviewerResponse {
  reaction: string;
  followUp: string | null;
}

export interface FeedbackItem {
  id: string;
  score: number;
  strengths: string[];
  improvements: string[];
}

export interface EvaluationResult {
  overall: number;
  summary: string;
  items: FeedbackItem[];
}

/** 페이지 간에 공유하는 면접 한 회차의 상태 */
export interface InterviewState {
  setup: InterviewSetup | null;
  questions: Question[];
  /** 사용자가 고른 질문 (순서 = 면접 진행 순서) */
  selected: Question[];
  turns: Turn[];
  result: EvaluationResult | null;
}
