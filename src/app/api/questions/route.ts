import { NextResponse } from 'next/server';
import { QUESTION_COUNT, QuestionsRequestSchema, QuestionsResponseSchema } from '@/schemas';
import { canCallAi, liveMeta, mockMeta } from '@/server/aiMode';
import { jsonError, readJson, validationMessage } from '@/server/http';
import { mockDelay, mockQuestions } from '@/server/mock';
import { createStructured, OpenAiError } from '@/server/openai';
import { QUESTIONS_JSON_SCHEMA, QUESTIONS_SYSTEM, QuestionsAiSchema, questionsUserPrompt } from '@/server/prompts';
import type { GeneratedQuestion, QuestionsResponse } from '@/types';

/**
 * POST /api/questions — 직무와 자소서로 면접 질문 5개를 만든다 (PRD #6, #24).
 *
 * - AI_MODE=live이고 키가 있으면 OpenAI로 만든다 (#33).
 * - 그 밖에는 테스트 데이터로 답한다.
 * TODO(#21): PDF 자소서
 */
export const maxDuration = 60;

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
  if (resume.kind === 'pdf') {
    // TODO(#21): PDF 형식·크기 검사 후 받기
    return jsonError('invalid_request', 'PDF 업로드는 아직 준비 중이에요. 자기소개서 내용을 붙여넣어 주세요.');
  }

  let response: QuestionsResponse;
  if (canCallAi()) {
    try {
      response = { meta: liveMeta(), questions: await aiQuestions(role, resume.text) };
    } catch (err) {
      console.error('[questions]', err instanceof OpenAiError ? err.message : err);
      return jsonError('upstream_error', 'AI가 질문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  } else {
    await mockDelay();
    response = { meta: mockMeta(), questions: mockQuestions(role, resume.text) };
  }

  // 약속한 모양대로인지 마지막으로 확인
  return NextResponse.json(QuestionsResponseSchema.parse(response));
}

async function aiQuestions(role: string, resumeText: string): Promise<GeneratedQuestion[]> {
  const result = await createStructured({
    name: 'interview_questions',
    system: QUESTIONS_SYSTEM,
    user: questionsUserPrompt(role, resumeText),
    jsonSchema: QUESTIONS_JSON_SCHEMA,
    zodSchema: QuestionsAiSchema,
    effort: 'low',
    timeoutMs: 45_000,
  });
  return result.questions.slice(0, QUESTION_COUNT).map((q, i) => ({
    id: `q${i + 1}`,
    text: q.text,
    intent: q.intent,
    source: q.source || null,
  }));
}
