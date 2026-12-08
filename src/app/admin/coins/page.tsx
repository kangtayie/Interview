'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import LoginNeeded from '@/components/LoginNeeded';
import { useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { ApiRequestError } from '@/services/api';
import {
  CHARGE_DEADLINE_HOURS,
  adjustCoins,
  decideCoinRequest,
  fetchAdminRequests,
  formatWon,
} from '@/services/coins';
import type { AdminCoinRequest } from '@/types';

const HOUR = 60 * 60 * 1000;

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 요청한 지 얼마나 됐는지와 12시간 기한까지 남은 시간 */
function elapsed(iso: string, now: number) {
  const ms = now - new Date(iso).getTime();
  const h = Math.floor(ms / HOUR);
  const m = Math.floor((ms % HOUR) / 60000);
  const left = CHARGE_DEADLINE_HOURS * HOUR - ms;
  return {
    text: h > 0 ? `${h}시간 ${m}분 전` : `${m}분 전`,
    overdue: left <= 0,
    leftText: left <= 0 ? `${CHARGE_DEADLINE_HOURS}시간 지남` : `기한까지 ${Math.ceil(left / HOUR)}시간`,
  };
}

const STATUS_LABEL: Record<AdminCoinRequest['status'], string> = {
  pending: '확인 대기',
  approved: '충전함',
  rejected: '거절함',
  canceled: '사용자가 취소',
};

/**
 * 관리자: 계좌이체 구매 요청을 확인하고 코인을 넣는다.
 * 통장에서 입금자 이름·금액을 확인한 뒤 '입금 확인 · 충전'을 누르면 그 계정에 요청한 코인이 들어간다.
 * 관리자인지는 서버(DB 함수)가 확인하므로, 관리자가 아니면 목록을 받지 못한다.
 */
export default function AdminCoinsPage() {
  const { coins, refresh: refreshMine } = useCoins();
  const { status } = useAuth();
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [rows, setRows] = useState<AdminCoinRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [memo, setMemo] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());

  // 값이 바뀌면 목록을 다시 받는다 (새로고침 버튼, 처리 후, 1분마다)
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!coins?.isAdmin) return;
    let cancelled = false;
    fetchAdminRequests(tab)
      .then((list) => {
        if (cancelled) return;
        setRows(list);
        setError(null);
        setNow(Date.now());
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(err instanceof ApiRequestError ? err.message : '목록을 불러오지 못했어요.');
      });
    return () => {
      cancelled = true;
    };
  }, [coins?.isAdmin, tab, reloadKey]);

  useEffect(() => {
    // 열어 두면 1분마다 새 요청을 확인한다
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (status === 'guest') return <LoginNeeded next="/admin/coins" />;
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

  const decide = async (r: AdminCoinRequest, action: 'approve' | 'reject') => {
    const question =
      action === 'approve'
        ? `${r.depositorName} 님 ${formatWon(r.amount)} 입금을 확인했나요?\n${r.userEmail} 계정에 코인 ${r.coins}개를 넣어요.`
        : `${r.userEmail}의 요청(${formatWon(r.amount)})을 거절할까요?`;
    if (!window.confirm(question)) return;
    setBusyId(r.id);
    try {
      await decideCoinRequest(r.id, action, memo[r.id]?.trim() || undefined);
      load();
      await refreshMine();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : '처리하지 못했어요.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page wide admin-coins">
      <div className="page-head row">
        <div>
          <h2>코인 충전 관리</h2>
          <p>
            통장에서 입금자 이름과 금액을 확인하고 충전해 주세요. 요청 후 {CHARGE_DEADLINE_HOURS}시간 안에 처리하기로 안내하고
            있어요.
          </p>
        </div>
        <div className="admin-head-actions">
          <Link href="/admin/stats" className="btn sm">
            방문 통계
          </Link>
          <button className="btn sm" onClick={load}>
            새로고침
          </button>
        </div>
      </div>

      <div className="admin-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'active' : ''} onClick={() => setTab('pending')}>
          확인 대기 {coins.adminPending > 0 && <b className="coin-badge">{coins.adminPending}</b>}
        </button>
        <button role="tab" aria-selected={tab === 'done'} className={tab === 'done' ? 'active' : ''} onClick={() => setTab('done')}>
          처리한 요청
        </button>
      </div>

      {error && (
        <p className="hint warn" role="alert">
          {error}
        </p>
      )}

      {rows === null ? (
        <p className="muted">불러오는 중…</p>
      ) : rows.length === 0 ? (
        <div className="card empty">
          <p className="muted">{tab === 'pending' ? '확인을 기다리는 요청이 없어요.' : '처리한 요청이 없어요.'}</p>
        </div>
      ) : (
        <div className="wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>요청 시각</th>
                <th>계정</th>
                <th>입금자</th>
                <th>금액</th>
                <th>코인</th>
                <th>지금 코인</th>
                <th>{tab === 'pending' ? '처리' : '결과'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const age = elapsed(r.createdAt, now);
                return (
                  <tr key={r.id}>
                    <td>
                      {dateTime(r.createdAt)}
                      {tab === 'pending' && (
                        <span className={age.overdue ? 'admin-age overdue' : 'admin-age'}>
                          {age.text} · {age.leftText}
                        </span>
                      )}
                    </td>
                    <td className="admin-email">{r.userEmail}</td>
                    <td>{r.depositorName}</td>
                    <td>
                      <b>{formatWon(r.amount)}</b>
                    </td>
                    <td>{r.coins}개</td>
                    <td>{r.balance}개</td>
                    <td>
                      {tab === 'pending' ? (
                        <div className="admin-actions">
                          <button className="btn primary sm" disabled={busyId === r.id} onClick={() => void decide(r, 'approve')}>
                            입금 확인 · 충전
                          </button>
                          <input
                            className="admin-memo"
                            placeholder="거절 사유 (선택)"
                            maxLength={200}
                            value={memo[r.id] ?? ''}
                            onChange={(e) => setMemo((m) => ({ ...m, [r.id]: e.target.value }))}
                          />
                          <button className="link-btn danger" disabled={busyId === r.id} onClick={() => void decide(r, 'reject')}>
                            거절
                          </button>
                        </div>
                      ) : (
                        <span className={`coin-status ${r.status}`}>
                          {STATUS_LABEL[r.status]}
                          {r.decidedAt && <span className="muted small"> · {dateTime(r.decidedAt)}</span>}
                          {r.adminMemo && <span className="muted small"> · {r.adminMemo}</span>}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdjustForm
        onDone={() => {
          load();
          void refreshMine();
        }}
      />
    </div>
  );
}

/** 요청 없이 이메일로 계정을 찾아 코인을 넣거나 뺀다 (환불, 보상, 오류 정정) */
function AdjustForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [delta, setDelta] = useState('1');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0) {
      setResult({ ok: false, text: '코인 수는 0이 아닌 정수로 적어 주세요. 빼려면 -1처럼 적어요.' });
      return;
    }
    if (!window.confirm(`${email.trim()} 계정에 코인 ${n > 0 ? `${n}개를 넣어요` : `${-n}개를 빼요`}.`)) return;
    setBusy(true);
    setResult(null);
    try {
      await adjustCoins(email.trim(), n, memo.trim() || undefined);
      setResult({ ok: true, text: `${email.trim()} 계정의 코인을 ${n > 0 ? '+' : ''}${n}개 바꿨어요.` });
      setMemo('');
      onDone();
    } catch (err) {
      setResult({ ok: false, text: err instanceof ApiRequestError ? err.message : '바꾸지 못했어요.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card admin-adjust" onSubmit={submit}>
      <h4>코인 직접 넣기·빼기</h4>
      <p className="hint">요청 없이 충전하거나 환불·보상할 때 써요. 한 번 이상 로그인한 Google 계정만 찾을 수 있어요.</p>
      <div className="admin-adjust-row">
        <label className="field">
          <span>Google 이메일</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" />
        </label>
        <label className="field">
          <span>코인 (빼려면 -)</span>
          <input type="number" required min={-100} max={100} step={1} value={delta} onChange={(e) => setDelta(e.target.value)} />
        </label>
        <label className="field grow">
          <span>메모 (선택)</span>
          <input maxLength={200} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 입금 확인(요청 누락), 환불" />
        </label>
      </div>
      {result && (
        <p className={result.ok ? 'coin-ok' : 'hint warn'} role={result.ok ? 'status' : 'alert'}>
          {result.text}
        </p>
      )}
      <div className="actions">
        <button className="btn primary" disabled={busy || !email.trim()}>
          {busy ? '바꾸는 중…' : '적용'}
        </button>
      </div>
    </form>
  );
}
