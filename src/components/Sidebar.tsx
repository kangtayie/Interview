'use client';

import Image from 'next/image';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import AccountBox from '@/components/AccountBox';
import { useHistory } from '@/context/HistoryContext';
import { useInterview } from '@/context/InterviewContext';
import { useStartNewInterview } from '@/lib/useStartNewInterview';

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });

/**
 * 왼쪽 사이드바: 새 면접 시작, 진행 중인 면접, 지난 면접 목록, 계정(로그인).
 * @param onNavigate 항목을 누르면 부른다 (모바일에서 사이드바를 닫는 데 쓴다)
 */
export default function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session } = useInterview();
  const { items, ready, remove } = useHistory();
  const { start: startNewInterview, starting } = useStartNewInterview();
  const inProgress = session?.status === 'in_progress' ? session : null;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((s) => `${s.role} ${shortDate(s.createdAt)}`.toLowerCase().includes(q))
    : items;

  const startNew = () => {
    onNavigate();
    void startNewInterview();
  };

  const confirmRemove = async (id: string, role: string) => {
    if (!window.confirm(`${role} 면접 기록을 지울까요? 지우면 되돌릴 수 없어요.`)) return;
    await remove(id);
    if (pathname === `/history/${id}`) router.push('/history');
  };

  const isActive = (id: string) =>
    pathname === `/history/${id}` || (pathname === '/review' && session?.id === id);

  return (
    <aside className="sidebar">
      <Link href="/" className="brand" onClick={onNavigate}>
        <Image src="/AiiN_logo.png" alt="AiiN" width={560} height={289} className="brand-logo" />
      </Link>

      <button className="btn primary block" onClick={startNew} disabled={starting}>
        {starting ? '시작하는 중…' : '+ 새 면접'}
      </button>

      <label className="side-search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          placeholder="검색"
          aria-label="지난 면접 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      {inProgress && (
        <div className="side-section">
          <p className="side-label">진행 중</p>
          <Link href="/interview" className="side-item" onClick={onNavigate}>
            <span className="side-title">{inProgress.role}</span>
            <span className="side-sub">이어서 하기</span>
          </Link>
        </div>
      )}

      <div className="side-section grow">
        {items.length > 0 && <p className="side-label">지난 면접</p>}
        {ready && items.length > 0 && filtered.length === 0 && <p className="side-empty">결과 없음</p>}
        <ul className="side-list">
          {filtered.map((s) => (
            <li key={s.id} className={isActive(s.id) ? 'side-row active' : 'side-row'}>
              <Link href={`/history/${s.id}`} className="side-item" onClick={onNavigate}>
                <span className="side-title">{s.role}</span>
                <span className="side-sub">{shortDate(s.createdAt)}</span>
              </Link>
              <button
                className="side-delete"
                aria-label={`${s.role} 면접 기록 지우기`}
                title="지우기"
                onClick={() => void confirmRemove(s.id, s.role)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>

      {items.length > 0 && (
        <Link href="/history" className="side-footer" onClick={onNavigate}>
          지난 면접 전체 보기
        </Link>
      )}

      <AccountBox />
    </aside>
  );
}
