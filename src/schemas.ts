/**
 * 화면·서버가 함께 지키는 데이터 약속 (PRD #2).
 *
 * - 이 파일의 zod 스키마가 기준이다. 타입은 `types.ts`에서 여기서 뽑아 쓴다.
 * - 서버(`/api/*`)는 요청을 받을 때와 Claude 응답을 돌려줄 때 이 스키마로 검사한다.
 * - 모양을 바꿀 땐 이 파일만 고치면 타입이 따라 바뀐다. 화면·서버 담당자 둘 다에게 알린다.
 *
 * 시간 단위는 모두 밀리초(ms)다. 답변 안의 시각은 "답변 시작 시점 = 0" 기준이다.
 */
import { z } from 'zod';

// ─── 상수 ──────────────────────────────────────────────

/** 면접 한 번의 질문 수 (PRD 5개 고정 → 2026-12-07 사용자 요청으로 3개) */
export const QUESTION_COUNT = 3;

/** 준비·답변 시간 (PRD #12. 실제 역검 시간 확인 후 #32에서 조정) */
export const PREP_TIME_MS = 30_000;
export const ANSWER_TIME_MS = 90_000;
/** "1분 자기소개" 질문의 답변 시간 */
export const SELF_INTRO_TIME_MS = 60_000;

export const MIN_RESUME_CHARS = 50;
export const MAX_RESUME_CHARS = 10_000;
export const MAX_ROLE_CHARS = 50;

/**
 * PDF 최대 크기.
 * Vercel 서버리스 함수는 요청 본문이 약 4.5MB까지라, base64(크기 약 1.33배)로 보내면
 * 원본 3MB 정도가 한계다.
 */
export const MAX_PDF_BYTES = 3 * 1024 * 1024;

/**
 * Word(docx)·한글(hwp, hwpx) 최대 크기.
 * 이 파일들은 브라우저에서 글자만 뽑아 보내므로(src/lib/docText.ts) 요청 한도와 상관없다.
 * 너무 큰 파일로 브라우저가 멈추지 않게만 막는다.
 */
export const MAX_DOC_BYTES = 25 * 1024 * 1024;

// ─── 입력 (F1) ─────────────────────────────────────────

/** 자소서: 붙여넣은 글 또는 PDF 중 하나 */
export const ResumeInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('text'),
    text: z.string().trim().min(MIN_RESUME_CHARS).max(MAX_RESUME_CHARS),
  }),
  z.object({
    kind: z.literal('pdf'),
    fileName: z.string().min(1),
    /** "data:" 접두사 없는 순수 base64 */
    base64: z.string().min(1),
  }),
]);

export const RoleSchema = z.string().trim().min(1).max(MAX_ROLE_CHARS);

// ─── 질문 (F4) ─────────────────────────────────────────

export const GeneratedQuestionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  /** 면접관이 이 질문으로 확인하려는 것 (예: "갈등 해결 방식") */
  intent: z.string(),
  /** 질문의 근거가 된 자소서 문장. 자소서와 무관한 질문이면 null */
  source: z.string().nullable(),
});

// ─── 답변 (F3) ─────────────────────────────────────────

/**
 * 받아쓰기 한 구간.
 * Web Speech API는 단어별 시각을 주지 않으므로, 결과가 확정된 구간 단위로 시각을 남긴다 (PRD 6장).
 */
export const TranscriptSegmentSchema = z.object({
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
});

export const AnswerSchema = z.object({
  /** 받아쓴 전체 글 */
  transcript: z.string(),
  segments: z.array(TranscriptSegmentSchema),
  durationMs: z.number().nonnegative(),
  /** IndexedDB에 저장한 영상 Blob의 키. 녹화가 없으면 null (영상 자체는 JSON에 넣지 않는다) */
  videoKey: z.string().nullable(),
});

// ─── 말하기 지표 (F5) ──────────────────────────────────

export const SpeechMetricsSchema = z.object({
  /** 말 속도: 분당 글자 수 (공백 제외) */
  charsPerMinute: z.number().nonnegative(),
  /** 추임새 총 횟수 ("음", "어", "그" 등) */
  fillerCount: z.number().int().nonnegative(),
  /** 추임새별 횟수 */
  fillers: z.record(z.string(), z.number().int().nonnegative()),
  /** 일정 시간 이상 말이 없던 구간 수 */
  silenceCount: z.number().int().nonnegative(),
  longestSilenceMs: z.number().nonnegative(),
});

