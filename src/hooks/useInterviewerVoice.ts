'use client';

import { useEffect, useState } from 'react';
import { AzureVoice } from '@/lib/azureVoice';
import { findKoreanVoice } from '@/lib/koreanVoice';
import { LipSyncTrack, REST_POSE, type MouthPose } from '@/lib/lipSync';
import { RealtimeVoice, type VoiceTone } from '@/lib/realtimeVoice';
import { getRealtimeToken, isTtsAvailable, TtsUnavailableError } from '@/services/api';

/**
 * 면접관 목소리 (#11, #17, #33).
 *
 * 1순위: Azure 음성 (서버에 AZURE_SPEECH_KEY가 있을 때. 무료 등급, 여성 '선희')
 * 2순위: OpenAI Realtime 음성 (AI_MODE=live이고 서버에 OpenAI 키가 있을 때)
 * 3순위: 브라우저 한국어 음성 (speechSynthesis)
 * 4순위: 소리 없이 글로만 (한국어 음성이 없을 때)
 *
 * speak()는 다 읽으면 끝나는 Promise를 돌려준다. cancel()로 멈추면 바로 끝난다.
 * Azure·Realtime이 실패하면 그 문장부터 브라우저 음성으로 넘어간다.
 * (Azure는 한 문장만 실패하면 다음 문장에 다시 시도하고, 이달 한도를 다 썼거나 키가 틀리면 이번 면접 동안 쓰지 않는다)
 *
 * pose()는 지금의 입 모양을 알려 준다 (면접관 아바타). 읽는 문장의 글자마다 모음·받침으로 모양을 정하고,
 * Azure·AI 음성은 실제 소리가 나는 동안만 다음 글자로 넘어가 소리와 박자를 맞춘다.
 * 브라우저 음성은 소리를 잴 수 없어 말하기 시작한 뒤 일정한 속도로 넘어간다 (단어 경계 신호가 오면 맞춘다).
 */

/** 보통 빠르기(1배)로 읽을 때 초당 음절 수. 브라우저 음성·음성 없음은 말을 시작한 뒤 이 빠르기로 넘어간다 */
const CLOCK_RATE = 5.8;
/** 보통 빠르기(1배)의 AI 음성이 소리를 내는 동안 초당 음절 수 */
const AUDIO_RATE = 6.5;
/** AI 음성(Realtime) 빠르기. 서버 REALTIME_SPEED와 맞춘다 */
const REALTIME_RATE = 1.3;
/** Azure 음성 빠르기. 서버 azureSpeech의 PROSODY와 맞춘다 */
const AZURE_RATE: Record<VoiceTone, number> = { calm: 1.3, firm: 1.4 };

/** rate: 초당 음절 수 */
type Lip = { track: LipSyncTrack; pos: number; byAudio: boolean; rate: number };
export type VoiceEngine = 'connecting' | 'azure' | 'realtime' | 'browser' | 'none';

class VoiceController {
  engine: VoiceEngine = 'connecting';
  private rt: RealtimeVoice | null = null;
  private azure: AzureVoice | null = null;
  private ready: Promise<void> | null = null;
  private generation = 0;
  private browserVoice: SpeechSynthesisVoice | null = null;
  private lip: Lip | null = null;
  private lastPoseAt = 0;
  private meter: { ctx: AudioContext; analyser: AnalyserNode; stream: MediaStream; buf: Float32Array<ArrayBuffer> } | null =
    null;

  constructor(private onEngine: (engine: VoiceEngine) => void) {}

  /** 미리 연결해 두면 첫 질문이 늦지 않다 */
  prepare(): Promise<void> {
    if (!this.ready) this.ready = this.connect(++this.generation);
    return this.ready;
  }

  private async connect(gen: number) {
    if (await isTtsAvailable()) {
      if (gen !== this.generation) return;
      this.azure = new AzureVoice();
      return this.setEngine('azure');
    }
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
    await this.findBrowserVoice();
    this.setEngine(this.browserVoice ? 'browser' : 'none');
  }

  private async findBrowserVoice() {
    const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
    this.browserVoice = synth ? await findKoreanVoice(synth) : null;
  }

  private setEngine(engine: VoiceEngine) {
    this.engine = engine;
    this.onEngine(engine);
  }

