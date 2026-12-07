'use client';

import { useEffect, useState } from 'react';
import { findKoreanVoice } from '@/lib/koreanVoice';
import { RealtimeVoice, type VoiceTone } from '@/lib/realtimeVoice';
import { getRealtimeToken } from '@/services/api';

/**
 * 면접관 목소리 (#11, #17, #33).
 *
 * 1순위: OpenAI Realtime 음성 (AI_MODE=live이고 서버에 키가 있을 때)
 * 2순위: 브라우저 한국어 음성 (speechSynthesis)
 * 3순위: 소리 없이 글로만 (한국어 음성이 없을 때)
 *
 * speak()는 다 읽으면 끝나는 Promise를 돌려준다. cancel()로 멈추면 바로 끝난다.
 * Realtime 연결이 끊기거나 소리가 나지 않으면 그 문장부터 브라우저 음성으로 넘어간다.
 */
export type VoiceEngine = 'connecting' | 'realtime' | 'browser' | 'none';

class VoiceController {
  engine: VoiceEngine = 'connecting';
  private rt: RealtimeVoice | null = null;
  private ready: Promise<void> | null = null;
  private generation = 0;
  private browserVoice: SpeechSynthesisVoice | null = null;

  constructor(private onEngine: (engine: VoiceEngine) => void) {}

  /** 미리 연결해 두면 첫 질문이 늦지 않다 */
  prepare(): Promise<void> {
    if (!this.ready) this.ready = this.connect(++this.generation);
    return this.ready;
  }

  private async connect(gen: number) {
    const token = await getRealtimeToken();
    if (token && gen === this.generation) {
      try {
        const rt = await RealtimeVoice.connect(token.value);
        if (gen !== this.generation) return rt.close(); // 그사이 닫혔다
        this.rt = rt;
        return this.setEngine('realtime');
      } catch (err) {
        console.warn('[voice] Realtime 연결 실패, 브라우저 음성으로 읽어요', err);
      }
    }
    if (gen === this.generation) await this.useBrowser();
  }

  private async useBrowser() {
    const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
    this.browserVoice = synth ? await findKoreanVoice(synth) : null;
    this.setEngine(this.browserVoice ? 'browser' : 'none');
  }

  private setEngine(engine: VoiceEngine) {
    this.engine = engine;
    this.onEngine(engine);
  }

  async speak(text: string, tone: VoiceTone = 'calm'): Promise<void> {
    await this.prepare();
    if (this.engine === 'realtime' && this.rt?.alive) {
      try {
        return await this.rt.speak(text, tone);
      } catch (err) {
        console.warn('[voice] AI 음성 실패, 브라우저 음성으로 바꿔요', err);
        this.rt?.close();
        this.rt = null;
        await this.useBrowser();
      }
    } else if (this.engine === 'realtime') {
      this.rt = null;
      await this.useBrowser();
    }
    if (this.engine === 'browser' && this.browserVoice) return speakBrowser(text, this.browserVoice, tone);
  }

  cancel() {
    this.rt?.cancel();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  close() {
    this.generation += 1;
    this.ready = null;
    this.cancel();
    this.rt?.close();
    this.rt = null;
  }
}

/** 브라우저 음성 속도. AI 음성(REALTIME_SPEED)과 같이 1.3배로 읽는다 */
const BROWSER_RATE = 1.3;

function speakBrowser(text: string, voice: SpeechSynthesisVoice, tone: VoiceTone): Promise<void> {
  return new Promise((resolve) => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice;
    utter.lang = voice.lang;
    utter.rate = BROWSER_RATE;
    // 압박형 꼬리질문은 조금 빠르고 낮게
    if (tone === 'firm') {
      utter.rate = BROWSER_RATE * 1.08;
      utter.pitch = 0.9;
    }
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    speechSynthesis.speak(utter);
  });
}

export function useInterviewerVoice() {
  const [engine, setEngine] = useState<VoiceEngine>('connecting');
  const [voice] = useState(() => new VoiceController(setEngine));

  useEffect(() => {
    void voice.prepare();
    return () => voice.close();
  }, [voice]);

  return { voice, engine };
}

export const VOICE_ENGINE_LABELS: Record<VoiceEngine, string> = {
  connecting: '음성 연결 중',
  realtime: 'AI 음성',
  browser: '브라우저 음성',
  none: '음성 없음 · 글로 보여 드려요',
};
