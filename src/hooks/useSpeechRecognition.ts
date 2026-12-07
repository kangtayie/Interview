'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranscriptSegment } from '@/types';

/**
 * Chrome 음성 인식(Web Speech API)으로 답변을 실시간 받아쓴다 (PRD #15).
 *
 * - 한국어(ko-KR), 연속 인식, 중간 결과를 켠다.
 * - 확정된 문장마다 답변 시작부터의 시각(startMs·endMs)을 남긴다. 말하기 지표(#16)에 쓴다.
 *   Web Speech API는 단어별 시각을 주지 않아서, 확정 문장 단위로 기록한다.
 * - Chrome은 말이 끊기거나 일정 시간이 지나면 인식을 스스로 멈춘다. 답변 중이면 다시 켠다.
 * - Chrome 음성 인식은 소리를 Google 서버로 보내 글로 바꾼다. 화면에 이를 알려야 한다.
 */

// lib.dom에 생성자 타입이 없어서 쓰는 만큼만 적는다
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: RecognitionAlternative;
}
interface RecognitionResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: RecognitionResult };
}
interface RecognitionErrorEvent {
  readonly error: string;
}
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognizerConstructor = new () => Recognizer;

function getRecognizer(): RecognizerConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognizerConstructor;
    webkitSpeechRecognition?: RecognizerConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** 멈춘 뒤 마지막 확정 결과를 기다리는 최대 시간 */
const STOP_TIMEOUT_MS = 1500;
/** 'network' 오류는 잠깐 끊긴 경우가 많아 이만큼 다시 붙어 본다. 결과를 하나라도 받으면 횟수를 처음부터 센다 */
const NETWORK_RETRIES = 3;
/** 다시 붙기 전에 기다리는 시간. 시도마다 늘린다 (1초, 2초, 3초) */
const NETWORK_RETRY_MS = 1000;

/**
 * Chrome 말고 Chromium 기반 브라우저(웨일·브레이브·아크·오페라 등)는 같은 API가 있어도
 * Google 음성 서버를 쓰지 못해 'network' 오류만 낸다. Edge는 자체 서버로 받아쓴다.
 */
