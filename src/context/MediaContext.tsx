'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * 카메라·마이크 스트림을 화면 사이에서 함께 쓴다.
 * 장비 점검 화면에서 켠 스트림을 면접 화면이 그대로 이어 쓴다 (녹화·받아쓰기도 이 스트림을 쓴다).
 *
 * 카메라와 마이크는 따로 켜고 끈다. 끄면 트랙을 멈추므로 카메라 불도 꺼진다.
 * 켜고 끌 때마다 켜진 트랙만 담은 새 MediaStream을 만들어 화면이 다시 그리게 한다.
 *
 * MediaStream은 sessionStorage에 넣을 수 없어서 InterviewContext와 따로 둔다.
 * 새로고침하면 스트림이 사라지므로 면접 화면은 스트림이 없으면 장비 점검으로 돌려보낸다.
 */
export type DeviceState = 'off' | 'requesting' | 'on';
type Kind = 'video' | 'audio';

interface MediaContextValue {
  /** 켜진 트랙만 담은 스트림. 둘 다 꺼져 있으면 null */
  stream: MediaStream | null;
  camera: DeviceState;
  mic: DeviceState;
  /** 카메라와 마이크가 모두 켜졌는지. 면접은 이때만 시작한다 */
  allOn: boolean;
  /** 마지막으로 켜지 못한 이유 (사용자에게 보여 줄 문구) */
  error: string | null;
  toggleCamera: () => Promise<void>;
  toggleMic: () => Promise<void>;
  /** 카메라와 마이크를 모두 끈다 */
  stop: () => void;
}

const MediaContext = createContext<MediaContextValue | null>(null);

const CONSTRAINTS: Record<Kind, MediaTrackConstraints> = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
  audio: { echoCancellation: true, noiseSuppression: true },
};

const DEVICE_NAME: Record<Kind, string> = { video: '카메라', audio: '마이크' };

/** getUserMedia 오류를 사용자 문구로 바꾼다. 자세한 안내는 #31(권한 거부·장치 없음 안내)에서 한다. */
function toMessage(err: unknown, kind: Kind): string {
  const device = DEVICE_NAME[kind];
  const name = err instanceof DOMException ? err.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return `${device} 권한이 거부됐어요. 주소창 왼쪽의 사이트 설정에서 허용한 뒤 다시 시도해 주세요.`;
    case 'NotFoundError':
    case 'OverconstrainedError':
      return `${device}를 찾지 못했어요. 장치가 연결되어 있는지 확인해 주세요.`;
    case 'NotReadableError':
    case 'AbortError':
      return `다른 프로그램이 ${device}를 쓰고 있어요. 그 프로그램을 닫고 다시 시도해 주세요.`;
    default:
      return `${device}를 켜지 못했어요. 다시 시도해 주세요.`;
  }
}

export function MediaProvider({ children }: { children: ReactNode }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camera, setCamera] = useState<DeviceState>('off');
  const [mic, setMic] = useState<DeviceState>('off');
  const [error, setError] = useState<string | null>(null);
  // 콜백과 정리 함수가 최신 트랙을 보도록 ref에 둔다
  const tracksRef = useRef<Record<Kind, MediaStreamTrack | null>>({ video: null, audio: null });
  const pendingRef = useRef<Record<Kind, boolean>>({ video: false, audio: false });

  /** 지금 켜진 트랙으로 화면 상태를 맞춘다 */
  const publish = useCallback(() => {
    const { video, audio } = tracksRef.current;
    const live = [video, audio].filter((t): t is MediaStreamTrack => t !== null);
    setStream(live.length > 0 ? new MediaStream(live) : null);
    setCamera(video ? 'on' : 'off');
    setMic(audio ? 'on' : 'off');
  }, []);

  const turnOff = useCallback(
    (kind: Kind) => {
      tracksRef.current[kind]?.stop();
      tracksRef.current[kind] = null;
      publish();
    },
    [publish],
  );

  const turnOn = useCallback(
    async (kind: Kind) => {
      if (tracksRef.current[kind] || pendingRef.current[kind]) return; // 여러 번 눌러도 요청은 한 번만
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('이 브라우저에서는 카메라·마이크를 쓸 수 없어요. Chrome 최신 버전에서 열어 주세요.');
        return;
      }

      pendingRef.current[kind] = true;
      (kind === 'video' ? setCamera : setMic)('requesting');
      setError(null);
      try {
        const media = await navigator.mediaDevices.getUserMedia({ [kind]: CONSTRAINTS[kind] });
        const track = media.getTracks()[0];
        // 장치를 뽑는 등으로 트랙이 끝나면 꺼진 상태로 바꾼다
        track.addEventListener('ended', () => {
          if (tracksRef.current[kind] !== track) return;
          tracksRef.current[kind] = null;
          publish();
        });
        tracksRef.current[kind] = track;
      } catch (err) {
        setError(toMessage(err, kind));
      } finally {
        pendingRef.current[kind] = false;
        publish();
      }
    },
    [publish],
  );

  const toggle = useCallback(
    (kind: Kind) => (tracksRef.current[kind] ? Promise.resolve(turnOff(kind)) : turnOn(kind)),
    [turnOff, turnOn],
  );
  const toggleCamera = useCallback(() => toggle('video'), [toggle]);
  const toggleMic = useCallback(() => toggle('audio'), [toggle]);

  const stop = useCallback(() => {
    turnOff('video');
    turnOff('audio');
    setError(null);
  }, [turnOff]);

  // 앱이 내려갈 때 카메라·마이크를 끈다
  useEffect(
    () => () => {
      tracksRef.current.video?.stop();
      tracksRef.current.audio?.stop();
    },
    [],
  );

  return (
    <MediaContext.Provider
      value={{
        stream,
        camera,
        mic,
        allOn: camera === 'on' && mic === 'on',
        error,
        toggleCamera,
        toggleMic,
        stop,
      }}
    >
      {children}
    </MediaContext.Provider>
  );
}

export function useMedia(): MediaContextValue {
  const ctx = useContext(MediaContext);
  if (!ctx) throw new Error('useMedia는 MediaProvider 안에서만 쓸 수 있습니다.');
  return ctx;
}
