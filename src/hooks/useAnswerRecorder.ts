'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 답변 영상 녹화 (#14). 답변 시작~완료 구간을 MediaRecorder로 녹화해 Blob 하나로 돌려준다.
 *
 * - 장비 점검에서 연 카메라·마이크 스트림을 그대로 쓴다 (새로 권한을 묻지 않는다).
 * - 영상은 약 1Mbps로 녹화한다. 브라우저 기본값(2.5~10Mbps)이면 면접 한 번이 수백 MB가 될 수 있다.
 * - 영상은 서버로 보내지 않는다. 저장은 부르는 쪽이 IndexedDB에 한다.
 */
const VIDEO_BPS = 1_000_000;
const AUDIO_BPS = 64_000;
/** 이 간격마다 조각을 받아 둔다. 녹화 중 탭이 닫혀도 그때까지의 조각은 메모리에 있다 */
const TIMESLICE_MS = 1000;

/** 앞에 있을수록 먼저 쓴다. mp4는 윈도·맥 기본 플레이어에서 바로 열려서 먼저 고른다 */
const VIDEO_TYPES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];
const AUDIO_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];

function pickMimeType(hasVideo: boolean): string {
  if (typeof MediaRecorder === 'undefined') return '';
  return (hasVideo ? VIDEO_TYPES : AUDIO_TYPES).find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

/** 내려받을 때 붙일 확장자 */
export const extensionFor = (mimeType: string) => (mimeType.includes('mp4') ? 'mp4' : 'webm');

export function useAnswerRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  /** 녹화를 시작하지 못한 이유. 녹화가 안 돼도 면접은 계속한다 */
  const [error, setError] = useState<string | null>(null);
  const supported = typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined';

  const start = useCallback((stream: MediaStream) => {
    if (recorderRef.current?.state === 'recording') return;
    if (typeof MediaRecorder === 'undefined') {
      setError('이 브라우저는 영상 녹화를 지원하지 않아요. 답변 글은 그대로 남아요.');
      return;
    }
    // 끝난 트랙(카메라를 뺀 경우 등)은 빼고 녹화한다
    const live = new MediaStream(stream.getTracks().filter((t) => t.readyState === 'live'));
    if (live.getAudioTracks().length === 0 && live.getVideoTracks().length === 0) {
      setError('카메라와 마이크가 꺼져 있어 녹화하지 못했어요.');
      return;
    }
    const hasVideo = live.getVideoTracks().length > 0;
    const mimeType = pickMimeType(hasVideo);
    try {
      const recorder = new MediaRecorder(live, {
        ...(mimeType ? { mimeType } : {}),
        ...(hasVideo ? { videoBitsPerSecond: VIDEO_BPS } : {}),
        audioBitsPerSecond: AUDIO_BPS,
      });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start(TIMESLICE_MS);
      recorderRef.current = recorder;
      setRecording(true);
      setError(null);
    } catch {
      setError('녹화를 시작하지 못했어요. 답변 글은 그대로 남아요.');
    }
  }, []);

  /** 녹화를 멈추고 영상을 돌려준다. 녹화하지 않았으면 null */
  const stop = useCallback((): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    setRecording(false);
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null);
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const chunks = chunksRef.current;
        chunksRef.current = [];
        resolve(chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0].type }) : null);
      };
      recorder.onerror = () => resolve(null);
      recorder.stop();
    });
  }, []);

  // 화면을 떠나면 녹화를 버린다
  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    },
    [],
  );

  return { start, stop, recording, error, supported };
}
