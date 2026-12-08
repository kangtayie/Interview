import { NextResponse } from 'next/server';
import { MAX_PDF_BYTES, QUESTION_COUNT, QuestionsRequestSchema, QuestionsResponseSchema } from '@/schemas';
import { checkPdfBytes, PDF_MESSAGES } from '@/lib/pdfCheck';
import { canCallAi, liveMeta, mockMeta } from '@/server/aiMode';
import { ticketGate } from '@/server/coins';
import { jsonError, readJson, validationMessage } from '@/server/http';
import { mockDelay, mockQuestions } from '@/server/mock';
import { createStructured, OpenAiError, RESUME_MODEL, type PdfInput } from '@/server/openai';
import {
  QUESTIONS_JSON_SCHEMA,
  QUESTIONS_SYSTEM,
  QuestionsAiSchema,
  questionsPdfUserPrompt,
  questionsUserPrompt,
} from '@/server/prompts';
import type { GeneratedQuestion, QuestionsResponse } from '@/types';

/**
 * POST /api/questions — 직무와 자소서(글 또는 PDF)로 면접 질문 3개를 만든다 (PRD #6, #24, #22).
 *
 * - AI_MODE=live이고 키가 있으면 OpenAI `gpt-6-sol`(RESUME_MODEL)이 자소서를 읽고 분석해 질문을 만든다.
 * - PDF는 이 요청 안에서만 쓰고 저장하지 않는다. OpenAI에도 파일로 올리지 않고 base64로 바로 넣는다.
 * - 그 밖에는 테스트 데이터로 답한다.
 * - 로그인 기능이 켜진 서버에서는 면접권(시작 버튼에서 코인 1개)이 있어야 한다. 면접권 1장으로 3번까지 만든다.
 */
export const maxDuration = 60;

/** PDF가 base64로 오면 3MB × 4/3 정도. 이보다 길면 디코딩 전에 막는다 */
const MAX_BASE64_CHARS = Math.ceil((MAX_PDF_BYTES * 4) / 3) + 4;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

const NOT_A_RESUME = 'PDF에서 자기소개서 내용을 읽지 못했어요. 글자가 들어 있는 자기소개서 PDF인지 확인하거나 txt 파일로 올려 주세요.';
const MOCK_PDF_NOTICE = '테스트 모드에서는 PDF 내용을 읽지 않고 기본 질문을 보여 드려요.';

export async function POST(request: Request) {
  const body = await readJson(request);
  if (body === null) {
    return jsonError('invalid_request', '요청 형식이 올바르지 않아요. 입력값을 확인해 주세요.');
  }

  const parsed = QuestionsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError('invalid_request', validationMessage(parsed.error));
  }

  const { role, resume } = parsed.data;

  // 입력이 맞는지 본 뒤에 면접권을 쓴다 (형식 오류로 면접권이 줄지 않게)
  const blocked = await ticketGate(request, { consume: true });
  if (blocked) return blocked;

  // ── PDF 검사: 화면에서도 검사하지만, 서버가 받은 그대로 다시 본다
  let pdf: PdfInput | null = null;
  if (resume.kind === 'pdf') {
    const base64 = resume.base64.replace(/\s/g, '');
    if (base64.length > MAX_BASE64_CHARS) return jsonError('pdf_too_large', PDF_MESSAGES.too_large);
    if (!BASE64_RE.test(base64)) return jsonError('not_pdf', PDF_MESSAGES.not_pdf);
    const problem = checkPdfBytes(Buffer.from(base64, 'base64'));
    if (problem === 'too_large') return jsonError('pdf_too_large', PDF_MESSAGES.too_large);
    if (problem) return jsonError('not_pdf', PDF_MESSAGES[problem]);
    pdf = { fileName: safeFileName(resume.fileName), base64 };
  }

  let response: QuestionsResponse;
  if (canCallAi()) {
    try {
      const result = await aiQuestions(role, resume.kind === 'text' ? resume.text : null, pdf);
      if (!result) return jsonError('invalid_request', NOT_A_RESUME);
      response = { meta: liveMeta(), questions: result };
    } catch (err) {
      console.error('[questions]', err instanceof OpenAiError ? err.message : err);
      return jsonError('upstream_error', 'AI가 질문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  } else {
    await mockDelay();
    response = pdf
      ? { meta: mockMeta(MOCK_PDF_NOTICE), questions: mockQuestions(role, '') }
      : { meta: mockMeta(), questions: mockQuestions(role, resume.kind === 'text' ? resume.text : '') };
  }

  // 약속한 모양대로인지 마지막으로 확인
  return NextResponse.json(QuestionsResponseSchema.parse(response));
}

/** 자소서로 읽을 내용이 없으면 null */
async function aiQuestions(
  role: string,
  resumeText: string | null,
  pdf: PdfInput | null,
): Promise<GeneratedQuestion[] | null> {
  const result = await createStructured({
    name: 'interview_questions',
    model: RESUME_MODEL,
    system: QUESTIONS_SYSTEM,
    user: pdf ? questionsPdfUserPrompt(role) : questionsUserPrompt(role, resumeText ?? ''),
    pdf: pdf ?? undefined,
    jsonSchema: QUESTIONS_JSON_SCHEMA,
    zodSchema: QuestionsAiSchema,
    effort: 'medium',
    timeoutMs: 50_000,
    maxOutputTokens: 6000,
  });
  if (!result.resumeFound) return null;
  return result.questions.slice(0, QUESTION_COUNT).map((q, i) => ({
    id: `q${i + 1}`,
    text: q.text,
    intent: q.intent,
    source: q.source || null,
  }));
}

/** OpenAI에 넘길 파일 이름. 경로·제어 문자를 빼고 .pdf로 끝나게 한다 */
function safeFileName(name: string): string {
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 100) || 'resume';
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}
