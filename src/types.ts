/**
 * 화면과 서비스가 함께 쓰는 타입.
 * 지금은 기존 화면이 쓰던 모양을 그대로 옮긴 것이다.
 * PRD #2(공통 계약 확정)에서 API 요청·응답 모양과 함께 다시 정리한다.
 */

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
