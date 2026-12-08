'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import LoginNeeded from '@/components/LoginNeeded';
import { useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { ApiRequestError } from '@/services/api';
import { fetchAdminStats } from '@/services/stats';
import type { AdminStatsRange, AdminStatsResponse } from '@/types';

const RANGE_LABEL: Record<AdminStatsRange, string> = { today: '오늘', '7d': '최근 7일', all: '전체' };

const STEP_LABEL: Record<AdminStatsResponse['funnel'][number]['step'], string> = {
  visit: '사이트 방문',
  login: '로그인 상태',
  setup_start: '정보 입력 화면',
  questions_ready: '질문 생성 완료',
  check_done: '장비 점검 완료',
  interview_start: '면접 시작',
  interview_complete: '면접 완료',
  review_view: '결과 보기',
};

type FunnelView = 'total' | 'newVisits' | 'returnVisits';
const FUNNEL_VIEW_LABEL: Record<FunnelView, string> = { total: '전체', newVisits: '처음 온 방문', returnVisits: '재방문' };

/** 백분율 (정수). 나눌 수가 0이면 null */
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null);
const pctText = (a: number, b: number) => {
  const p = pct(a, b);
  return p === null ? '–' : `${p}%`;
};

const sourceLabel = (s: string) =>
  s === 'eta' ? '에브리타임' : s === 'qr' ? 'QR' : s === 'direct' ? '직접 (주소 입력·QR 앱·북마크)' : s;

const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' });
};

/** 막대 하나. value/max 비율만큼 채운다 */
function Bar({ value, max, tone }: { value: number; max: number; tone?: 'red' | 'green' }) {
  const width = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span className={tone ? `stat-bar ${tone}` : 'stat-bar'} aria-hidden="true">
      <i style={{ width: `${width}%` }} />
    </span>
  );
}

/**
 * 관리자: 방문·이탈 통계 (#55).
 * 에타 링크·포스터 QR로 몇 명이 오는지, 어디서 오는지, 어느 단계에서 나가는지, 코인이 없어 막힌 뒤 떠나는지를 본다.
 * 관리자인지는 서버(DB 함수)가 확인하므로, 관리자가 아니면 숫자를 받지 못한다.
 */
export default function AdminStatsPage() {
  const { coins } = useCoins();
  const { status } = useAuth();
  const [range, setRange] = useState<AdminStatsRange>('7d');
  const [funnelView, setFunnelView] = useState<FunnelView>('total');
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!coins?.isAdmin) return;
    let cancelled = false;
    fetchAdminStats(range)
      .then((next) => {
        if (cancelled) return;
        setStats(next);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiRequestError ? err.message : '통계를 불러오지 못했어요.');
      });
    return () => {
      cancelled = true;
    };
  }, [coins?.isAdmin, range, reloadKey]);

  if (status === 'guest') return <LoginNeeded next="/admin/stats" />;
  if (!coins) return <div className="page wide"><p className="muted">확인하는 중…</p></div>;
  if (!coins.isAdmin) {
    return (
      <div className="page narrow">
        <div className="page-head">
          <h2>관리자 전용</h2>
          <p>이 화면은 관리자 계정만 쓸 수 있어요.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page wide admin-stats">
      <div className="page-head row">
        <div>
          <h2>방문·이탈 통계</h2>
          <p>
            한국 시간 기준이고 관리자 계정은 빠져요. 30분 넘게 쉬었다가 다시 오면 새 방문으로 세요.
          </p>
        </div>
        <div className="admin-head-actions">
          <Link href="/admin/coins" className="btn sm">
            코인 충전 관리
          </Link>
          <button className="btn sm" onClick={load}>
            새로고침
          </button>
        </div>
      </div>

      <div className="admin-tabs" role="tablist">
        {(Object.keys(RANGE_LABEL) as AdminStatsRange[]).map((r) => (
          <button key={r} role="tab" aria-selected={range === r} className={range === r ? 'active' : ''} onClick={() => setRange(r)}>
            {RANGE_LABEL[r]}
          </button>
        ))}
      </div>

      {error && (
        <p className="hint warn" role="alert">
          {error}
        </p>
      )}

      {!stats || stats.range !== range ? (
        !error && <p className="muted">불러오는 중…</p>
      ) : (
        <StatsBody stats={stats} funnelView={funnelView} setFunnelView={setFunnelView} />
      )}
    </div>
  );
}

