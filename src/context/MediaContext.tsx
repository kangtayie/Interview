'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * 카메라·마이크 스트림을 화면 사이에서 함께 쓴다.
 * 장비 점검 화면에서 켠 스트림을 면접 화면이 그대로 이어 쓴다 (녹화·받아쓰기도 이 스트림을 쓴다).
 *
 * 카메라와 마이크는 따로 켜고 끈다. 끄면 트랙을 멈추므로 카메라 불도 꺼진다.
 * 켜고 끌 때마다 켜진 트랙만 담은 새 MediaStream을 만들어 화면이 다시 그리게 한다.
 * 켜지 못하면 이유(차단·없음·사용 중)를 장치마다 따로 남겨, 화면이 다음 행동을 안내한다 (#31).
 * 장치를 고를 수 있고, 고른 장치는 기억해 다음에 먼저 연다.
 *
 * MediaStream은 sessionStorage에 넣을 수 없어서 InterviewContext와 따로 둔다.
 * 새로고침하면 스트림이 사라지므로 면접 화면은 스트림이 없으면 장비 점검으로 돌려보낸다.
 */
export type DeviceState = 'off' | 'requesting' | 'on';
/**
 * 켜지 못한 이유
 * - denied: 브라우저나 사이트 설정에서 차단됨
 * - missing: 장치를 찾지 못함
 * - busy: 다른 프로그램이 쓰고 있어 열지 못함
 * - failed: 그 밖의 이유
 */
export type DeviceIssue = 'denied' | 'missing' | 'busy' | 'failed';
type Kind = 'video' | 'audio';

export interface DeviceOption {
  deviceId: string;
  label: string;
}

interface MediaContextValue {
  /** 켜진 트랙만 담은 스트림. 둘 다 꺼져 있으면 null */
  stream: MediaStream | null;
  camera: DeviceState;
  mic: DeviceState;
  /** 카메라와 마이크가 모두 켜졌는지. 면접은 이때만 시작한다 */
  allOn: boolean;
  /** 마지막으로 켜지 못한 이유 (사용자에게 보여 줄 문구) */
  error: string | null;
  /** 마지막으로 켜지 못한 이유. 켜지면 null */
  cameraIssue: DeviceIssue | null;
  micIssue: DeviceIssue | null;
  /** 이 브라우저가 카메라·마이크를 쓸 수 있는지 (https나 localhost의 최신 브라우저) */
  supported: boolean;
  /** 고를 수 있는 장치. 권한을 받기 전에는 이름이 비어 있을 수 있다 */
  cameras: DeviceOption[];
  mics: DeviceOption[];
  /** 지금 켜진 트랙의 장치 ID */
  cameraId: string | null;
  micId: string | null;
  toggleCamera: () => Promise<void>;
  toggleMic: () => Promise<void>;
  /** 켜진 카메라나 마이크를 다른 장치로 바꾼다 */
  selectDevice: (kind: 'camera' | 'mic', deviceId: string) => Promise<void>;
  /** 카메라와 마이크를 모두 끈다 */
  stop: () => void;
}

const MediaContext = createContext<MediaContextValue | null>(null);

const CONSTRAINTS: Record<Kind, MediaTrackConstraints> = {
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
  audio: { echoCancellation: true, noiseSuppression: true },
};

const DEVICE_NAME: Record<Kind, string> = { video: '카메라', audio: '마이크' };

/** 마지막으로 고른 장치를 기억해 다음에 켤 때 먼저 연다 */
const PREF_KEY = 'interview.devices.v1';
type DevicePref = Partial<Record<Kind, string>>;

function readPref(): DevicePref {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as DevicePref;
  } catch {
    return {};
  }
}

function writePref(kind: Kind, deviceId: string) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ ...readPref(), [kind]: deviceId }));
  } catch {
    // 저장소를 못 쓰면 기억하지 않는다
  }
}

function isSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

function toOptions(devices: MediaDeviceInfo[], kind: MediaDeviceKind, fallback: string): DeviceOption[] {
  return (
    devices
      // Windows Chrome은 같은 장치를 'communications'로 한 번 더 보여 주므로 뺀다
      .filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'communications')
      .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `${fallback} ${i + 1}` }))
  );
}

/** getUserMedia 오류를 켜지 못한 이유로 바꾼다 */
function toIssue(err: unknown): DeviceIssue {
  switch (err instanceof DOMException ? err.name : '') {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'missing';
    case 'NotReadableError':
    case 'AbortError':
      return 'busy';
    default:
      return 'failed';
  }
}

/** 켜지 못한 이유를 사용자 문구로 바꾼다 */
function toMessage(issue: DeviceIssue, kind: Kind): string {
  const device = DEVICE_NAME[kind];
  switch (issue) {
    case 'denied':
      return `${device} 권한이 거부됐어요. 주소창 왼쪽의 사이트 설정에서 허용한 뒤 다시 켜 주세요.`;
    case 'missing':
      return `${device}를 찾지 못했어요. 장치가 연결되어 있는지 확인해 주세요.`;
    case 'busy':
      return `다른 프로그램이 ${device}를 쓰고 있어요. 그 프로그램을 닫고 다시 켜 주세요.`;
    default:
      return `${device}를 켜지 못했어요. 다시 시도해 주세요.`;
  }
}

