/**
 * Azure 음성으로 면접관 문장을 읽는다. 브라우저 전용.
 *
 * 서버(`/api/tts`)에서 mp3를 받아 audio 요소로 재생한다. 진짜 키는 브라우저에 오지 않는다.
 * 재생하는 소리를 Web Audio로도 흘려 크기를 잰다 (아바타 입 모양).
 */
import type { VoiceTone } from '@/lib/realtimeVoice';
import { fetchTtsAudio } from '@/services/api';

export class AzureVoice {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private abort: AbortController | null = null;
  private finish: (() => void) | null = null;
  private url: string | null = null;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
  }

  /**
   * 소리 크기를 재는 연결. 처음 읽을 때 한 번 만든다.
   * 연결한 뒤에는 소리가 Web Audio를 거쳐 나가므로, Web Audio가 실제로 돌 때만 연결한다
   * (브라우저가 자동 재생을 막아 멈춰 있으면 소리까지 안 나게 되므로 이번에는 연결하지 않는다)
   */
  private async connectMeter() {
    if (this.analyser || typeof AudioContext === 'undefined') return;
    try {
      const ctx = this.ctx ?? new AudioContext();
      this.ctx = ctx;
      if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
      if (ctx.state !== 'running') return;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      // audio 요소의 소리는 이제 이 연결을 거쳐 스피커로 나간다
      ctx.createMediaElementSource(this.audio).connect(analyser);
      analyser.connect(ctx.destination);
      this.analyser = analyser;
      this.buf = new Float32Array(analyser.fftSize);
    } catch {
      // 크기를 못 재도 소리는 audio 요소로 그대로 난다
    }
  }

  /** 문장을 읽고, 다 읽으면 끝나는 Promise. 받거나 재생하지 못하면 reject */
  async speak(text: string, tone: VoiceTone = 'calm'): Promise<void> {
    this.cancel();
    const abort = new AbortController();
    this.abort = abort;
    let blob: Blob;
    try {
      blob = await fetchTtsAudio(text, tone, abort.signal);
    } catch (err) {
      if (abort.signal.aborted) return; // 받는 사이 멈췄다 (실패가 아님)
      throw err;
    }
    if (abort.signal.aborted) return;

    await this.connectMeter();
    if (this.ctx?.state === 'suspended') await this.ctx.resume().catch(() => undefined);
    if (abort.signal.aborted) return;
    this.releaseUrl();
    this.url = URL.createObjectURL(blob);
    this.audio.src = this.url;

    return new Promise<void>((resolve, reject) => {
      const done = (err?: Error) => {
        this.audio.onended = null;
        this.audio.onerror = null;
        if (this.finish === finish) this.finish = null;
        if (err) reject(err);
        else resolve();
      };
      const finish = () => done();
      this.finish = finish;
      this.audio.onended = () => done();
      this.audio.onerror = () => done(new Error('음성을 재생하지 못했어요'));
      this.audio.play().catch((err: Error) => done(err));
    });
  }

  /** 지금 소리 크기 0~1 */
  level(): number {
    if (!this.analyser || !this.buf || this.audio.paused) return 0;
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    const rms = Math.sqrt(sum / this.buf.length);
    return Math.min(1, Math.max(0, (rms - 0.008) * 9));
  }

  /** 받거나 읽던 문장을 멈춘다. 멈춘 문장의 Promise는 정상 종료로 끝난다 */
  cancel() {
    this.abort?.abort();
    this.abort = null;
    this.audio.pause();
    this.finish?.();
  }

  close() {
    this.cancel();
    this.releaseUrl();
    this.audio.removeAttribute('src');
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.analyser = null;
  }

  private releaseUrl() {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
  }
}
