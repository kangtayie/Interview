'use client';

import { useEffect, useState } from 'react';

/** 이 크기(0~1)를 넘으면 말소리로 본다 */
const VOICE_LEVEL = 0.18;
/** 이 시간 동안 소리가 없으면 '조용함'으로 본다 */
const SILENT_MS = 3000;

export interface AudioLevel {
  /** 지금 소리 크기 0~1 */
  level: number;
  /** 한 번이라도 말소리가 들렸는지 (마이크 확인 완료) */
  heard: boolean;
  /** 마지막 말소리 뒤로 3초 넘게 조용한지 */
  silent: boolean;
}

/**
 * 마이크 소리 크기를 잰다 (PRD #18).
 * Web Audio의 AnalyserNode로 파형의 RMS(실효값)를 구해 0~1로 바꾼다. 소리는 스피커로 내보내지 않는다.
 * 마이크 트랙이 바뀌면(장치 변경, 껐다 켬) 처음부터 다시 잰다.
 */
export function useAudioLevel(track: MediaStreamTrack | null): AudioLevel {
  const [state, setState] = useState<AudioLevel>({ level: 0, heard: false, silent: false });

  useEffect(() => {
    if (!track) return;
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    let ctx: AudioContext;
    try {
      ctx = new Ctx();
    } catch {
      return;
    }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    const source = ctx.createMediaStreamSource(new MediaStream([track]));
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);

    // 사용자 동작 없이 열린 화면(새로고침 등)에서는 AudioContext가 멈춰 있을 수 있다
    const resume = () => void ctx.resume().catch(() => undefined);
    resume();
    window.addEventListener('pointerdown', resume);
    window.addEventListener('keydown', resume);

    let raf = 0;
    let shown = -1;
    let heard = false;
    let lastVoice = performance.now();
    let silent = false;
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
      // 말소리의 RMS는 대개 0.01~0.2라서 보기 좋게 키운다
      const level = Math.min(1, Math.sqrt(sum / buf.length) * 6);
      const now = performance.now();
      if (level >= VOICE_LEVEL) {
        heard = true;
        lastVoice = now;
      }
      const nextSilent = now - lastVoice >= SILENT_MS;
      const rounded = Math.round(level * 20) / 20; // 화면을 매 프레임 다시 그리지 않게 단계로 묶는다
      if (rounded !== shown || nextSilent !== silent) {
        shown = rounded;
        silent = nextSilent;
        setState({ level: rounded, heard, silent });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('keydown', resume);
      source.disconnect();
      analyser.disconnect();
      void ctx.close().catch(() => undefined);
      setState({ level: 0, heard: false, silent: false });
    };
  }, [track]);

  return state;
}