export function MediaProvider({ children }: { children: ReactNode }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camera, setCamera] = useState<DeviceState>('off');
  const [mic, setMic] = useState<DeviceState>('off');
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<Record<Kind, DeviceIssue | null>>({ video: null, audio: null });
  const [supported, setSupported] = useState(true);
  const [cameras, setCameras] = useState<DeviceOption[]>([]);
  const [mics, setMics] = useState<DeviceOption[]>([]);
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

  const setIssue = useCallback((kind: Kind, issue: DeviceIssue | null) => {
    setIssues((prev) => (prev[kind] === issue ? prev : { ...prev, [kind]: issue }));
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const devices = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
      setCameras(toOptions(devices, 'videoinput', '카메라'));
      setMics(toOptions(devices, 'audioinput', '마이크'));
    } catch {
      // 목록을 못 받으면 장치 고르기만 숨겨진다
    }
  }, []);

  /** 트랙을 켜진 자리에 둔다. 장치를 뽑는 등으로 트랙이 끝나면 꺼진 상태로 바꾼다 */
  const attach = useCallback(
    (kind: Kind, track: MediaStreamTrack) => {
      track.addEventListener('ended', () => {
        if (tracksRef.current[kind] !== track) return;
        tracksRef.current[kind] = null;
        setIssue(kind, 'missing');
        setError(`${DEVICE_NAME[kind]} 연결이 끊겼어요. 다시 연결한 뒤 켜 주세요.`);
        publish();
      });
      tracksRef.current[kind] = track;
    },
    [publish, setIssue],
  );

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
      if (!isSupported()) {
        setSupported(false);
        setError('이 브라우저에서는 카메라·마이크를 쓸 수 없어요. Chrome 최신 버전에서 열어 주세요.');
        return;
      }

      pendingRef.current[kind] = true;
      (kind === 'video' ? setCamera : setMic)('requesting');
      setError(null);
      try {
        const preferred = readPref()[kind];
        // exact로 고르면 기억한 장치가 빠졌을 때 실패하므로 ideal로 요청한다
        const constraints = preferred ? { ...CONSTRAINTS[kind], deviceId: { ideal: preferred } } : CONSTRAINTS[kind];
        const media = await navigator.mediaDevices.getUserMedia({ [kind]: constraints });
        attach(kind, media.getTracks()[0]);
        setIssue(kind, null);
        void refreshDevices(); // 권한을 받은 뒤에야 장치 이름이 보인다
      } catch (err) {
        const issue = toIssue(err);
        setIssue(kind, issue);
        setError(toMessage(issue, kind));
      } finally {
        pendingRef.current[kind] = false;
        publish();
      }
    },
    [attach, publish, refreshDevices, setIssue],
  );

  const toggle = useCallback(
    (kind: Kind) => (tracksRef.current[kind] ? Promise.resolve(turnOff(kind)) : turnOn(kind)),
    [turnOff, turnOn],
  );
  const toggleCamera = useCallback(() => toggle('video'), [toggle]);
  const toggleMic = useCallback(() => toggle('audio'), [toggle]);

  const selectDevice = useCallback(
    async (device: 'camera' | 'mic', deviceId: string) => {
      const kind: Kind = device === 'camera' ? 'video' : 'audio';
      if (!tracksRef.current[kind] || pendingRef.current[kind]) return;
      pendingRef.current[kind] = true;
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          [kind]: { ...CONSTRAINTS[kind], deviceId: { exact: deviceId } },
        });
        tracksRef.current[kind]?.stop();
        attach(kind, media.getTracks()[0]);
        writePref(kind, deviceId);
        setError(null);
        publish();
      } catch (err) {
        // 고른 장치를 열지 못해도 지금 쓰던 장치는 그대로 둔다
        setError(
          toIssue(err) === 'busy'
            ? '고른 장치를 다른 프로그램이 쓰고 있어요. 그 프로그램을 닫고 다시 골라 주세요.'
            : '고른 장치를 열지 못했어요. 연결을 확인하고 다시 골라 주세요.',
        );
      } finally {
        pendingRef.current[kind] = false;
      }
    },
    [attach, publish],
  );

  const stop = useCallback(() => {
    turnOff('video');
    turnOff('audio');
    setError(null);
  }, [turnOff]);

  // 장치를 꽂거나 빼면 목록을 새로 받는다 (처음 목록은 켤 때 turnOn이 받는다)
  useEffect(() => {
    if (!isSupported()) return;
    const md = navigator.mediaDevices;
    md.addEventListener?.('devicechange', refreshDevices);
    return () => md.removeEventListener?.('devicechange', refreshDevices);
  }, [refreshDevices]);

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
        cameraIssue: issues.video,
        micIssue: issues.audio,
        supported,
        cameras,
        mics,
        cameraId: stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null,
        micId: stream?.getAudioTracks()[0]?.getSettings().deviceId ?? null,
        toggleCamera,
        toggleMic,
        selectDevice,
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
