/**
 * 화면과 서버가 함께 쓰는 타입.
 *
 * 모두 `schemas.ts`의 zod 스키마에서 뽑은 타입이다.
 * 모양을 바꾸려면 이 파일이 아니라 `schemas.ts`를 고친다.
 */
import type { z } from 'zod';
import type {
  AdminCoinListResponseSchema,
  AdminCoinRequestSchema,
  AdminStatsResponseSchema,
  ANALYTICS_EVENTS,
  ANALYTICS_RANGES,
  AnalyticsEventBodySchema,
  AnswerSchema,
  CoinPurchaseRequestSchema,
  CoinStatusResponseSchema,
  StartInterviewResponseSchema,
  ApiErrorSchema,
  ApiMetaSchema,
  CriterionScoreSchema,
  FeedbackRequestSchema,
  FeedbackResponseSchema,
  FollowUpRequestSchema,
  FollowUpResponseSchema,
  RealtimeTokenResponseSchema,
  FollowUpSchema,
  GeneratedQuestionSchema,
  InterviewSessionSchema,
  MeResponseSchema,
  QuestionFeedbackSchema,
  QuestionTurnSchema,
  QuestionsRequestSchema,
  QuestionsResponseSchema,
  ResumeInputSchema,
  SessionsResponseSchema,
  SentenceImprovementSchema,
  SpeechMetricsSchema,
  TranscriptSegmentSchema,
} from '@/schemas';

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
  | 'done'; // 질문을 모두 끝냄

export type ApiMeta = z.infer<typeof ApiMetaSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type QuestionsRequest = z.infer<typeof QuestionsRequestSchema>;
export type QuestionsResponse = z.infer<typeof QuestionsResponseSchema>;
export type FollowUpRequest = z.infer<typeof FollowUpRequestSchema>;
export type FollowUpResponse = z.infer<typeof FollowUpResponseSchema>;
export type RealtimeTokenResponse = z.infer<typeof RealtimeTokenResponseSchema>;
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;
export type FeedbackResponse = z.infer<typeof FeedbackResponseSchema>;
export type MeResponse = z.infer<typeof MeResponseSchema>;
export type SessionsResponse = z.infer<typeof SessionsResponseSchema>;
export type CoinPurchaseRequest = z.infer<typeof CoinPurchaseRequestSchema>;
export type CoinStatusResponse = z.infer<typeof CoinStatusResponseSchema>;
export type StartInterviewResponse = z.infer<typeof StartInterviewResponseSchema>;
export type AdminCoinRequest = z.infer<typeof AdminCoinRequestSchema>;
export type AdminCoinListResponse = z.infer<typeof AdminCoinListResponseSchema>;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];
export type AnalyticsEventBody = z.infer<typeof AnalyticsEventBodySchema>;
export type AdminStatsRange = (typeof ANALYTICS_RANGES)[number];
export type AdminStatsResponse = z.infer<typeof AdminStatsResponseSchema>;
