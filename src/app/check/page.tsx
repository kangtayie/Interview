'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import CameraPreview from '@/components/CameraPreview';
import DeviceToggle from '@/components/DeviceToggle';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { useMedia, type DeviceIssue, type DeviceOption, type DeviceState } from '@/context/MediaContext';
import { useAudioLevel } from '@/hooks/useAudioLevel';
import { useSpeakerTest } from '@/hooks/useSpeakerTest';

/**
 * 장비 점검 화면 (F2).
 *
 * 카메라와 마이크를 각각 켜고 내 얼굴을 미리 본다. 여기서 연 스트림을 면접 화면이 이어 쓴다.
 * - 장치마다 상태(꺼짐·켜짐·차단됨·없음·사용 중)를 보여 주고, 차단되면 푸는 방법을 알려 준다 (#31)
 * - 마이크 소리 크기 미터 (#18), 스피커 소리 확인과 한국어 음성 확인 (#31)
 * - 장치가 여러 개면 고를 수 있다
 */
export default function CheckPage() {
  const { ready, session } = useInterview();
  if (!ready) return null;
  if (!session) return <Redirect to="/setup" />;
  return <Check />;
}

const METER_BARS = 14;

function Check() {
  const router = useRouter();
  const media = useMedia();
  const { stream, camera, mic, allOn, error, cameraIssue, micIssue, toggleCamera, toggleMic } = media;
  const requesting = camera === 'requesting' || mic === 'requesting';
  const [speechSupported] = useState(
    () => typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window),
  );

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>장비 점검</h2>
        <p>면접을 시작하기 전에 카메라, 마이크, 스피커가 잘 되는지 확인해요.</p>
      </div>

      {media.supported && !speechSupported && (
        <p className="notice-box">
          이 브라우저는 답변 받아쓰기를 지원하지 않아요. Chrome에서 열면 말한 내용을 글로 받아 적어요. 지금
          브라우저로 하면 답변을 직접 입력해요.
        </p>
      )}

      <div className="card">
        <div className="preview-box">
          {camera === 'on' ? (
            <CameraPreview stream={stream} />
          ) : (
            <div className="preview-empty">
              {requesting ? (
                <>
                  <div className="loader small" />
                  <p>브라우저 창에서 사용을 허용해 주세요</p>
                </>
              ) : (
                <p>카메라가 꺼져 있어요</p>
              )}
            </div>
          )}

          <div className="device-bar">
            <DeviceToggle kind="mic" state={mic} onToggle={() => void toggleMic()} />
            <DeviceToggle kind="camera" state={camera} onToggle={() => void toggleCamera()} />
          </div>
        </div>

        {error && (
          <p className="check-error" role="alert">
            {error}
          </p>
        )}

        {(cameraIssue === 'denied' || micIssue === 'denied') && <UnblockSteps />}

        {allOn ? (
          <p className="check-ok">카메라와 마이크가 켜졌어요. 얼굴이 화면 가운데에 오도록 맞춰 주세요.</p>
        ) : (
          <p className="muted small">
            아래 버튼으로 마이크와 카메라를 켜 주세요. 면접은 둘 다 켜야 시작할 수 있어요.
          </p>
        )}
      </div>

      <div className="device-list">
        <DeviceCard icon={<CameraIcon />} title="카메라" state={camera} issue={cameraIssue} hint={cameraHint(camera, cameraIssue)}>
          {camera === 'on' && (
            <DeviceSelect
              label="카메라 선택"
              options={media.cameras}
              value={media.cameraId}
              onChange={(id) => void media.selectDevice('camera', id)}
            />
          )}
        </DeviceCard>
        <MicCard />
        <SpeakerCard />
      </div>

      <div className="actions">
        <button className="btn ghost" onClick={() => router.push('/setup')}>
          정보 수정
        </button>
        <button className="btn primary" onClick={() => router.push('/interview')} disabled={!allOn}>
          면접 시작하기 →
        </button>
      </div>
    </div>
  );
}

