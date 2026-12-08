'use client';

import Link from 'next/link';
import { formatDate } from '@/components/ReviewView';
import { useAuth } from '@/context/AuthContext';
import { useHistory } from '@/context/HistoryContext';
import { useStartNewInterview } from '@/lib/useStartNewInterview';

/**
 * 지난 면접 목록 (F6). 저장된 면접을 열거나 지운다. 로그인하면 계정에, 아니면 이 브라우저에 저장된 기록이다 (#39).
 * TODO(#20): 목록에 점수 요약 보여 주기
 */
export default function HistoryPage() {
  const { start: startNew, starting } = useStartNewInterview();
  const { items, ready, remove } = useHistory();
  const { status } = useAuth();

  const confirmRemove = (id: string, role: string) => {
    if (window.confirm(`${role} 면접 기록을 지울까요? 지우면 되돌릴 수 없어요.`)) void remove(id);
  };

  return (
    <div className="page narrow">
      <div className="page-head">
        <h2>지난 면접</h2>
        <p>
          연습한 면접을 다시 열어 보거나 지울 수 있어요.{' '}
          {status === 'signedIn'
            ? '기록은 내 계정에 저장되고, 답변 영상은 이 브라우저에만 남아요.'
            : '기록은 이 브라우저에만 저장돼요.'}
        </p>
      </div>

      {ready && items.length === 0 && (
        <div className="card empty">
          <p className="muted">아직 끝낸 면접이 없어요. 첫 면접을 시작해 보세요.</p>
        </div>
      )}

      {items.length > 0 && (
        <ul className="history-list">
          {items.map((s) => (
            <li key={s.id} className="history-card">
              <Link href={`/history/${s.id}`}>
                <b>{s.role}</b>
                <span className="muted small">
                  {formatDate(s.createdAt)} · 질문 {s.turns.length}개
                </span>
              </Link>
              <button className="link-btn danger" onClick={() => confirmRemove(s.id, s.role)}>
                지우기
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="actions">
        <button className="btn primary" onClick={() => void startNew()} disabled={starting}>
          {starting ? '시작하는 중…' : '새 면접 시작하기'}
        </button>
      </div>
    </div>
  );
}
