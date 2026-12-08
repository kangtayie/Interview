'use client';

import { useState, type FormEvent } from 'react';
import LoginNeeded from '@/components/LoginNeeded';
import { useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import { track, useTrackOnce } from '@/lib/analytics';
import { MAX_COINS_PER_PURCHASE, MAX_DEPOSITOR_CHARS } from '@/schemas';
import { ApiRequestError } from '@/services/api';
import {
  CHARGE_WINDOW_TEXT,
  COIN_LIST_PRICE,
  cancelCoinPurchase,
  formatWon,
  requestCoinPurchase,
} from '@/services/coins';
import type { CoinPurchaseRequest } from '@/types';

const STATUS_LABEL: Record<CoinPurchaseRequest['status'], string> = {
  pending: '입금 확인 중',
  approved: '충전 완료',
  rejected: '거절됨',
  canceled: '취소함',
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * 코인 구매 (면접 1회 = 1코인). 지금은 계좌이체만 받는다.
 * 1) 코인 수를 고르고 2) 안내된 계좌로 입금한 뒤 3) 입금자 이름으로 구매 요청을 넣으면
 * 관리자가 입금을 확인하고 1~12시간 안에 이 계정에 코인을 넣어 준다.
 */
export default function CoinsPage() {
  const { coins, refresh } = useCoins();
  const { status } = useAuth();
  const [count, setCount] = useState(1);
  const [depositor, setDepositor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [empty] = useState(
    () => typeof window !== 'undefined' && new URL(window.location.href).searchParams.has('empty'),
  );
  useTrackOnce('coins_view', true, { empty });

  if (status === 'guest') return <LoginNeeded next="/coins" />;
  if (!coins) {
    return (
      <div className="page narrow">
        <p className="muted">코인 정보를 불러오는 중…</p>
      </div>
    );
  }
  if (!coins.enabled) {
    return (
      <div className="page narrow">
        <p className="muted">이 서버에는 로그인 기능이 꺼져 있어 코인 없이 면접할 수 있어요.</p>
      </div>
    );
  }

  const unitPrice = coins.unitPrice;
  const discount = Math.round((1 - unitPrice / COIN_LIST_PRICE) * 100);
  const total = unitPrice * count;
  const canSubmit = !!coins.bank && depositor.trim().length > 0 && !submitting;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await requestCoinPurchase(count, depositor.trim());
      track('purchase_request', { coins: count });
      setMessage({
        kind: 'ok',
        text: `구매 요청을 받았어요. 입금이 확인되면 ${CHARGE_WINDOW_TEXT} 안에 코인 ${count}개가 들어와요.`,
      });
      setDepositor('');
      await refresh();
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof ApiRequestError ? err.message : '요청하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      setSubmitting(false);
    }
  };

  const copyAccount = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ kind: 'error', text: `복사하지 못했어요. 직접 적어 주세요: ${text}` });
    }
  };

  const cancel = async (id: string) => {
    if (!window.confirm('이 구매 요청을 취소할까요? 이미 입금했다면 취소하지 말고 문의 메일로 알려 주세요.')) return;
    try {
      await cancelCoinPurchase(id);
      await refresh();
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof ApiRequestError ? err.message : '취소하지 못했어요.' });
    }
  };

  return (
    <div className="page narrow coins">
      <div className="page-head">
        <h2>코인 구매</h2>
        <p>면접 1회에 코인 1개를 써요. 지금은 계좌이체로 살 수 있어요.</p>
      </div>

      {empty && coins.balance === 0 && !coins.isAdmin && (
        <p className="coin-alert" role="alert">
          코인이 없어 면접을 시작하지 못했어요. 코인을 구매하면 바로 시작할 수 있어요.
        </p>
      )}

      <div className="card coin-summary">
        <div>
          <span className="muted small">내 코인</span>
          <strong className="coin-balance">{coins.isAdmin ? '관리자 · 코인 없이 면접' : `${coins.balance}개`}</strong>
        </div>
        <div className="coin-price">
          <span className="coin-discount">{discount}% 할인</span>
          <s className="muted">{formatWon(COIN_LIST_PRICE)}</s>
          <strong>1코인 {formatWon(unitPrice)}</strong>
        </div>
      </div>

      <form className="card coin-form" onSubmit={submit}>
        <div className="field">
          <span>1. 코인 수</span>
          <div className="coin-stepper">
            <button type="button" className="btn sm" onClick={() => setCount((c) => Math.max(1, c - 1))} disabled={count <= 1} aria-label="하나 줄이기">
              −
            </button>
            <output aria-live="polite">{count}개</output>
            <button
              type="button"
              className="btn sm"
              onClick={() => setCount((c) => Math.min(MAX_COINS_PER_PURCHASE, c + 1))}
              disabled={count >= MAX_COINS_PER_PURCHASE}
              aria-label="하나 늘리기"
            >
              +
            </button>
            <span className="muted small">한 번에 {MAX_COINS_PER_PURCHASE}개까지</span>
          </div>
          <p className="coin-total">
            입금할 금액 <b>{formatWon(total)}</b>
            <s className="muted small"> {formatWon(COIN_LIST_PRICE * count)}</s>
          </p>
        </div>

        <div className="field">
          <span>2. 아래 계좌로 입금</span>
          {coins.bank ? (
            <div className="coin-bank">
              {/* 누르면 '국민 9416…'처럼 은행과 계좌번호를 함께 복사한다 (은행 앱 붙여 넣기용) */}
              <button
                type="button"
                className="coin-account-btn"
                title="눌러서 은행과 계좌번호 복사"
                onClick={() => void copyAccount(`${coins.bank!.bankName} ${coins.bank!.accountNumber}`)}
              >
                <span>{coins.bank.bankName}</span>
                <b className="coin-account">{coins.bank.accountNumber}</b>
                <span className="coin-copy" aria-live="polite">
                  {copied ? '복사했어요' : '눌러서 복사'}
                </span>
              </button>
              {coins.bank.holder && <span>예금주 {coins.bank.holder}</span>}
            </div>
          ) : (
            <p className="hint warn">입금 계좌가 아직 준비되지 않았어요. 문의 메일로 알려 주세요.</p>
          )}
        </div>

        <label className="field">
          <span>3. 입금자 이름</span>
          <input
            value={depositor}
            onChange={(e) => setDepositor(e.target.value)}
            maxLength={MAX_DEPOSITOR_CHARS}
            placeholder="통장에 찍히는 이름 (예: 홍길동)"
            autoComplete="off"
          />
          <span className="hint">관리자가 이 이름과 금액으로 입금을 확인해요. 입금한 뒤에 요청해 주세요.</span>
        </label>

        {message && (
          <p className={message.kind === 'ok' ? 'coin-ok' : 'hint warn'} role={message.kind === 'ok' ? 'status' : 'alert'}>
            {message.text}
          </p>
        )}

        <div className="actions">
          <button className="btn primary" disabled={!canSubmit}>
            {submitting ? '요청하는 중…' : `${formatWon(total)} 입금했어요 · 구매 요청`}
          </button>
        </div>
        <p className="hint">
          입금이 확인되면 {CHARGE_WINDOW_TEXT} 안에 이 Google 계정으로 코인이 들어와요. 쓰지 않은 코인의 환불은 문의 메일로
          요청해 주세요.
        </p>
      </form>

      {coins.requests.length > 0 && (
        <section className="coin-history">
          <h4>구매 요청 내역</h4>
          <ul className="history-list">
            {coins.requests.map((r) => (
              <li key={r.id} className="history-card">
                <div className="coin-req">
                  <b>
                    코인 {r.coins}개 · {formatWon(r.amount)}
                  </b>
                  <span className="muted small">
                    {dateTime(r.createdAt)} · 입금자 {r.depositorName}
                    {r.adminMemo ? ` · ${r.adminMemo}` : ''}
                  </span>
                </div>
                <span className={`coin-status ${r.status}`}>{STATUS_LABEL[r.status]}</span>
                {r.status === 'pending' && (
                  <button className="link-btn danger" onClick={() => void cancel(r.id)}>
                    취소
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