  async speak(text: string, tone: VoiceTone = 'calm'): Promise<void> {
    await this.prepare();
    let azureFailed = false;
    if (this.engine === 'azure' && this.azure) {
      const lip: Lip = { track: new LipSyncTrack(text), pos: 0, byAudio: true, rate: AUDIO_RATE * AZURE_RATE[tone] };
      this.lip = lip;
      try {
        return await this.azure.speak(text, tone);
      } catch (err) {
        if (this.lip !== lip) return; // 그사이 멈췄다
        if (err instanceof TtsUnavailableError) {
          console.warn('[voice] Azure 음성을 더 쓸 수 없어 브라우저 음성으로 읽어요', err.message);
          this.azure.close();
          this.azure = null;
          await this.useBrowser();
        } else {
          console.warn('[voice] Azure 음성 실패, 이번 문장만 브라우저 음성으로 읽어요', err);
          azureFailed = true;
        }
      } finally {
        if (this.lip === lip) this.lip = null;
      }
    }
    if (azureFailed) {
      if (!this.browserVoice) await this.findBrowserVoice();
      return this.speakWithBrowser(text, tone);
    }
    if (this.engine === 'realtime' && this.rt?.alive) {
      this.lip = { track: new LipSyncTrack(text), pos: 0, byAudio: true, rate: AUDIO_RATE * REALTIME_RATE };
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
    this.lip = null;
    if (this.engine === 'browser') return this.speakWithBrowser(text, tone);
    // 음성이 없으면 글이 뜨는 동안 입만 움직인다 (화면이 다음 단계로 넘어가며 cancel()로 멈춘다)
    if (this.engine === 'none') this.lip = { track: new LipSyncTrack(text), pos: 0, byAudio: false, rate: CLOCK_RATE };
  }

  private speakWithBrowser(text: string, tone: VoiceTone): Promise<void> | undefined {
    if (this.browserVoice) {
      const track = new LipSyncTrack(text);
      return speakBrowser(text, this.browserVoice, tone, {
        onStart: (rate) => {
          this.lip = { track, pos: 0, byAudio: false, rate: CLOCK_RATE * rate };
        },
        onBoundary: (charIndex) => {
          // 단어 경계 신호를 주는 음성이면 그 자리로 맞춘다
          if (this.lip?.track === track) this.lip.pos = track.posOfChar(charIndex);
        },
        onEnd: () => {
          if (this.lip?.track === track) this.lip = null;
        },
      });
    }
  }

  /** 지금 입 모양. 화면을 그릴 때마다 부른다 */
  pose(): MouthPose {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastPoseAt) / 1000);
    this.lastPoseAt = now;
    const lip = this.lip;
    if (!lip) return REST_POSE;
    if (!lip.byAudio) {
      lip.pos += dt * lip.rate;
      return lip.track.poseAt(lip.pos);
    }
    const level = this.audioLevel();
    // 소리가 날 때만 다음 글자로 간다. 작은 소리는 입도 작게
    if (level < 0.08) return REST_POSE;
    lip.pos += dt * lip.rate;
    const pose = lip.track.poseAt(Math.min(lip.pos, lip.track.length - 0.5));
    return { open: pose.open * Math.min(1, 0.4 + level), width: pose.width };
  }

  /** Azure·AI 음성 소리 크기 0~1 */
  private audioLevel(): number {
    if (this.engine === 'azure') return this.azure?.level() ?? 0;
    const stream = this.engine === 'realtime' ? this.rt?.stream : null;
    const meter = stream ? this.getMeter(stream) : null;
    if (!meter) return 0;
    meter.analyser.getFloatTimeDomainData(meter.buf);
    let sum = 0;
    for (const v of meter.buf) sum += v * v;
    const rms = Math.sqrt(sum / meter.buf.length);
    // 말소리 크기(대략 0.01~0.15)를 0~1로 펼친다
    return Math.min(1, Math.max(0, (rms - 0.008) * 9));
  }

  private getMeter(stream: MediaStream) {
    if (this.meter?.stream === stream) {
      if (this.meter.ctx.state === 'suspended') void this.meter.ctx.resume().catch(() => undefined);
      return this.meter;
    }
    this.closeMeter();
    if (typeof AudioContext === 'undefined' || stream.getAudioTracks().length === 0) return null;
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      // 소리는 audio 요소가 내고, 여기서는 크기만 잰다 (스피커에 연결하지 않음)
      ctx.createMediaStreamSource(stream).connect(analyser);
      this.meter = { ctx, analyser, stream, buf: new Float32Array(analyser.fftSize) };
      return this.meter;
    } catch {
      return null;
    }
  }

  private closeMeter() {
    void this.meter?.ctx.close().catch(() => undefined);
    this.meter = null;
  }

  cancel() {
    this.lip = null;
    this.azure?.cancel();
    this.rt?.cancel();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  close() {
    this.generation += 1;
    this.ready = null;
    this.cancel();
    this.rt?.close();
    this.rt = null;
    this.azure?.close();
    this.azure = null;
    this.closeMeter();
  }
}

/** 브라우저 음성 속도. AI 음성(REALTIME_SPEED)과 같이 1.3배로 읽는다 */
const BROWSER_RATE = 1.3;

function speakBrowser(
  text: string,
  voice: SpeechSynthesisVoice,
  tone: VoiceTone,
  on: { onStart: (rate: number) => void; onBoundary: (charIndex: number) => void; onEnd: () => void },
): Promise<void> {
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
    utter.onstart = () => on.onStart(utter.rate);
    utter.onboundary = (e) => on.onBoundary(e.charIndex);
    utter.onend = () => {
      on.onEnd();
      resolve();
    };
    utter.onerror = () => {
      on.onEnd();
      resolve();
    };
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
  azure: 'AI 음성',
  realtime: 'AI 음성',
  browser: '브라우저 음성',
  none: '음성 없음 · 글로 보여 드려요',
};