// ─── 피드백 (F5) ───────────────────────────────────────

export const FEEDBACK_CRITERIA = ['specificity', 'structure', 'relevance', 'delivery'] as const;

/** 화면에 보일 평가 기준 이름 */
export const FEEDBACK_CRITERION_LABELS: Record<(typeof FEEDBACK_CRITERIA)[number], string> = {
  specificity: '구체성',
  structure: '논리 구조',
  relevance: '직무 연관성',
  delivery: '전달력',
};

export const CriterionScoreSchema = z.object({
  criterion: z.enum(FEEDBACK_CRITERIA),
  /** 0~100 */
  score: z.number().int().min(0).max(100),
  /** 점수를 준 이유 한두 문장 */
  reason: z.string(),
});

/** 문장 단위 개선점 */
export const SentenceImprovementSchema = z.object({
  /** 실제 답변에 있는 문장 그대로 (서버가 답변에 있는지 확인한다) */
  quote: z.string().min(1),
  /** 무엇이 아쉬운지 */
  problem: z.string(),
  /** 고친 예시 문장 */
  suggestion: z.string(),
});

export const QuestionFeedbackSchema = z.object({
  questionId: z.string().min(1),
  /** 네 기준이 하나씩 빠짐없이 */
  criteria: z
    .array(CriterionScoreSchema)
    .length(FEEDBACK_CRITERIA.length)
    .refine((list) => new Set(list.map((c) => c.criterion)).size === FEEDBACK_CRITERIA.length, {
      message: '평가 기준이 겹치면 안 됩니다',
    }),
  overallScore: z.number().int().min(0).max(100),
  summary: z.string(),
  improvements: z.array(SentenceImprovementSchema),
});

// ─── 면접 세션 (F3·F6, IndexedDB 저장 단위) ────────────

export const FollowUpSchema = z.object({
  question: z.string().min(1),
  answer: AnswerSchema.nullable(),
  /** 꼬리질문 API 응답에 걸린 시간 (PRD #25) */
  latencyMs: z.number().nonnegative(),
});

/** 질문 하나에 대한 기록: 본 질문 → 답변 → 꼬리질문 → 답변 → 지표 → 피드백 */
export const QuestionTurnSchema = z.object({
  question: GeneratedQuestionSchema,
  answer: AnswerSchema.nullable(),
  followUp: FollowUpSchema.nullable(),
  /** 본 답변 + 꼬리질문 답변을 합쳐 계산 */
  metrics: SpeechMetricsSchema.nullable(),
  feedback: QuestionFeedbackSchema.nullable(),
});

export const InterviewSessionSchema = z.object({
  id: z.string().min(1),
  /** ISO 8601 */
  createdAt: z.string(),
  status: z.enum(['in_progress', 'completed']),
  role: RoleSchema,
  /** 붙여넣은 자소서 글. PDF로 냈으면 null */
  resumeText: z.string().nullable(),
  /** PDF 파일 이름. 글로 냈으면 null */
  resumeFileName: z.string().nullable(),
  turns: z.array(QuestionTurnSchema).max(QUESTION_COUNT),
});

// ─── API 공통 ──────────────────────────────────────────

/**
 * 모든 API 응답에 붙는 정보.
 * mode가 'mock'이면 가짜 데이터다. notice가 있으면 화면에 그대로 보여 준다
 * (예: 호출 상한을 넘어 mock으로 돌아갔을 때, PRD #27).
 */
export const ApiMetaSchema = z.object({
  mode: z.enum(['mock', 'live']),
  notice: z.string().nullable(),
});

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.enum([
      'invalid_request',
      'unauthorized',
      'forbidden',
      'no_coins',
      'no_ticket',
      'pdf_too_large',
      'not_pdf',
      'upstream_error',
      'internal',
    ]),
    /** 사용자에게 보여 줄 한국어 문장 */
    message: z.string(),
  }),
});

// ─── POST /api/questions ───────────────────────────────

export const QuestionsRequestSchema = z.object({
  role: RoleSchema,
  resume: ResumeInputSchema,
});

export const QuestionsResponseSchema = z.object({
  meta: ApiMetaSchema,
  questions: z.array(GeneratedQuestionSchema).length(QUESTION_COUNT),
});

// ─── POST /api/follow-up ───────────────────────────────

export const FollowUpRequestSchema = z.object({
  role: RoleSchema,
  question: GeneratedQuestionSchema,
  /** 본 답변의 받아쓴 글 */
  answerTranscript: z.string(),
});