function StatsBody({
  stats,
  funnelView,
  setFunnelView,
}: {
  stats: AdminStatsResponse;
  funnelView: FunnelView;
  setFunnelView: (v: FunnelView) => void;
}) {
  const { summary, funnel, login, coins, sources, devices, daily, totals } = stats;
  const funnelTop = funnel[0]?.[funnelView] ?? 0;
  const maxDaily = Math.max(0, ...daily.map((d) => d.visits));
  const maxSource = Math.max(0, ...sources.map((s) => s.visits));
  const deviceVisits = (kind: 'mobile' | 'desktop') => devices.find((d) => d.device === kind)?.visits ?? 0;
  const leftAfterBlock = coins.blockedVisits - coins.purchasedAfterBlock;

  return (
    <>
      <div className="stat-kpis">
        <div className="stat-kpi">
          <span>방문</span>
          <b>{summary.visits.toLocaleString()}</b>
          <small>재방문 포함</small>
        </div>
        <div className="stat-kpi">
          <span>방문자</span>
          <b>{summary.visitors.toLocaleString()}</b>
          <small>브라우저 기준 사람 수</small>
        </div>
        <div className="stat-kpi">
          <span>재방문율</span>
          <b>{pctText(summary.returnVisits, summary.visits)}</b>
          <small>
            재방문 {summary.returnVisits} · 처음 {summary.newVisits}
          </small>
        </div>
        <div className="stat-kpi">
          <span>가입자</span>
          <b>{summary.signups.toLocaleString()}</b>
          <small>이 기간에 처음 로그인</small>
        </div>
        <div className="stat-kpi">
          <span>모바일 비율</span>
          <b>{pctText(summary.mobileVisits, summary.visits)}</b>
          <small>
            모바일 {deviceVisits('mobile')} · PC {deviceVisits('desktop')}
          </small>
        </div>
      </div>

      <section className="card stat-section">
        <div className="stat-section-head">
          <h3>단계별 이탈</h3>
          <div className="admin-tabs small" role="tablist">
            {(Object.keys(FUNNEL_VIEW_LABEL) as FunnelView[]).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={funnelView === v}
                className={funnelView === v ? 'active' : ''}
                onClick={() => setFunnelView(v)}
              >
                {FUNNEL_VIEW_LABEL[v]}
              </button>
            ))}
          </div>
        </div>
        <ol className="stat-funnel">
          {funnel.map((f, i) => {
            const n = f[funnelView];
            const prev = i > 0 ? funnel[i - 1][funnelView] : null;
            const keep = prev === null ? null : pct(n, prev);
            return (
              <li key={f.step}>
                <span className="stat-label">{STEP_LABEL[f.step]}</span>
                <Bar value={n} max={funnelTop} />
                <b className="stat-num">{n.toLocaleString()}</b>
                <span className="stat-note">
                  {i === 0 ? (
                    '기준'
                  ) : keep === null ? (
                    '–'
                  ) : (
                    <>
                      {keep}% 남음 · <span className="stat-drop">{100 - keep}% 이탈</span>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="hint">
          방문마다 그 단계까지 갔는지를 세요(순서는 보지 않음). &lsquo;로그인 상태&rsquo;는 새로 로그인했거나 이미 로그인된 방문이에요.
        </p>
      </section>

      <div className="stat-grid">
        <section className="card stat-section">
          <h3>코인 부족 이탈</h3>
          <ul className="stat-rows">
            <li>
              <span className="stat-label">코인이 없어 막힌 방문</span>
              <b className="stat-num">{coins.blockedVisits}</b>
              <span className="stat-note">
                시작 버튼 {coins.blockedAtStart} · 정보 입력 &lsquo;다음&rsquo; {coins.blockedAtSetup}
              </span>
            </li>
            <li>
              <span className="stat-label">그중 구매 요청까지</span>
              <b className="stat-num">{coins.purchasedAfterBlock}</b>
              <span className="stat-note">{pctText(coins.purchasedAfterBlock, coins.blockedVisits)} (24시간 안)</span>
            </li>
            <li>
              <span className="stat-label">요청 없이 떠남</span>
              <b className="stat-num stat-drop">{leftAfterBlock}</b>
              <span className="stat-note stat-drop">{pctText(leftAfterBlock, coins.blockedVisits)}</span>
            </li>
          </ul>
          <p className="hint">
            참고: 코인 화면을 본 방문 {coins.coinsViewVisits} · 구매 요청한 방문 {coins.purchaseVisits} · 정보 입력에서 &lsquo;다음&rsquo;을 누른 방문{' '}
            {coins.setupSubmitVisits}
          </p>
        </section>

        <section className="card stat-section">
          <h3>로그인 전환</h3>
          <ul className="stat-rows">
            <li>
              <span className="stat-label">로그인 안 된 채 온 방문</span>
              <b className="stat-num">{login.guestVisits}</b>
              <span className="stat-note">기준</span>
            </li>
            <li>
              <span className="stat-label">로그인 버튼 누름</span>
              <b className="stat-num">{login.clicked}</b>
              <span className="stat-note">{pctText(login.clicked, login.guestVisits)}</span>
            </li>
            <li>
              <span className="stat-label">로그인 완료</span>
              <b className="stat-num">{login.completed}</b>
              <span className="stat-note">{pctText(login.completed, login.guestVisits)}</span>
            </li>
          </ul>
        </section>
      </div>

      <section className="stat-section">
        <h3>유입 경로</h3>
        {sources.length === 0 ? (
          <div className="card empty">
            <p className="muted">아직 기록이 없어요.</p>
          </div>
        ) : (
          <div className="wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>경로</th>
                  <th>방문</th>
                  <th>방문자</th>
                  <th>다시 온 방문자</th>
                  <th>재방문율</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.source}>
                    <td className="stat-source">{sourceLabel(s.source)}</td>
                    <td>
                      <span className="stat-cell-bar">
                        <Bar value={s.visits} max={maxSource} />
                        {s.visits}
                      </span>
                    </td>
                    <td>{s.visitors}</td>
                    <td>{s.returningVisitors}</td>
                    <td>{pctText(s.returningVisitors, s.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          유입 경로는 처음 들어온 경로로 정해요. 홍보 링크에 ?from=eta, ?from=qr 처럼 붙이면 따로 보여요.
        </p>
      </section>

      <section className="stat-section">
        <h3>날짜별</h3>
        <div className="wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>날짜</th>
                <th>방문</th>
                <th>방문자</th>
                <th>처음</th>
                <th>재방문</th>
                <th>재방문율</th>
                <th>가입자</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.day}>
                  <td>{dayLabel(d.day)}</td>
                  <td>
                    <span className="stat-cell-bar">
                      <Bar value={d.visits} max={maxDaily} />
                      {d.visits}
                    </span>
                  </td>
                  <td>{d.visitors}</td>
                  <td>{d.newVisits}</td>
                  <td>{d.returnVisits}</td>
                  <td>{pctText(d.returnVisits, d.visits)}</td>
                  <td>{d.signups}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stat-section">
        <h3>전체 누적</h3>
        <div className="stat-kpis">
          <div className="stat-kpi">
            <span>총 가입자</span>
            <b>{totals.users.toLocaleString()}</b>
          </div>
          <div className="stat-kpi">
            <span>저장된 면접 기록</span>
            <b>{totals.sessions.toLocaleString()}</b>
          </div>
          <div className="stat-kpi">
            <span>코인 구매 요청</span>
            <b>{totals.purchaseRequests.toLocaleString()}</b>
          </div>
          <div className="stat-kpi">
            <span>승인한 요청</span>
            <b>{totals.approvedRequests.toLocaleString()}</b>
          </div>
        </div>
      </section>
    </>
  );
}