function issueHint(issue: DeviceIssue, device: string): string {
  switch (issue) {
    case 'denied':
      return `${device}가 차단돼 있어요. 위의 방법으로 허용한 뒤 다시 켜 주세요.`;
    case 'missing':
      return `${device}를 찾지 못했어요. 연결을 확인해 주세요.`;
    case 'busy':
      return `다른 프로그램이 ${device}를 쓰고 있어요. Zoom·Teams 같은 프로그램을 닫고 다시 켜 주세요.`;
    default:
      return `${device}를 켜지 못했어요. 다시 켜 주세요.`;
  }
}

function cameraHint(state: DeviceState, issue: DeviceIssue | null): string {
  if (state === 'on') return '잘 보이고 있어요';
  if (state === 'requesting') return '켜는 중이에요';
  if (issue) return issueHint(issue, '카메라');
  return '켜면 내 얼굴을 미리 볼 수 있어요';
}

function MicCard() {
  const media = useMedia();
  const { mic, micIssue } = media;
  const track = media.stream?.getAudioTracks()[0] ?? null;
  const { level, heard, silent } = useAudioLevel(track);
  const lit = Math.ceil(level * METER_BARS);

  let hint: string;
  let tone = '';
  if (mic !== 'on') {
    hint = mic === 'requesting' ? '켜는 중이에요' : micIssue ? issueHint(micIssue, '마이크') : '켜면 소리 크기를 확인해요';
  } else if (heard) {
    hint = '소리가 잘 들려요';
    tone = 'ok';
  } else if (silent) {
    hint = '소리가 들리지 않아요. 마이크 음소거를 풀거나 아래에서 다른 마이크를 골라 보세요.';
    tone = 'warn';
  } else {
    hint = '“안녕하세요, 지원자 ○○○입니다.” 한 문장을 말해 보세요';
  }

  return (
    <DeviceCard icon={<MicIcon />} title="마이크" state={mic} issue={micIssue} done={heard} hint={hint} tone={tone}>
      {mic === 'on' && (
        <>
          <div
            className="meter"
            role="meter"
            aria-label="마이크 입력 크기"
            aria-valuemin={0}
            aria-valuemax={METER_BARS}
            aria-valuenow={lit}
            aria-valuetext={`${METER_BARS}칸 중 ${lit}칸`}
          >
            {Array.from({ length: METER_BARS }, (_, i) => (
              <i key={i} className={i < lit ? 'lit' : ''} />
            ))}
          </div>
          <DeviceSelect
            label="마이크 선택"
            options={media.mics}
            value={media.micId}
            onChange={(id) => void media.selectDevice('mic', id)}
          />
        </>
      )}
    </DeviceCard>
  );
}

type SpeakerCheck = 'idle' | 'asked' | 'ok' | 'bad';

function SpeakerCard() {
  const { play, playing, koreanVoice } = useSpeakerTest();
  const [check, setCheck] = useState<SpeakerCheck>('idle');

  const onPlay = () => {
    setCheck('asked');
    void play();
  };

  const hint =
    check === 'ok'
      ? '면접관 목소리가 잘 들려요'
      : check === 'bad'
        ? '컴퓨터 볼륨과 음소거를 확인하고, 이어폰을 꽂았다면 Windows 소리 설정에서 출력 장치를 확인해 주세요.'
        : '면접관 목소리가 들리는지 확인해요';
  const tone = check === 'ok' ? 'ok' : check === 'bad' ? 'warn' : '';

  return (
    <DeviceCard
      icon={<SpeakerIcon />}
      title="스피커"
      badge={check === 'ok' ? '확인됨' : check === 'bad' ? '확인 필요' : '선택'}
      badgeTone={tone}
      hint={hint}
      tone={tone}
    >
      <div className="speaker-row">
        <button className="btn sm" onClick={onPlay} disabled={playing}>
          {playing ? '재생 중…' : check === 'idle' ? '소리 들어 보기' : '다시 듣기'}
        </button>
        {check !== 'idle' && !playing && (
          <>
            <button className="btn sm ghost" onClick={() => setCheck('ok')} aria-pressed={check === 'ok'}>
              잘 들려요
            </button>
            <button className="btn sm ghost" onClick={() => setCheck('bad')} aria-pressed={check === 'bad'}>
              안 들려요
            </button>
          </>
        )}
      </div>
      {koreanVoice === false && (
        <p className="device-hint warn">
          이 브라우저에는 한국어 음성이 없어 알림음으로 확인했어요. 면접 질문은 화면에 글로 보여 드려요.
        </p>
      )}
    </DeviceCard>
  );
}

