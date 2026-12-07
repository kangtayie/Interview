'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import ReviewView from '@/components/ReviewView';
import { useHistory } from '@/context/HistoryContext';

/** 지난 면접 한 회차 다시 보기. 브라우저에 저장된 기록을 연다 */
export default function HistoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { items, ready } = useHistory();
  if (!ready) return null;

  const session = items.find((s) => s.id === id);
  if (!session) {
    return (
      <div className="page center">
        <h2>면접 기록을 찾을 수 없어요</h2>
        <p className="muted">지워졌거나 다른 브라우저에서 한 면접일 수 있어요.</p>
        <Link href="/history" className="btn ghost">
          지난 면접 목록
        </Link>
      </div>
    );
  }
  return <ReviewView key={session.id} session={session} />;
}
