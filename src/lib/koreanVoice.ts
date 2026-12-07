/** 음성 목록이 늦게 오는 브라우저를 기다리는 최대 시간 */
const VOICES_TIMEOUT_MS = 1500;

/**
 * 한국어 음성 고르는 순서. 면접관 아바타가 여성이라 자연스러운(신경망) 여성 목소리를 먼저 쓴다.
 * - Edge: 'Microsoft SunHi Online (Natural)' (여성), 'Microsoft InJoon Online (Natural)' (남성)
 * - Chrome: 'Google 한국의' (여성)
 * - 그 밖: Windows 'Microsoft Heami' 등 기계음
 */
function rank(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  if (name.includes('sunhi')) return 0;
  if (name.includes('injoon') || name.includes('hyunsu')) return 1.5;
  if (name.includes('natural') || name.includes('online')) return 1;
  if (name.includes('google')) return 1.2;
  return 3;
}

/** 브라우저의 한국어 음성 중 가장 나은 것. 없으면 null */
export function findKoreanVoice(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice | null> {
  const pick = () =>
    synth
      .getVoices()
      .filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko'))
      .sort((a, b) => rank(a) - rank(b))[0] ?? null;
  const now = pick();
  if (now || synth.getVoices().length > 0) return Promise.resolve(now);
  // Chrome은 처음 부를 때 음성 목록이 비어 있고 voiceschanged 뒤에 채워진다
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done);
      clearTimeout(timer);
      resolve(pick());
    };
    const timer = setTimeout(done, VOICES_TIMEOUT_MS);
    synth.addEventListener('voiceschanged', done);
  });
}
