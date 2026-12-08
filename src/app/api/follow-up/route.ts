import { NextResponse } from 'next/server';
import { FollowUpRequestSchema, FollowUpResponseSchema } from '@/schemas';
import { canCallAi, liveMeta, mockMeta } from '@/server/aiMode';
import { ticketGate } from '@/server/coins';
import { jsonError, readJson } from '@/server/http';
import { mockDelay, mockFollowUp } from '@/server/mock';
import { createStructured, OpenAiError } from '@/server/openai';
import { FOLLOW_UP_JSON_SCHEMA, FOLLOW_UP_SYSTEM, FollowUpAiSchema, followUpUserPrompt } from '@/server/prompts';
import type { FollowUpResponse } from '@/types';

/**
 * POST /api/follow-up — 본 질문과 답변을 받아 압박형 꼬리질문 1개를 만든다 (PRD #8, #25).
 *
 * - AI_MODE=live이고 키가 있으면 OpenAI로 만든다 (#33).
 * - 면접 도중이라 AI 호출이 실패해도 멈추지 않는다. 테스트 문장으로 대신하고 안내를 붙인다.
 * - 응답 시간은 화면(services/api.ts)이 재서 FollowUp.latencyMs에 남긴다.
 */
export const maxDuration = 30;

/** 받아쓴 글이 이보다 짧으면 AI를 부르지 않고 구체적으로 다시 말해 달라고 한다 */
const MIN_ANSWER_CHARS = 10;
const EMPTY_ANSWER_FOLLOW_UP = '답변이 거의 없었습니다. 질문을 피하신 건가요? 실제로 겪은 경험 하나를 들어 다시 답해 보세요.';
const FALLBACK_NOTICE = 'AI 응답이 늦어 이번 꼬리질문은 테스트 문장으로 대신했어요.';

export async function POST(request: Request) {
  const body = await readJson(request);
  const parsed = body === null ? null : FollowUpRequestSchema.safeParse(body);
  if (!parsed?.success) {
    return jsonError('invalid_request', '요청 형식이 올바르지 않아요.');
  }

  // 질문을 만든 면접권이 있어야 한다 (로그인 기능이 꺼진 서버는 통과)
  const blocked = await ticketGate(request, { consume: false });
  if (blocked) return blocked;

  const { role, question, answerTranscript } = parsed.data;
  const answer = answerTranscript.trim();
  let response: FollowUpResponse;

  if (!canCallAi()) {
    await mockDelay();
    response = { meta: mockMeta(), followUp: mockFollowUp(answer) };
  } else if (answer.replace(/\s/g, '').length < MIN_ANSWER_CHARS) {
    response = { meta: liveMeta(), followUp: EMPTY_ANSWER_FOLLOW_UP };
  } else {
    try {
      const result = await createStructured({
        name: 'follow_up_question',
        system: FOLLOW_UP_SYSTEM,
        user: followUpUserPrompt(role, question.text, answer),
        jsonSchema: FOLLOW_UP_JSON_SCHEMA,
        zodSchema: FollowUpAiSchema,
        effort: 'none',
        timeoutMs: 15_000,
        maxOutputTokens: 400,
      });
      response = { meta: liveMeta(), followUp: result.followUp };
    } catch (err) {
      console.error('[follow-up]', err instanceof OpenAiError ? err.message : err);
      response = { meta: mockMeta(FALLBACK_NOTICE), followUp: mockFollowUp(answer) };
    }
  }

  return NextResponse.json(FollowUpResponseSchema.parse(response));
}
