/**
 * 카운트다운 효과음 ("삡, 삡, 삡, 삐-").
 *
 * 소리 파일 없이 Web Audio로 짧은 사인파를 만든다. 소리를 낼 수 없는 브라우저에서는 조용히 넘어간다.
 */
let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function beep(frequency: number, durationMs: number, volume = 0.2) {
  const audio = getContext();
  if (!audio) return;
  const now = audio.currentTime;
  const end = now + durationMs / 1000;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  // 딸깍 소리가 나지 않게 아주 짧게 키웠다가 줄인다
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.01);
  gain.gain.setValueAtTime(volume, end - 0.03);
  gain.gain.linearRampToValueAtTime(0, end);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(end);
}

/** 3, 2, 1을 셀 때마다 짧게 "삡" */
export function playTick() {
  beep(880, 120);
}

/** 답변이 시작될 때 높고 길게 "삐-" */
export function playGo() {
  beep(1320, 400);
}
