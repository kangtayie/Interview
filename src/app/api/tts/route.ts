import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AzureSpeechError, hasAzureSpeech, synthesize } from '@/server/azureSpeech';
import { ticketGate } from '@/server/coins';
import { jsonError, readJson } from '@/server/http';

/**
 * 면접관 음성 (Azure 무료 음성).
 *
 * GET  /api/tts : 쓸 수 있는지 { available }. 서버에 Azure 키가 없으면 false → 화면은 다른 음성으로 읽는다.
 * POST /api/tts : { text, tone? }를 읽은 mp3. tone은 calm(기본)·firm(압박형 꼬리질문). 한도를 넘었거나(429) 실패하면 502와 함께 code를 돌려준다.
 *
 * AI_MODE와 상관없이 키만 있으면 쓴다 (무료 등급이라 테스트 모드에서도 부담이 없다).
 * POST는 질문을 만든 면접권이 있어야 한다 (로그인 기능이 꺼진 서버는 통과).
 */

/** 한 번에 읽는 문장 최대 길이. 질문 + 맞장구가 넉넉히 들어간다 */
const MAX_TEXT_CHARS = 400;
const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_TEXT_CHARS),
  tone: z.enum(['calm', 'firm']).default('calm'),
});

export async function GET() {
  return NextResponse.json({ available: hasAzureSpeech() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const body = await readJson(request);
  const parsed = body === null ? null : TtsRequestSchema.safeParse(body);
  if (!parsed?.success) return jsonError('invalid_request', `읽을 문장을 1~${MAX_TEXT_CHARS}자로 보내 주세요.`);
  if (!hasAzureSpeech()) return jsonError('upstream_error', '서버에 Azure 음성 키가 없어요.');
  const blocked = await ticketGate(request, { consume: false });
  if (blocked) return blocked;

  try {
    const audio = await synthesize(parsed.data.text, parsed.data.tone);
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (err) {
    const status = err instanceof AzureSpeechError ? err.status : 0;
    console.error('[tts]', err instanceof Error ? err.message : err);
    // 429: 이달 무료 한도를 다 씀, 401·403: 키가 틀림 → 화면은 이번 면접 동안 다른 음성을 쓴다
    const message = status === 429 ? 'quota' : status === 401 || status === 403 ? 'auth' : 'failed';
    return jsonError('upstream_error', message);
  }
}
