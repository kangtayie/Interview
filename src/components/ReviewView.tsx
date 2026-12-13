'use client';

import Link from 'next/link';
import { useState } from 'react';
import AnswerVideo from '@/components/AnswerVideo';
import { useStartNewInterview } from '@/lib/useStartNewInterview';
import type { Answer, InterviewSession } from '@/types';

/**
 * 면접 한 회차 다시 보기 (F5): 질문을 고르면 영상·받아쓴 글·말하기 지표·피드백을 한 화면에 보여 준다.
 * 방금 끝낸 면접(/review)과 지난 면접(/history/[id])이 같이 쓴다.
 *
 * 지금은 받아쓴 글(현재는 직접 입력한 답변)만 채워져 있다.
 * - #14 답변 영상: 이 브라우저(IndexedDB)에서 재생하고, 원하는 영상만 내 컴퓨터에 저장
 * - #16 말하기 지표 → 지표 자리
 * - #13 피드백 → 피드백 자리 (지금은 보고서 샘플 /feedback 로 가는 링크)
 * - #19 다시 보기 화면 완성
 */
const seconds = (answer: Answer | null) => (answer ? Math.round(answer.durationMs / 1000) : 0);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** 내려받을 파일 이름: 면접_직무_날짜_Q1_답변 (파일 이름에 못 쓰는 글자는 뺀다) */
function videoFileName(session: InterviewSession, n: number, part: 'main' | 'follow') {
  const date = session.createdAt.slice(0, 10);
  const role = session.role.replace(/[\\/:*?"<>|\s]+/g, '_');
  return `면접_${role}_${date}_Q${n}_${part === 'main' ? '답변' : '꼬리질문답변'}`;
}

export default function ReviewView({ session }: { session: InterviewSession }) {
  const { start: newInterview, starting } = useStartNewInterview();
  const [selected, setSelected] = useState(0);
  const turns = session.turns;
  const turn = turns[selected];

  return (
    <div className="page wide">
      <div className="page-head">
        <h2>{session.role} 면접</h2>
        <p>{formatDate(session.createdAt)} · 질문을 골라 내 답변을 확인하세요.</p>
      </div>

      <div className="split">
        <section className="card feedback">
          <header>
            <span className="chip resume">질문 {selected + 1}</span>
          </header>
          <h4>{turn.question.text}</h4>

          <h5>내 답변 · {seconds(turn.answer)}초</h5>
          <AnswerVideo
            key={`${selected}-main`}
            videoKey={turn.answer?.videoKey ?? null}
            fileName={videoFileName(session, selected + 1, 'main')}
          />
          <blockquote>{turn.answer?.transcript || '(답변 없음)'}</blockquote>

          {turn.followUp && (
            <>
              <h5>
                <span className="chip follow">꼬리질문</span> {turn.followUp.question}
              </h5>
              {turn.followUp.answer && (
                <AnswerVideo
                  key={`${selected}-follow`}
                  videoKey={turn.followUp.answer.videoKey}
                  fileName={videoFileName(session, selected + 1, 'follow')}
                />
              )}
              <blockquote>{turn.followUp.answer?.transcript || '(답변 없음)'}</blockquote>
            </>
          )}

          {/* TODO(#16): 말하기 지표 */}
          <div className="placeholder small">말하기 지표 (준비 중)</div>
          {/* TODO(#13): 기준별 점수와 문장 단위 개선점 */}
          <div className="report-entry-link">
            <span>면접이 끝나면 이런 피드백 보고서를 받게 돼요.</span>
            <Link href="/feedback" className="btn sm">
              피드백 보고서 샘플 보기
            </Link>
          </div>
        </section>

        <aside className="card sticky log">
          <h4>질문 목록</h4>
          <ul>
            {turns.map((t, i) => (
              <li key={t.question.id}>
                <button
                  className={i === selected ? 'link-btn review-item active' : 'link-btn review-item'}
                  onClick={() => setSelected(i)}
                >
                  Q{i + 1}. {t.question.text}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="actions">
        <button className="btn primary" onClick={() => void newInterview()} disabled={starting}>
          {starting ? '시작하는 중…' : '새 면접 시작'}
        </button>
      </div>
    </div>
  );
}
