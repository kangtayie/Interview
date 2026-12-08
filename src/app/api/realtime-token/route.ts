import { NextResponse } from 'next/server';
import { RealtimeTokenResponseSchema } from '@/schemas';
import { canCallAi, liveMeta, mockMeta } from '@/server/aiMode';
import { ticketGate } from '@/server/coins';
import { createRealtimeClientSecret, OpenAiError } from '@/server/openai';
import type { RealtimeTokenResponse } from '@/types';

/**
 * POST /api/realtime-token — 면접관 음성(OpenAI Realtime)에 연결할 임시 키 (#11, #33).
 *
 * 진짜 API 키는 서버에만 있고, 브라우저는 60초 동안만 새 연결에 쓸 수 있는 임시 키를 받는다.
 * mock 모드거나 발급에 실패하면 token: null → 화면은 브라우저 음성으로 읽는다.
 * 질문을 만든 면접권이 있어야 한다 (로그인 기능이 꺼진 서버는 통과).
 */
export async function POST(request: Request) {
  const blocked = await ticketGate(request, { consume: false });
  if (blocked) return blocked;

  let response: RealtimeTokenResponse;
  if (!canCallAi()) {
    response = { meta: mockMeta(), token: null };
  } else {
    try {
      response = { meta: liveMeta(), token: await createRealtimeClientSecret(60) };
    } catch (err) {
      console.error('[realtime-token]', err instanceof OpenAiError ? err.message : err);
      response = { meta: mockMeta('AI 음성에 연결하지 못해 브라우저 음성으로 읽어요.'), token: null };
    }
  }
  return NextResponse.json(RealtimeTokenResponseSchema.parse(response), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
