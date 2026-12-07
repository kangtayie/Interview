'use client';

import { useRouter } from 'next/navigation';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';

/**
 * 장비 점검 화면 (F2).
 *
 * 지금은 뼈대만 있다. 아래 자리에 기능을 끼운다.
 * - #3 카메라·마이크 권한 요청과 미리보기 → `components/CameraPreview.tsx`
 * - #18 마이크 소리 크기 미터
 * - #31 권한 거부·장치 없음·크롬 외 브라우저 안내
 */
export default function CheckPage() {
  const router = useRouter();
  const { ready, session } = useInterview();
  if (!ready) return null;
  if (!session) return <Redirect to="/setup" />;

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>장비 점검</h2>
        <p>면접을 시작하기 전에 카메라와 마이크가 잘 되는지 확인해요.</p>
      </div>

      <div className="card">
        {/* TODO(#3): 카메라·마이크 미리보기 컴포넌트 */}
        <div className="placeholder">카메라 미리보기 (준비 중)</div>
        {/* TODO(#18): 마이크 소리 크기 미터 */}
        <div className="placeholder small">마이크 소리 크기 (준비 중)</div>
      </div>

      <div className="actions">
        <button className="btn ghost" onClick={() => router.push('/setup')}>
          정보 수정
        </button>
        <button className="btn primary" onClick={() => router.push('/interview')}>
          면접 시작하기 →
        </button>
      </div>
    </div>
  );
}
