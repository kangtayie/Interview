'use client';

import { useRouter } from 'next/navigation';
import CameraPreview from '@/components/CameraPreview';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { useMedia } from '@/context/MediaContext';

/**
 * 장비 점검 화면 (F2).
 *
 * 카메라·마이크 권한을 받고 내 얼굴을 미리 본다. 여기서 연 스트림을 면접 화면이 이어 쓴다.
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
  const { stream, status, error, request } = useMedia();
  const granted = status === 'granted' && stream !== null;

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>장비 점검</h2>
        <p>면접을 시작하기 전에 카메라와 마이크가 잘 되는지 확인해요.</p>
      </div>

      <div className="card">
        <div className="preview-box">
          {granted ? (
            <CameraPreview stream={stream} />
          ) : (
            <div className="preview-empty">
              {status === 'requesting' ? (
                <>
                  <div className="loader small" />
                  <p>브라우저 창에서 카메라·마이크 사용을 허용해 주세요</p>
                </>
              ) : (
                <p>카메라가 꺼져 있어요</p>
              )}
            </div>
          )}
        </div>

        {status === 'error' && error && (
          <p className="check-error" role="alert">
            {error}
          </p>
        )}

        {granted ? (
          <p className="check-ok">카메라와 마이크가 켜졌어요. 얼굴이 화면 가운데에 오도록 맞춰 주세요.</p>
        ) : (
          <button className="btn primary block" onClick={request} disabled={status === 'requesting'}>
            {status === 'error' ? '다시 시도' : '카메라·마이크 켜기'}
          </button>
        )}

        {/* TODO(#18): 마이크 소리 크기 미터 */}
        <div className="placeholder small">마이크 소리 크기 (준비 중)</div>
      </div>

      <div className="actions">
        <button className="btn ghost" onClick={() => router.push('/setup')}>
          정보 수정
        </button>
        <button className="btn primary" onClick={() => router.push('/interview')} disabled={!granted}>
          면접 시작하기 →
        </button>
      </div>
    </div>
  );
}
