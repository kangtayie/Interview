import { NextResponse } from 'next/server';
import { QuestionsRequestSchema, QuestionsResponseSchema } from '@/schemas';
import { mockMeta } from '@/server/aiMode';
import { jsonError, readJson, validationMessage } from '@/server/http';
import { mockDelay, mockQuestions } from '@/server/mock';
import type { QuestionsResponse } from '@/types';

/**
 * POST /api/questions — 직무와 자소서로 면접 질문 5개를 만든다 (PRD #6).
 *
 * 지금은 AI_MODE와 상관없이 테스트 데이터로 답한다.
 * TODO(#24): AI_MODE=live면 Claude로 질문 생성 (PDF는 document 블록으로)
 */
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

  await mockDelay();
  const response: QuestionsResponse = {
    meta: mockMeta(),
    questions: mockQuestions(role, resume.text),
  };

  // 약속한 모양대로인지 마지막으로 확인 (가짜 데이터가 어긋나도 바로 드러나게)
  return NextResponse.json(QuestionsResponseSchema.parse(response));
}