export const FollowUpResponseSchema = z.object({
  meta: ApiMetaSchema,
  followUp: z.string().min(1),
});

// ─── POST /api/realtime-token ──────────────────────────
/**
 * 면접관 음성(OpenAI Realtime)용 임시 키 (#33).
 * mock 모드거나 키가 없으면 token이 null이고, 화면은 브라우저 음성(speechSynthesis)으로 읽는다.
 */
export const RealtimeTokenResponseSchema = z.object({
  meta: ApiMetaSchema,
  token: z
    .object({
      /** 임시 키 (ek_…). 연결할 때 한 번만 쓴다 */
      value: z.string().min(1),
      /** 만료 시각 (unix 초) */
      expiresAt: z.number(),
      model: z.string().min(1),
    })
    .nullable(),
});

// ─── POST /api/feedback ────────────────────────────────

/**
 * 면접이 끝나면 질문 3개를 한 번에 보내 한 번만 호출한다
 * (면접 1회 = 질문 1 + 꼬리질문 3 + 피드백 1 = AI 5회, PRD 5장 호출 상한 계산 기준).
 */
export const FeedbackRequestSchema = z.object({
  role: RoleSchema,
  turns: z
    .array(
      z.object({
        question: GeneratedQuestionSchema,
        answerTranscript: z.string(),
        followUpQuestion: z.string().nullable(),
        followUpTranscript: z.string().nullable(),
        metrics: SpeechMetricsSchema.nullable(),
      }),
    )
    .min(1)
    .max(QUESTION_COUNT),
});

export const FeedbackResponseSchema = z.object({
  meta: ApiMetaSchema,
  items: z.array(QuestionFeedbackSchema),
});

// ─── 로그인과 내 면접 기록 (#39) ───────────────────────

/** GET /api/me : 로그인 기능을 쓸 수 있는지(enabled)와 로그인한 사용자. 로그인하지 않았으면 user가 null */
export const MeResponseSchema = z.object({
  enabled: z.boolean(),
  user: z
    .object({
      id: z.string().min(1),
      email: z.string().nullable(),
      name: z.string().nullable(),
    })
    .nullable(),
});

/** GET /api/sessions : 로그인한 사용자의 면접 기록, 최근 것부터 */
export const SessionsResponseSchema = z.object({
  sessions: z.array(InterviewSessionSchema),
});

// ─── 코인 (면접 1회 = 1코인, 계좌이체로 구매) ───────────

/** 한 번에 살 수 있는 코인 수 (DB request_coin_purchase와 같은 값) */
export const MAX_COINS_PER_PURCHASE = 10;
/** 입금자 이름 최대 글자 수 */
export const MAX_DEPOSITOR_CHARS = 30;

export const CoinRequestStatusSchema = z.enum(['pending', 'approved', 'rejected', 'canceled']);

export const CoinPurchaseRequestSchema = z.object({
  id: z.string().min(1),
  coins: z.number().int(),
  amount: z.number().int(),
  depositorName: z.string(),
  status: CoinRequestStatusSchema,
  adminMemo: z.string().nullable(),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
});

/** GET /api/coins : 내 코인과 구매 요청. 로그인 기능이 꺼진 서버면 enabled: false */
export const CoinStatusResponseSchema = z.object({
  enabled: z.boolean(),
  balance: z.number().int(),
  isAdmin: z.boolean(),
  /** 지금 1코인 가격(원) */
  unitPrice: z.number().int(),
  /** 내가 넣고 아직 처리되지 않은 구매 요청 수 */
  pendingRequests: z.number().int(),
  /** 관리자에게만: 처리를 기다리는 모든 구매 요청 수 */
  adminPending: z.number().int(),
  requests: z.array(CoinPurchaseRequestSchema),
  /** 입금 계좌. 서버에 설정하지 않았으면 null */
  bank: z
    .object({ bankName: z.string(), accountNumber: z.string(), holder: z.string().nullable() })
    .nullable(),
});

/** POST /api/coins/start : 면접권 받기 (코인 1개 차감, 관리자는 차감 없음) */
export const StartInterviewResponseSchema = z.object({
  /** 이번에 코인을 썼는지 */
  charged: z.boolean(),
  /** 질문을 만들기 전에 나갔던 면접권을 다시 썼는지 */
  reused: z.boolean(),
  balance: z.number().int(),
  isAdmin: z.boolean(),
});

