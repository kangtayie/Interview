'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Interviewer, { type InterviewerStatus } from '@/components/Interviewer';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { categoryClass } from '@/lib/category';
import { getInterviewerResponse } from '@/services/api';
import type { Question, Turn } from '@/types';

type Phase = 'asking' | 'ready' | 'answering' | 'thinking' | 'ending';

const RECOMMENDED_SEC = 90;

/**
 * 진행 단계
 * asking    : 면접관이 질문 중 (지금은 타이핑 효과, 추후 TTS 재생)
 * ready     : 질문 끝, 답변 시작 대기
 * answering : 답변 중 (지금은 텍스트 입력, 추후 마이크 녹음 + STT)
 * thinking  : 면접관이 답변을 듣고 반응/꼬리질문 생성 중 (API 호출)
 * ending    : 마지막 질문 종료
 */
export default function InterviewPage() {
  const { state, ready } = useInterview();
  if (!ready) return null;
  if (!state.setup || state.selected.length === 0) return <Redirect to="/questions" />;
  return <Interview />;
}

function Interview() {
  const router = useRouter();
  const { state, update } = useInterview();
  const { selected } = state;
  const setup = state.setup!;

  const [queue, setQueue] = useState<Question[]>(() => selected.map((q) => ({ ...q, isFollowUp: false })));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('asking');
  const [typed, setTyped] = useState('');
  const [reaction, setReaction] = useState('');
  const [answer, setAnswer] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const current = queue[idx];

  // 질문 타이핑 효과 (TODO(음성): TTS 재생으로 교체, 재생 완료 시 'ready')
  useEffect(() => {
    if (phase !== 'asking' || !current) return;
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setTyped(current.text.slice(0, i));
      if (i >= current.text.length) {
        clearInterval(timer);
        setPhase('ready');
      }
    }, 30);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, idx]);

  // 답변 타이머
  useEffect(() => {
    if (phase !== 'answering') return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns.length]);

  const skipTyping = () => {
    if (phase !== 'asking') return;
    setTyped(current.text);
    setPhase('ready');
  };

  const startAnswer = () => {
    // TODO(음성): 여기서 마이크 권한 요청 + 녹음 시작 (MediaRecorder / STT 스트리밍)
    setPhase('answering');
    setTimeout(() => answerRef.current?.focus(), 0);
  };

  const finishAnswer = async () => {
    // TODO(음성): 녹음 종료 → STT 결과를 answer로 사용
    const turn: Turn = {
      id: current.id,
      question: current.text,
      category: current.category,
      isFollowUp: Boolean(current.isFollowUp),
      answer: answer.trim(),
      durationSec: elapsed,
    };
    const nextTurns = [...turns, turn];
    setTurns(nextTurns);
    setPhase('thinking');
    setReaction('');

    const res = await getInterviewerResponse({
      setup,
      question: current,
      answer: turn.answer,
      turnIndex: nextTurns.length,
      history: nextTurns,
    });

    let nextQueue = queue;
    if (res.followUp) {
      const followUp: Question = {
        id: `${current.id}-follow-${idx}`,
        category: '꼬리질문',
        text: res.followUp,
        source: null,
        isFollowUp: true,
      };
      nextQueue = [...queue.slice(0, idx + 1), followUp, ...queue.slice(idx + 1)];
      setQueue(nextQueue);
    }

    setAnswer('');
    setElapsed(0);

    if (idx + 1 >= nextQueue.length) {
      setReaction('수고하셨습니다. 이것으로 면접을 마치겠습니다.');
      setPhase('ending');
      update({ turns: nextTurns, result: null });
      setTimeout(() => router.push('/result'), 1800);
      return;
    }

    setReaction(res.reaction);
    setTyped('');
    setIdx(idx + 1);
    setPhase('asking');
  };

  const quit = () => {
    if (window.confirm('면접을 중단할까요? 진행한 내용은 저장되지 않습니다.')) {
      router.push('/questions');
    }
  };

  const interviewerStatus: InterviewerStatus =
    phase === 'asking'
      ? 'speaking'
      : phase === 'answering'
        ? 'listening'
        : phase === 'thinking'
          ? 'thinking'
          : 'idle';

  const total = queue.length;
  const overTime = elapsed > RECOMMENDED_SEC;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <div className="page wide interview">
      <div className="interview-top">
        <div className="progress-text">
          질문 <b>{Math.min(idx + 1, total)}</b> / {total}
          <span className="muted small"> · {setup.company} {setup.role}</span>
        </div>
        <div className="progress-bar">
          <div style={{ width: `${(turns.length / total) * 100}%` }} />
        </div>
        <button className="btn ghost sm" onClick={quit}>
          면접 종료
        </button>
      </div>

      <div className="split">
        <section className="stage card">
          <Interviewer status={interviewerStatus} />

          <div className="bubble-area">
            {reaction && <p className="reaction">{reaction}</p>}

            {phase !== 'ending' && current && (
              <div className="bubble" onClick={skipTyping} title="클릭하면 바로 표시">
                <span className={`chip ${categoryClass(current.category)}`}>
                  {current.category}
                </span>
                <p>
                  {typed}
                  {phase === 'asking' && <span className="caret" />}
                </p>
              </div>
            )}
            {phase === 'thinking' && <p className="muted small">면접관이 답변을 검토하고 있어요…</p>}
          </div>

          <div className="answer-area">
            {phase === 'ready' && (
              <button className="mic-btn" onClick={startAnswer}>
                <span className="mic-icon">🎤</span>
                답변 시작
              </button>
            )}

            {phase === 'answering' && (
              <>
                <div className="rec-row">
                  <span className="rec-dot" /> 답변 중
                  <span className={overTime ? 'timer over' : 'timer'}>
                    {mm}:{ss}
                  </span>
                  <span className="muted small">권장 {RECOMMENDED_SEC}초</span>
                </div>
                <div className="time-bar">
                  <div
                    className={overTime ? 'over' : ''}
                    style={{ width: `${Math.min(100, (elapsed / RECOMMENDED_SEC) * 100)}%` }}
                  />
                </div>
                <textarea
                  ref={answerRef}
                  rows={5}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="음성 인식은 추후 연결됩니다. 지금은 답변을 입력해 주세요."
                />
                <button className="btn primary block" onClick={finishAnswer}>
                  답변 완료
                </button>
              </>
            )}

            {phase === 'ending' && <div className="loader small" />}
          </div>
        </section>

        <aside className="card sticky log">
          <h4>대화 기록</h4>
          {turns.length === 0 ? (
            <p className="muted small">답변을 마치면 여기에 기록돼요.</p>
          ) : (
            <ul>
              {turns.map((t, i) => (
                <li key={i}>
                  <p className="log-q">
                    {t.isFollowUp && <span className="chip follow">꼬리</span>} Q. {t.question}
                  </p>
                  <p className="log-a">{t.answer || '(답변 없음)'}</p>
                </li>
              ))}
            </ul>
          )}
          <div ref={logEndRef} />
        </aside>
      </div>
    </div>
  );
}
