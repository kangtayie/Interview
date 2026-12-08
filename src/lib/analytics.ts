'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCoins } from '@/context/CoinContext';
import type { AnalyticsEventBody, AnalyticsEventName } from '@/types';

/**
 * 이용 기록 (#55). 관리자 통계(/admin/stats)에서 방문·유입 경로·단계별 이탈을 보려고 남긴다.
 *
 * - 방문자는 이 브라우저에 저장한 무작위 번호로만 구분한다. IP·이름·이메일은 보내지 않는다.
 * - 30분 넘게 쉬었다가 다시 오면 새 방문으로 센다. 화면이 보이는 동안은 방문이 이어진다.
 * - 유입 경로는 처음 들어왔을 때 한 번만 정한다: ?from=값 > 에브리타임 > 다른 사이트 > direct.
 * - 기록은 우리 서버(POST /api/events)로만 보낸다. 실패해도 화면 동작에는 영향을 주지 않는다.
 * - 관리자 계정이 쓴 브라우저는 보내지 않는다 (서버·DB도 한 번 더 막는다).
 */

const STORE_KEY = 'aiin.analytics.v1';
/** 이만큼 쉬었다가 다시 오면 새 방문 */
const VISIT_GAP_MS = 30 * 60 * 1000;
/** 로그인 버튼을 누르고 이 안에 로그인이 끝나야 '로그인 완료'로 센다 */
const LOGIN_WAIT_MS = 30 * 60 * 1000;
/** 화면이 보이는 동안 방문 시계를 이만큼마다 갱신한다 (긴 면접이 새 방문으로 끊기지 않게) */
const KEEP_ALIVE_MS = 5 * 60 * 1000;

type Props = Record<string, string | number | boolean>;

interface Visit {
  id: string;
  /** 마지막으로 활동한 시각 (ms) */
  last: number;
  isReturn: boolean;
}

interface Store {
  visitorId: string;
  source: string;
  visit: Visit | null;
  /** 관리자 브라우저면 true: 더는 보내지 않는다 */
  off?: boolean;
  /** 로그인 버튼을 누른 시각 */
  loginAt?: number;
}

/** 처음 들어온 경로 */
function firstSource(): string {
  const from = new URL(window.location.href).searchParams
    .get('from')
    ?.toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 30);
  if (from) return from;

  let host = '';
  try {
    host = document.referrer ? new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, '') : '';
  } catch {
    // 읽지 못하는 referrer는 없는 것으로 본다
  }
  if (!host) return 'direct';
  if (host.includes('everytime')) return 'eta';
  // 우리 사이트, 로그인 중에 거친 곳은 유입 경로가 아니다
  const ours = window.location.hostname.replace(/^www\./, '');
  if (host === ours || host === 'accounts.google.com' || host.endsWith('.supabase.co')) return 'direct';
  return host.replace(/[^a-z0-9.-]/g, '').slice(0, 60) || 'direct';
}

function deviceKind(): AnalyticsEventBody['device'] {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  return touch || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
}

/** 저장해 둔 기록 정보. 처음이면 만든다. 저장소를 쓸 수 없으면 null (기록하지 않음) */
function readStore(): Store | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Store | null;
    if (saved && typeof saved.visitorId === 'string' && typeof saved.source === 'string') return saved;
    const store: Store = { visitorId: crypto.randomUUID(), source: firstSource(), visit: null };
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return store;
  } catch {
    return null;
  }
}

function writeStore(store: Store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 저장하지 못해도 화면은 그대로 쓴다
  }
}

function send(body: AnalyticsEventBody) {
  const json = JSON.stringify(body);
  // 로그인 버튼처럼 화면을 떠나는 순간에도 가도록 sendBeacon을 먼저 쓴다
  if (navigator.sendBeacon?.('/api/events', json)) return;
  fetch('/api/events', { method: 'POST', body: json, keepalive: true }).catch(() => {});
}

/**
 * 이벤트 1건을 기록한다. 새 방문이 시작되면 visit_start를 먼저 보낸다.
 * track('visit_start')는 새 방문일 때만 보내고, 아니면 방문 시계만 갱신한다.
 */
export function track(event: AnalyticsEventName, props?: Props) {
  try {
    const store = readStore();
    if (!store || store.off) return;

    const now = Date.now();
    const started = !store.visit || now - store.visit.last > VISIT_GAP_MS;
    if (started) store.visit = { id: crypto.randomUUID(), last: now, isReturn: store.visit !== null };
    else store.visit!.last = now;
    writeStore(store);

    const base = {
      visitorId: store.visitorId,
      visitId: store.visit!.id,
      path: window.location.pathname.slice(0, 200),
      source: store.source,
      device: deviceKind(),
      isReturn: store.visit!.isReturn,
    };
    if (started && event !== 'visit_start') send({ ...base, event: 'visit_start' });
    if (event !== 'visit_start' || started) send({ ...base, event, props });
  } catch {
    // 기록은 실패해도 조용히 넘어간다
  }
}

/** 로그인 버튼 클릭. 돌아와서 로그인이 확인되면 login_complete를 보낸다 (useAnalyticsVisit) */
export function trackLoginClick(where: 'home' | 'sidebar' | 'login_needed') {
  track('login_click', { where });
  const store = readStore();
  if (store) writeStore({ ...store, loginAt: Date.now() });
}

/** 화면에 들어왔을 때 한 번만 기록한다 (개발 모드에서 effect가 두 번 돌아도 한 번) */
export function useTrackOnce(event: AnalyticsEventName, when = true, props?: Props) {
  const sent = useRef(false);
  useEffect(() => {
    if (!when || sent.current) return;
    sent.current = true;
    track(event, props);
  }, [event, when, props]);
}

/** 모든 화면에 한 번 둔다 (AppShell): 방문 시작, 방문 이어 가기, 로그인 완료, 관리자 끄기 */
export function useAnalyticsVisit() {
  const pathname = usePathname();
  const { status } = useAuth();
  const { coins } = useCoins();
  const isAdmin = coins?.isAdmin === true;

  useEffect(() => {
    if (!isAdmin) return;
    const store = readStore();
    if (store) writeStore({ ...store, off: true });
  }, [isAdmin]);

  // 화면을 옮길 때마다 방문 시계를 갱신한다 (30분 넘게 쉬었으면 새 방문)
  useEffect(() => {
    track('visit_start');
  }, [pathname]);

  useEffect(() => {
    const keepAlive = () => {
      if (document.visibilityState === 'visible') track('visit_start');
    };
    const timer = window.setInterval(keepAlive, KEEP_ALIVE_MS);
    document.addEventListener('visibilitychange', keepAlive);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', keepAlive);
    };
  }, []);

  useEffect(() => {
    if (status !== 'signedIn') return;
    const store = readStore();
    if (!store?.loginAt) return;
    const recent = Date.now() - store.loginAt < LOGIN_WAIT_MS;
    writeStore({ ...store, loginAt: undefined });
    if (recent) track('login_complete');
  }, [status]);
}
