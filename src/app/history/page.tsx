'use client';

import { useRouter } from 'next/navigation';

/**
 * 지난 면접 목록 (F6).
 *
 * 지금은 뼈대만 있다.
 * TODO(#10·#20): IndexedDB에 저장한 면접을 목록으로 보여 주고, 열기·삭제
 */
export default function HistoryPage() {
  const router = useRouter();

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>지난 면접</h2>
        <p>연습한 면접을 다시 열어 보거나 지울 수 있어요.</p>
      </div>

      <div className="card">
        <div className="placeholder">저장된 면접 목록 (준비 중)</div>
      </div>

      <div className="actions">
        <button className="btn primary" onClick={() => router.push('/setup')}>
          새 면접 시작하기
        </button>
      </div>
    </div>
  );
}