const ISSUE_BADGE: Record<DeviceIssue, { text: string; tone: string }> = {
  denied: { text: '차단됨', tone: 'bad' },
  missing: { text: '없음', tone: 'bad' },
  busy: { text: '사용 중', tone: 'warn' },
  failed: { text: '오류', tone: 'bad' },
};

function stateBadge(state: DeviceState, issue: DeviceIssue | null, done: boolean): { text: string; tone: string } {
  if (state === 'on') return { text: done ? '확인됨' : '켜짐', tone: 'ok' };
  if (state === 'requesting') return { text: '켜는 중', tone: '' };
  return issue ? ISSUE_BADGE[issue] : { text: '꺼짐', tone: '' };
}

function DeviceCard({
  icon,
  title,
  state = 'off',
  issue = null,
  done = false,
  hint,
  tone = '',
  badge,
  badgeTone,
  children,
}: {
  icon: ReactNode;
  title: string;
  state?: DeviceState;
  issue?: DeviceIssue | null;
  done?: boolean;
  hint: ReactNode;
  tone?: string;
  badge?: string;
  badgeTone?: string;
  children?: ReactNode;
}) {
  const base = stateBadge(state, issue, done);
  const hintTone = tone || (state === 'off' && issue && issue !== 'busy' ? 'bad' : '');
  return (
    <section className="device-card">
      <div className="device-head">
        <span className="device-icon" aria-hidden>
          {icon}
        </span>
        <strong>{title}</strong>
        <span className={`state-badge ${badgeTone ?? base.tone}`}>
          <i aria-hidden /> {badge ?? base.text}
        </span>
      </div>
      <p className={`device-hint ${hintTone}`}>{hint}</p>
      {children}
    </section>
  );
}

function DeviceSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: DeviceOption[];
  value: string | null;
  onChange: (deviceId: string) => void;
}) {
  if (options.length < 2) return null; // 고를 장치가 하나뿐이면 숨긴다
  return (
    <label className="device-select">
      <span className="sr-only">{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.deviceId} value={o.deviceId}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Chrome에서 사이트의 카메라·마이크 차단을 푸는 방법. 차단되면 브라우저가 다시 묻지 않는다 */
function UnblockSteps() {
  return (
    <section className="unblock">
      <h4>브라우저에서 차단돼 있어요</h4>
      <ol className="unblock-steps">
        <li>주소창 왼쪽의 사이트 정보 아이콘(자물쇠나 조절 모양)을 눌러요.</li>
        <li>카메라와 마이크를 <b>허용</b>으로 바꿔요.</li>
        <li>미리보기 아래쪽의 버튼으로 다시 켜요. 그래도 안 되면 새로고침해 주세요.</li>
      </ol>
      <p className="muted small">
        허용했는데도 안 되면 Windows 설정 → 개인 정보 및 보안 → 카메라(마이크)에서 앱 접근을 켜 주세요.
      </p>
    </section>
  );
}

/* 아이콘: 선 굵기 2의 단순한 SVG */
function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M15 10l5-3v10l-5-3z" />
      <rect x="3" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}
function MicIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
function SpeakerIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}
