'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * 카메라·마이크 스트림을 화면 사이에서 함께 쓴다.
 * 장비 점검 화면에서 권한을 받아 만든 스트림을 면접 화면이 그대로 이어 쓴다 (녹화·받아쓰기도 이 스트림을 쓴다).
 *
 * MediaStream은 sessionStorage에 넣을 수 없어서 InterviewContext와 따로 둔다.
 * 새로고침하면 스트림이 사라지므로 면접 화면은 스트림이 없으면 장비 점검으로 돌려보낸다.
 */
export type MediaStatus = 'idle' | 'requesting' | 'granted' | 'error';

interface MediaContextValue {
  stream: MediaStream | null;
  status: MediaStatus;
  /** status가 'error'일 때 사용자에게 보여 줄 문구 */
  error: string | null;
  /** 카메라·마이크 권한을 요청하고 스트림을 연다. 이미 열려 있으면 그대로 쓴다. */
  request: () => Promise<void>;
  /** 스트림의 모든 트랙을 멈춘다 (카메라 불이 꺼진다). */
  stop: () => void;
}

const MediaContext = createContext<MediaContextValue | null>(null);

const CONSTRAINTS: MediaStreamConstraints = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
  audio: { echoCancellation: true, noiseSuppression: true },
};

/** getUserMedia 오류를 사용자 문구로 바꾼다. 자세한 안내는 #31(권한 거부·장치 없음 안내)에서 한다. */
function toMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return '카메라·마이크 권한이 거부됐어요. 주소창 왼쪽의 사이트 설정에서 허용한 뒤 다시 시도해 주세요.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return '카메라나 마이크를 찾지 못했어요. 장치가 연결되어 있는지 확인해 주세요.';
    case 'NotReadableError':
    case 'AbortError':
      return '다른 프로그램이 카메라나 마이크를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.';
    default:
      return '카메라·마이크를 켜지 못했어요. 다시 시도해 주세요.';
  }
}

export function MediaProvider({ children }: { children: ReactNode }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<MediaStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  // 콜백과 정리 함수가 최신 스트림을 보도록 ref에도 둔다
  const streamRef = useRef<MediaStream | null>(null);
  const pendingRef = useRef(false);

  const request = useCallback(async () => {
    const current = streamRef.current;
    if (current && current.getTracks().every((t) => t.readyState === 'live')) {
      setStatus('granted');
      return;
    }
    if (pendingRef.current) return; // 버튼을 여러 번 눌러도 요청은 한 번만
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setError('이 브라우저에서는 카메라·마이크를 쓸 수 없어요. Chrome 최신 버전에서 열어 주세요.');
      return;
    }

    pendingRef.current = true;
    setStatus('requesting');
    setError(null);
    try {
      const next = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
      streamRef.current = next;
      setStream(next);
      setStatus('granted');
    } catch (err) {
      setStatus('error');
      setError(toMessage(err));
    } finally {
      pendingRef.current = false;
    }
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setStatus('idle');
    setError(null);
  }, []);

  // 앱이 내려갈 때 카메라를 끈다
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  return (
    <MediaContext.Provider value={{ stream, status, error, request, stop }}>
      {children}
    </MediaContext.Provider>
  );
}

export function useMedia(): MediaContextValue {
  const ctx = useContext(MediaContext);
  if (!ctx) throw new Error('useMedia는 MediaProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
