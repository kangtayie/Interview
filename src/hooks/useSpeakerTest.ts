'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { findKoreanVoice } from '@/lib/koreanVoice';

const SAMPLE = '안녕하세요. 면접관 목소리가 잘 들리면 잘 들려요를 눌러 주세요.';

/**
 * 스피커 확인용 소리를 낸다.
 * 면접관이 질문을 읽을 때 쓸 한국어 음성(speechSynthesis)으로 샘플 문장을 읽는다.
 * 한국어 음성이 없으면 짧은 알림음을 내고 koreanVoice를 false로 알린다 (PRD #31).
 */
export function useSpeakerTest() {
  const [playing, setPlaying] = useState(false);
  /** null: 아직 모름 */
  const [koreanVoice, setKoreanVoice] = useState<boolean | null>(null);
  const toneRef = useRef<AudioContext | null>(null);

  const stopAll = useCallback(() => {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    void toneRef.current?.close().catch(() => undefined);
    toneRef.current = null;
  }, []);

  useEffect(() => stopAll, [stopAll]);

  const playTone = useCallback(() => {
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return setPlaying(false);
    const ctx = new Ctx();
    toneRef.current = ctx;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    // 도-미-솔 세 음을 0.25초씩 낸다
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      const at = ctx.currentTime + i * 0.25;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      osc.start(at);
      osc.stop(at + 0.25);
    });
    setTimeout(() => {
      if (toneRef.current === ctx) stopAll();
      setPlaying(false);
    }, 900);
  }, [stopAll]);

  const play = useCallback(async () => {
    stopAll();
    setPlaying(true);
    const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
    const voice = synth ? await findKoreanVoice(synth) : null;
    setKoreanVoice(!!voice);
    if (!synth || !voice) return playTone();

    const utter = new SpeechSynthesisUtterance(SAMPLE);
    utter.voice = voice;
    utter.lang = voice.lang;
    utter.onend = () => setPlaying(false);
    utter.onerror = () => setPlaying(false);
    synth.speak(utter);
  }, [playTone, stopAll]);

  return { play, playing, koreanVoice };
}