function isGoogleChromeOrEdge(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent;
  if ((navigator as unknown as { brave?: unknown }).brave) return false;
  if (/Edg\//.test(ua)) return true;
  return /Chrome\//.test(ua) && !/(Whale|OPR|SamsungBrowser|YaBrowser|Vivaldi|Arc)\//.test(ua);
}

function networkMessage(): string {
  return isGoogleChromeOrEdge()
    ? '받아쓰기 서버에 연결하지 못해 멈췄어요. 인터넷 연결이나 VPN·회사망 차단을 확인해 주세요. 이번 답변은 직접 입력하고, 다음 답변에서 다시 받아 적어요.'
    : '이 브라우저는 받아쓰기 서버를 쓸 수 없어요. Chrome에서 열면 말한 내용을 받아 적어요. 지금은 답변을 직접 입력해 주세요.';
}

/** 인식을 이어 갈 수 없는 오류의 안내 문구. 목록에 없는 오류(no-speech 등)는 다시 켜서 이어 간다. */
const FATAL_ERRORS: Record<string, string> = {
  'not-allowed': '마이크 권한이 없어 받아쓰기를 할 수 없어요. 답변을 직접 입력해 주세요.',
  'service-not-allowed': '이 브라우저에서 받아쓰기를 쓸 수 없어요. 답변을 직접 입력해 주세요.',
  'audio-capture': '마이크를 찾지 못해 받아쓰기를 멈췄어요. 답변을 직접 입력해 주세요.',
  'language-not-supported': '한국어 받아쓰기를 쓸 수 없어요. 답변을 직접 입력해 주세요.',
};

export interface SpeechRecognitionControls {
  /** 이 브라우저가 받아쓰기를 지원하는지 */
  supported: boolean;
  listening: boolean;
  /** 아직 확정되지 않은 중간 결과 */
  interim: string;
  error: string | null;
  /** 받아쓰기를 시작한다. 문장이 확정될 때마다 onFinal을 부른다. */
  start: (onFinal: (text: string) => void) => void;
  /** 받아쓰기를 멈추고, 마지막 확정 결과까지 받은 뒤 이번 답변의 구간 목록을 돌려준다. */
  stop: () => Promise<TranscriptSegment[]>;
}

export function useSpeechRecognition(): SpeechRecognitionControls {
  const [supported] = useState(() => getRecognizer() !== null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognizerRef = useRef<Recognizer | null>(null);
  /** 답변 중이라 인식이 멈추면 다시 켜야 하는지 */
  const wantedRef = useRef(false);
  const startedAtRef = useRef(0);
  const segmentsRef = useRef<TranscriptSegment[]>([]);
  const onFinalRef = useRef<(text: string) => void>(() => {});
  const onStoppedRef = useRef<(() => void) | null>(null);
  /** 이어서 난 'network' 오류 횟수 */
  const networkFailsRef = useRef(0);
  /** 'network' 오류 뒤 다시 켜기를 기다리는 타이머 */
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const elapsedMs = () => Math.max(0, Math.round(performance.now() - startedAtRef.current));

  /** 인식기를 만들어 켠다. Chrome이 스스로 멈추면 답변이 끝날 때까지 다시 켠다. */
  const openRecognizer = useCallback(() => {
    const Ctor = getRecognizer();
    if (!Ctor) return;
    const recognizer = new Ctor();
    recognizer.lang = 'ko-KR';
    recognizer.continuous = true;
    recognizer.interimResults = true;

    // 결과 번호별로 처음 들린 시각. 결과 번호는 다시 켤 때마다 0부터 센다
    const firstHeard = new Map<number, number>();

    recognizer.onresult = (e) => {
      networkFailsRef.current = 0; // 서버와 다시 이어졌다
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const text = result[0]?.transcript ?? '';
        if (!firstHeard.has(i)) firstHeard.set(i, elapsedMs());
        if (result.isFinal) {
          const trimmed = text.trim();
          if (trimmed) {
            segmentsRef.current.push({ text: trimmed, startMs: firstHeard.get(i)!, endMs: elapsedMs() });
            onFinalRef.current(trimmed);
          }
        } else {
          pending += text;
        }
      }
      setInterim(pending.trim());
    };

    recognizer.onerror = (e) => {
      if (e.error === 'network') {
        networkFailsRef.current += 1;
        // 잠깐 끊긴 것일 수 있으니 onend에서 조금 기다렸다 다시 켠다
        if (networkFailsRef.current <= NETWORK_RETRIES) return;
        wantedRef.current = false;
        setError(networkMessage());
        return;
      }
      const message = FATAL_ERRORS[e.error];
      if (!message) return; // no-speech·aborted 등은 onend에서 다시 켠다
      wantedRef.current = false;
      setError(message);
    };

    const fail = () => {
      wantedRef.current = false;
      recognizerRef.current = null;
      setListening(false);
      setError('받아쓰기를 시작하지 못했어요. 답변을 직접 입력해 주세요.');
    };

    recognizer.onend = () => {
      if (recognizerRef.current !== recognizer) return;
      setInterim('');
      if (wantedRef.current) {
        firstHeard.clear();
        const restart = () => {
          retryTimerRef.current = null;
          if (recognizerRef.current !== recognizer || !wantedRef.current) return;
          try {
            recognizer.start();
          } catch {
            fail();
          }
        };
        const fails = networkFailsRef.current;
        if (fails > 0) retryTimerRef.current = setTimeout(restart, NETWORK_RETRY_MS * fails);
        else restart();
        return;
      }
      recognizerRef.current = null;
      setListening(false);
      onStoppedRef.current?.();
      onStoppedRef.current = null;
    };

    recognizerRef.current = recognizer;
    try {
      recognizer.start();
    } catch {
      fail();
    }
  }, []);

  const start = useCallback(
    (onFinal: (text: string) => void) => {
      if (!getRecognizer()) return;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
      recognizerRef.current?.abort();
      recognizerRef.current = null;
      onFinalRef.current = onFinal;
      segmentsRef.current = [];
      networkFailsRef.current = 0;
      startedAtRef.current = performance.now();
      wantedRef.current = true;
      setError(null);
      setInterim('');
      setListening(true);
      openRecognizer();
    },
    [openRecognizer],
  );

  const stop = useCallback(() => {
    wantedRef.current = false;
    const recognizer = recognizerRef.current;
    if (!recognizer) return Promise.resolve([...segmentsRef.current]);
    if (retryTimerRef.current) {
      // 다시 붙기를 기다리던 중이면 인식기는 이미 멈춰 있다
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
      recognizerRef.current = null;
      setListening(false);
      setInterim('');
      return Promise.resolve([...segmentsRef.current]);
    }

    return new Promise<TranscriptSegment[]>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        resolve([...segmentsRef.current]);
      };
      // 끝 소식이 오지 않아도 오래 기다리지 않는다
      const timer = setTimeout(() => {
        onStoppedRef.current = null;
        recognizer.abort();
        recognizerRef.current = null;
        setListening(false);
        setInterim('');
        done();
      }, STOP_TIMEOUT_MS);
      onStoppedRef.current = done;
      recognizer.stop(); // 남은 소리를 마저 확정한 뒤 onend가 온다
    });
  }, []);

  // 화면을 떠나면 인식을 끈다
  useEffect(
    () => () => {
      wantedRef.current = false;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      recognizerRef.current?.abort();
      recognizerRef.current = null;
    },
    [],
  );

  return { supported, listening, interim, error, start, stop };
}
