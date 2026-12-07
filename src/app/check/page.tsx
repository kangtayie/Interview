'use client';

import { useRouter } from 'next/navigation';
import CameraPreview from '@/components/CameraPreview';
import DeviceToggle from '@/components/DeviceToggle';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { useMedia } from '@/context/MediaContext';

/**
 * 장비 점검 화면 (F2).
 *
 * 카메라와 마이크를 각각 켜고 내 얼굴을 미리 본다. 여기서 연 스트림을 면접 화면이 이어 쓴다.
 * - #18 마이크 소리 크기 미터
 * - #31 권한 거부·장치 없음·크롬 외 브라우저 안내 (지금은 짧은 안내와 다시 시도만)
 */
export default function CheckPage() {
  const { ready, session } = useInterview();
  if (!ready) return null;
  if (!session) return <Redirect to="/setup" />;
  return <Check />;
}

function Check() {
  const router = useRouter();
  const { stream, camera, mic, allOn, error, toggleCamera, toggleMic } = useMedia();
  const requesting = camera === 'requesting' || mic === 'requesting';

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>장비 점검</h2>
        <p>면접을 시작하기 전에 카메라와 마이크가 잘 되는지 확인해요.</p>
      </div>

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

        {allOn ? (
          <p className="check-ok">카메라와 마이크가 켜졌어요. 얼굴이 화면 가운데에 오도록 맞춰 주세요.</p>
        ) : (
          <p className="muted small">
            아래 버튼으로 마이크와 카메라를 켜 주세요. 면접은 둘 다 켜야 시작할 수 있어요.
          </p>
        )}

        {/* TODO(#18): 마이크 소리 크기 미터 */}
        <div className="placeholder small">마이크 소리 크기 (준비 중)</div>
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
