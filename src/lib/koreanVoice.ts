/** 음성 목록이 늦게 오는 브라우저를 기다리는 최대 시간 */
const VOICES_TIMEOUT_MS = 1500;

/** 브라우저의 한국어 음성. 없으면 null */
export function findKoreanVoice(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice | null> {
  const pick = () => synth.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith('ko')) ?? null;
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