/** POST /api/coins/requests : 계좌이체 구매 요청 */
export const CoinPurchaseBodySchema = z.object({
  coins: z.number().int().min(1).max(MAX_COINS_PER_PURCHASE),
  depositorName: z.string().trim().min(1).max(MAX_DEPOSITOR_CHARS),
});

/** GET /api/admin/coins : 관리자용 구매 요청 목록 */
export const AdminCoinRequestSchema = CoinPurchaseRequestSchema.extend({
  userEmail: z.string(),
  /** 요청한 계정의 지금 코인 수 */
  balance: z.number().int(),
});
export const AdminCoinListResponseSchema = z.object({
  requests: z.array(AdminCoinRequestSchema),
});

/** POST /api/admin/coins/[id] : 승인 또는 거절 */
export const AdminDecisionBodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve') }),
  z.object({ action: z.literal('reject'), memo: z.string().trim().max(200).optional() }),
]);

/** POST /api/admin/coins/adjust : 이메일로 계정을 찾아 코인을 직접 넣거나 뺀다 */
export const AdminAdjustBodySchema = z.object({
  email: z.string().trim().email().max(320),
  delta: z.number().int().min(-100).max(100).refine((n) => n !== 0),
  memo: z.string().trim().max(200).optional(),
});

// ─── 이용 기록과 관리자 통계 (#55) ───────────────────────

/** 기록하는 이벤트 이름 (DB analytics_events_event_check와 같은 값·순서) */
export const ANALYTICS_EVENTS = [
  'visit_start',
  'login_click',
  'login_complete',
  'setup_start',
  'setup_submit',
  'questions_ready',
  'check_done',
  'interview_start',
  'interview_complete',
  'review_view',
  'coins_view',
  'coin_blocked',
  'purchase_request',
] as const;

/** 브라우저가 만든 무작위 번호 (crypto.randomUUID 형식, DB와 같은 검사) */
const RANDOM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** POST /api/events : 이용 기록 1건. IP·이름·이메일은 넣지 않는다 */
export const AnalyticsEventBodySchema = z.object({
  visitorId: z.string().regex(RANDOM_ID),
  visitId: z.string().regex(RANDOM_ID),
  event: z.enum(ANALYTICS_EVENTS),
  path: z.string().max(200),
  source: z.string().regex(/^[a-z0-9._-]{1,60}$/),
  device: z.enum(['mobile', 'desktop']),
  isReturn: z.boolean(),
  props: z
    .record(z.string().regex(/^[a-z_]{1,20}$/), z.union([z.string().max(40), z.number(), z.boolean()]))
    .refine((o) => Object.keys(o).length <= 5)
    .optional(),
});

/** 통계 기간: 오늘, 최근 7일, 전체 */
export const ANALYTICS_RANGES = ['today', '7d', 'all'] as const;

/** 퍼널 단계 (DB admin_analytics의 steps와 같은 순서) */
export const FUNNEL_STEPS = [
  'visit',
  'login',
  'setup_start',
  'questions_ready',
  'check_done',
  'interview_start',
  'interview_complete',
  'review_view',
] as const;

const Count = z.number().int().nonnegative();

/** GET /api/admin/stats : 관리자 방문·이탈 통계 (DB admin_analytics()가 만든 모양 그대로) */
export const AdminStatsResponseSchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  firstDay: z.string(),
  today: z.string(),
  summary: z.object({
    visits: Count,
    visitors: Count,
    newVisits: Count,
    returnVisits: Count,
    mobileVisits: Count,
    signups: Count,
  }),
  daily: z.array(
    z.object({
      day: z.string(),
      visits: Count,
      visitors: Count,
      newVisits: Count,
      returnVisits: Count,
      signups: Count,
    }),
  ),
  funnel: z.array(z.object({ step: z.enum(FUNNEL_STEPS), total: Count, newVisits: Count, returnVisits: Count })),
  login: z.object({ guestVisits: Count, clicked: Count, completed: Count }),
  coins: z.object({
    blockedVisits: Count,
    blockedAtStart: Count,
    blockedAtSetup: Count,
    purchasedAfterBlock: Count,
    coinsViewVisits: Count,
    purchaseVisits: Count,
    setupSubmitVisits: Count,
  }),
  sources: z.array(z.object({ source: z.string(), visits: Count, visitors: Count, returningVisitors: Count })),
  devices: z.array(z.object({ device: z.enum(['mobile', 'desktop']), visits: Count })),
  totals: z.object({ users: Count, sessions: Count, purchaseRequests: Count, approvedRequests: Count }),
});
