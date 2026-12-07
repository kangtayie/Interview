import 'server-only';

/**
 * Azure 음성(TTS)으로 면접관 문장을 mp3로 만든다. 서버 전용이다.
 *
 * - 무료 등급(F0)은 매달 50만 자까지 무료이고, 넘으면 돈이 나가지 않고 그달만 거절(429)된다.
 * - 키는 `process.env.AZURE_SPEECH_KEY`에서만 읽는다. 화면 코드로 넘기지 않는다.
 * - SDK 없이 REST로 부른다 (의존성 추가 없음).
 */

/** 기본 목소리: 선희 (차분한 여성). 면접관 아바타가 여성이라 맞춘다 */
const VOICE = process.env.AZURE_SPEECH_VOICE?.trim() || 'ko-KR-SunHiNeural';
export type SpeechTone = 'calm' | 'firm';
/**
 * 말 빠르기·높낮이. 다른 음성(Realtime·브라우저)과 같이 1.3배로 읽고,
 * 압박형 꼬리질문(firm)은 조금 더 빠르고 낮게 읽는다
 */
const PROSODY: Record<SpeechTone, { rate: string; pitch: string }> = {
  calm: { rate: '+30%', pitch: '+0%' },
  firm: { rate: '+40%', pitch: '-5%' },
};
const TIMEOUT_MS = 10_000;

export class AzureSpeechError extends Error {
  constructor(
    message: string,
    /** Azure가 돌려준 상태 코드 (연결 실패는 0) */
    readonly status: number,
  ) {
    super(message);
  }
}

function config(): { key: string; region: string } | null {
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region = process.env.AZURE_SPEECH_REGION?.trim();
  return key && region ? { key, region } : null;
}

export function hasAzureSpeech(): boolean {
  return config() !== null;
}

function escapeXml(text: string): string {
  return text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
}

/** 문장을 읽은 mp3 */
export async function synthesize(text: string, tone: SpeechTone = 'calm'): Promise<ArrayBuffer> {
  const cfg = config();
  if (!cfg) throw new AzureSpeechError('AZURE_SPEECH_KEY 또는 AZURE_SPEECH_REGION이 없습니다', 0);

  const ssml =
    `<speak version="1.0" xml:lang="ko-KR"><voice name="${VOICE}">` +
    `<prosody rate="${PROSODY[tone].rate}" pitch="${PROSODY[tone].pitch}">${escapeXml(text)}</prosody></voice></speak>`;

  let res: Response;
  try {
    res = await fetch(`https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': cfg.key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'interview-mvp',
      },
      body: ssml,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch (err) {
    throw new AzureSpeechError(`Azure 음성 연결 실패: ${(err as Error).name}`, 0);
  }
  if (!res.ok) throw new AzureSpeechError(`Azure 음성 ${res.status}`, res.status);
  return res.arrayBuffer();
}
