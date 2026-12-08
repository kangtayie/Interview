'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Interviewer, { type InterviewerStatus } from '@/components/Interviewer';
import SelfTile from '@/components/SelfTile';
import Redirect from '@/components/Redirect';
import { useInterview } from '@/context/InterviewContext';
import { useMedia } from '@/context/MediaContext';
import { useAnswerRecorder } from '@/hooks/useAnswerRecorder';
import { useInterviewerVoice, VOICE_ENGINE_LABELS } from '@/hooks/useInterviewerVoice';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { track, useTrackOnce } from '@/lib/analytics';
import { playGo, playTick } from '@/lib/beep';
import { isQuotaError, requestPersistentStorage, saveVideo, videoKeyFor } from '@/lib/historyStore';
import { ANSWER_TIME_MS, SELF_INTRO_TIME_MS } from '@/schemas';
import { getFollowUp } from '@/services/api';
import type { Answer, InterviewSession } from '@/types';

/**
 * 면접 진행 (F3).
 *
 * 질문마다: 본 질문 → 답변 → 압박형 꼬리질문 → 답변, 이것을 질문 수(QUESTION_COUNT)만큼 반복한다.
 *
 * 진행 단계
 * asking    : 면접관이 질문을 소리 내어 읽는 중 (AI 음성 → 브라우저 음성 → 글만, #11·#33)
 * ready     : 질문 끝, 3초 세고 저절로 답변 시작 (버튼을 누르면 바로 시작)
 * answering : 답변 중 (받아쓰기, 직접 고치거나 입력도 가능. 영상은 녹화해 이 브라우저에만 저장, #14)
 * thinking  : 꼬리질문을 받아 오는 중 (POST /api/follow-up, #8·#17)
 * ending    : 마지막 질문 끝
 */
type Phase = 'asking' | 'ready' | 'answering' | 'thinking' | 'ending';
type Part = 'main' | 'follow';

/** 이 질문의 답변 시간(초). "1분 자기소개" 같은 자기소개 질문은 60초, 나머지는 90초 */
function answerSecFor(question: string, part: Part): number {
  const ms = part === 'main' && /자기\s?소개/.test(question) ? SELF_INTRO_TIME_MS : ANSWER_TIME_MS;
  return ms / 1000;
}
/** 남은 시간이 이 초 이하면 빨갛게 깜빡여 서두르게 한다 */
const URGENT_SEC = 10;
/** 질문을 다 읽은 뒤 답변이 저절로 시작되기까지 세는 초 */
const COUNTDOWN_SEC = 3;
/** 다음 본 질문 앞에 붙이는 말 */
const REACTIONS = ['알겠습니다.', '네, 다음 질문입니다.', '네.'];
/** 압박형 꼬리질문 앞에 붙이는 말. 칭찬·맞장구 없이 바로 짚는다 */
const FOLLOW_REACTIONS = ['잠깐만요.', '그 부분 짚고 넘어가겠습니다.', '음, 그런데요.'];

/** promise가 끝나기를 기다리되, 최소 minMs는 머물고 최대 maxMs가 지나면 그냥 넘어간다 */
async function settleBetween(promise: Promise<unknown>, minMs: number, maxMs: number) {
  const started = Date.now();
  await Promise.race([promise, new Promise((r) => setTimeout(r, maxMs))]);
  const left = minMs - (Date.now() - started);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
}

/** 새로고침해도 이어서 할 수 있게, 아직 답하지 않은 첫 자리를 찾는다 */
function findResumePoint(session: InterviewSession): { index: number; part: Part } | null {
  for (let i = 0; i < session.turns.length; i++) {
    const t = session.turns[i];
    if (!t.answer || !t.followUp) return { index: i, part: 'main' };
    if (!t.followUp.answer) return { index: i, part: 'follow' };
  }
  return null;
}

export default function InterviewPage() {
  const { ready, session } = useInterview();
  const { stream, allOn } = useMedia();
  // 들어올 때의 스트림만 본다. 면접을 끝내며 카메라를 끈 뒤에 장비 점검으로 되돌아가지 않게 하기 위함
  const [initialStream] = useState(allOn ? stream : null);
  if (!ready) return null;
  if (!session) return <Redirect to="/setup" />;
  const start = findResumePoint(session);
  if (!start) return <Redirect to="/review" />;
  // 카메라·마이크가 둘 다 켜져 있지 않으면 (새로고침 등) 다시 점검한 뒤 이어서 한다
  if (!initialStream) return <Redirect to="/check" />;
  return <Interview startIndex={start.index} startPart={start.part} stream={initialStream} />;
}

function Interview({
  startIndex,
  startPart,
  stream,
}: {
  startIndex: number;
  startPart: Part;
  stream: MediaStream;
}) {
  const router = useRouter();
  const { session, updateTurn, completeSession } = useInterview();
  const { stop: stopMedia } = useMedia();
  const turns = session!.turns;

  const [index, setIndex] = useState(startIndex);
  const [part, setPart] = useState<Part>(startPart);
  const [phase, setPhase] = useState<Phase>('asking');
  const [typed, setTyped] = useState('');
  const [reaction, setReaction] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState(COUNTDOWN_SEC);
  const [saving, setSaving] = useState(false);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  // 받아쓴 문장을 이어 붙이고, 답변 완료 때 최신 글을 읽기 위해 ref에도 둔다
  const answerTextRef = useRef('');
  const speech = useSpeechRecognition();
  const { voice, engine: voiceEngine } = useInterviewerVoice();
  const recorder = useAnswerRecorder();
  /** 질문 앞에 붙여 읽을 맞장구 ("네, 잘 들었습니다.") */
  const spokenPrefixRef = useRef('');
  const [notice, setNotice] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  const turn = turns[index];
  const questionText = part === 'main' ? turn.question.text : (turn.followUp?.question ?? '');
  const answerSec = answerSecFor(questionText, part);

  // 질문을 소리 내어 읽으며 글자를 띄운다. 읽기와 글자가 모두 끝나면 'ready' (#11)
  // 화면을 떠나거나 말풍선을 눌러 건너뛰면 정리 함수가 읽기를 멈춘다
  useEffect(() => {
    if (phase !== 'asking' || !questionText) return;
    let cancelled = false;
    let typedDone = false;
    let spokenDone = false;
    const maybeReady = () => {
      if (!cancelled && typedDone && spokenDone) setPhase('ready');
    };

    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setTyped(questionText.slice(0, i));
      if (i >= questionText.length) {
        clearInterval(timer);
        typedDone = true;
        maybeReady();
      }
    }, 40);

    const prefix = spokenPrefixRef.current;
    void voice
      .speak(prefix ? `${prefix} ${questionText}` : questionText, part === 'follow' ? 'firm' : 'calm')
      .catch(() => undefined)
      .finally(() => {
        spokenDone = true;
        maybeReady();
      });

    return () => {
      cancelled = true;
      clearInterval(timer);
      voice.cancel();
    };
  }, [phase, questionText, voice, part]);

  // 이어서 하는 면접인지 함께 남긴다 (#55)
  useTrackOnce('interview_start', true, { resumed: startIndex > 0 || startPart !== 'main' });

  // 영상을 저장하기 전에, 공간이 부족해도 브라우저가 먼저 지우지 않게 요청해 둔다
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // 답변 시간
  useEffect(() => {
    if (phase !== 'answering') return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const answeredCount = turns.filter((t) => t.followUp?.answer).length;
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [answeredCount, part]);

  const skipTyping = () => {
    if (phase !== 'asking') return;
    setTyped(questionText);
    setPhase('ready');
  };

  const changeAnswerText = (text: string) => {
    answerTextRef.current = text;
    setAnswerText(text);
  };

  const startAnswer = () => {
    playGo();
    recorder.start(stream);
    changeAnswerText('');
    setPhase('answering');
    if (speech.supported) {
      speech.start((text) => {
        const prev = answerTextRef.current.trimEnd();
        changeAnswerText(prev ? `${prev} ${text}` : text);
      });
    } else {
      setTimeout(() => answerRef.current?.focus(), 0);
    }
  };

  // 카운트다운 타이머가 항상 최신 startAnswer를 부르게 한다
  const startAnswerRef = useRef(startAnswer);
  useEffect(() => {
    startAnswerRef.current = startAnswer;
  });

  // 질문을 다 읽으면 3, 2, 1을 "삡" 소리와 함께 세고, "삐-" 소리와 함께 저절로 답변을 시작한다
  useEffect(() => {
    if (phase !== 'ready') return;
    let left = COUNTDOWN_SEC;
    playTick();
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) {
        setCountdown(left);
        playTick();
        return;
      }
      clearInterval(timer);
      startAnswerRef.current();
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  /** 다음 질문을 읽기 시작 */
  const ask = (nextIndex: number, nextPart: Part) => {
    const list = nextPart === 'follow' ? FOLLOW_REACTIONS : REACTIONS;
    const reactionText = list[nextIndex % list.length];
    spokenPrefixRef.current = reactionText;
    setReaction(reactionText);
    setTyped('');
    setCountdown(COUNTDOWN_SEC);
    setIndex(nextIndex);
    setPart(nextPart);
    setPhase('asking');
  };

  const finishAnswer = async () => {
    if (saving) return;
    setSaving(true);
    // 마지막으로 말한 문장까지 확정되기를 기다리고, 녹화를 멈춰 영상을 받는다
    const [segments, blob] = await Promise.all([speech.stop(), recorder.stop()]);
    const videoKey = blob ? await storeVideo(blob) : null;
    const answer: Answer = {
      transcript: answerTextRef.current.trim(),
      segments,
      durationMs: elapsed * 1000,
      videoKey,
    };
    changeAnswerText('');
    setElapsed(0);
    setSaving(false);

    if (part === 'main') {
      updateTurn(index, { answer });
      setPhase('thinking');
      setReaction('');
      const { followUp, latencyMs, notice: followUpNotice } = await getFollowUp(
        session!.role,
        turn.question,
        answer.transcript,
      );
      setNotice(followUpNotice);
      updateTurn(index, { followUp: { question: followUp, answer: null, latencyMs } });
      ask(index, 'follow');
      return;
    }

    updateTurn(index, { followUp: { ...turn.followUp!, answer } });
    if (index + 1 >= turns.length) {
      stopMedia(); // 답변이 다 끝났으니 바로 카메라를 끈다
      completeSession();
      track('interview_complete');
      const closing = '수고하셨습니다. 이것으로 면접을 마치겠습니다.';
      setReaction(closing);
      setPhase('ending');
      // 마무리 인사를 읽은 뒤 넘어간다. 소리가 늦어도 최대 8초 뒤에는 넘어간다
      await settleBetween(voice.speak(closing).catch(() => undefined), 1800, 8000);
      router.push('/review');
      return;
    }
    ask(index + 1, 'main');
  };

  /** 답변 영상을 이 브라우저에 저장하고 키를 돌려준다. 실패하면 안내하고 null (면접은 계속한다) */
  const storeVideo = async (blob: Blob): Promise<string | null> => {
    const key = videoKeyFor(session!.id, turn.question.id, part);
    try {
      await saveVideo({
        key,
        sessionId: session!.id,
        blob,
        mimeType: blob.type,
        createdAt: new Date().toISOString(),
      });
      return key;
    } catch (err) {
      setNotice(
        isQuotaError(err)
          ? '저장 공간이 부족해 이 답변 영상은 저장하지 못했어요. 지난 면접 영상을 지우면 다시 저장할 수 있어요.'
          : '이 답변 영상은 저장하지 못했어요. 답변 글은 그대로 남아요.',
      );
      return null;
    }
  };

  // 답변 시간이 끝나면 저절로 답변을 마친다 (녹화·받아쓰기도 여기서 멈춘다)
  const finishAnswerRef = useRef(finishAnswer);
  useEffect(() => {
    finishAnswerRef.current = finishAnswer;
  });
  useEffect(() => {
    if (phase === 'answering' && elapsed >= answerSec) void finishAnswerRef.current();
  }, [phase, elapsed, answerSec]);

  const quit = () => {
    if (window.confirm('면접을 중단할까요? 지금까지 답한 내용은 남아 있어요.')) {
      void speech.stop();
      void recorder.stop();
      voice.cancel();
      stopMedia();
      router.push('/');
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

  const remaining = Math.max(0, answerSec - elapsed);
  const urgent = remaining <= URGENT_SEC;
  const warn = !urgent && remaining <= answerSec * 0.3;
  const timeState = urgent ? 'urgent' : warn ? 'warn' : '';

  return (
    <div className="page wide interview">
      <div className="interview-top">
        <div className="progress-text">
          질문 <b>{index + 1}</b> / {turns.length}
          <span className="muted small"> · {session!.role}</span>
          <span className={`voice-chip ${voiceEngine}`}>{VOICE_ENGINE_LABELS[voiceEngine]}</span>
        </div>
        <div className="progress-bar">
          <div style={{ width: `${(answeredCount / turns.length) * 100}%` }} />
        </div>
        <button className="btn sm" onClick={quit}>
          면접 종료
        </button>
      </div>

      {/* 화상통화 화면: 면접관과 나를 나란히, 질문은 아래 자막으로 */}
      <section className="call">
        <div className="call-grid">
          <Interviewer status={interviewerStatus} getPose={() => voice.pose()} />
          <SelfTile stream={stream} answering={phase === 'answering'} />
        </div>

        <div className="call-caption" aria-live="polite">
          {reaction && <p className="reaction">{reaction}</p>}
          {phase !== 'ending' && phase !== 'thinking' && (
            <div className="bubble" onClick={skipTyping} title="누르면 읽기를 멈추고 바로 답변할 수 있어요">
              <span className={part === 'follow' ? 'chip follow' : 'chip resume'}>
                {part === 'follow' ? '꼬리질문' : `질문 ${index + 1}`}
              </span>
              <p>
                {typed}
                {phase === 'asking' && <span className="caret" />}
              </p>
            </div>
          )}
          {phase === 'thinking' && <p className="reaction">면접관이 답변을 듣고 있어요…</p>}
        </div>
      </section>

      <div className="split">
        <section className="stage card">
          {notice && phase !== 'thinking' && <p className="muted small">{notice}</p>}
          <div className="answer-area">
            {phase === 'asking' && (
              <p className="muted answer-wait">면접관의 질문을 끝까지 들어 주세요. 위 자막을 누르면 바로 답할 수 있어요.</p>
            )}
            {phase === 'thinking' && <p className="muted answer-wait">답변을 정리하고 있어요…</p>}
            {phase === 'ready' && (
              <button className="mic-btn" onClick={startAnswer} title="누르면 바로 답변을 시작해요">
                <span key={countdown} className="mic-icon countdown" aria-live="assertive">
                  {countdown}
                </span>
                {countdown}초 뒤 답변 시작
                <span className="muted small">누르면 바로 시작해요</span>
              </button>
            )}

            {phase === 'answering' && (
              <>
                <div className="rec-row">
                  <span className="rec-dot" />{' '}
                  {recorder.recording ? (speech.listening ? '녹화·받아쓰기 중' : '녹화 중') : speech.listening ? '듣는 중' : '답변 중'}
                  <span className={`timer ${timeState}`} aria-live={urgent ? 'assertive' : 'off'}>
                    <b>{remaining}</b>초 남음
                  </span>
                </div>
                <div className={`time-bar ${timeState}`}>
                  <div style={{ width: `${(remaining / answerSec) * 100}%` }} />
                </div>
                <textarea
                  ref={answerRef}
                  rows={5}
                  value={answerText}
                  onChange={(e) => changeAnswerText(e.target.value)}
                  placeholder={
                    speech.supported && !speech.error
                      ? '말씀하시면 여기에 받아써져요. 틀린 글자는 직접 고칠 수 있어요.'
                      : '답변을 입력해 주세요.'
                  }
                />
                {speech.interim && (
                  <p className="speech-interim" aria-live="polite">
                    {speech.interim}
                  </p>
                )}
                {!speech.supported && (
                  <p className="speech-error" role="alert">
                    이 브라우저는 받아쓰기를 지원하지 않아요. Chrome에서 열거나 답변을 직접 입력해 주세요.
                  </p>
                )}
                {speech.error && (
                  <p className="speech-error" role="alert">
                    {speech.error}
                  </p>
                )}
                {recorder.error && (
                  <p className="speech-error" role="alert">
                    {recorder.error}
                  </p>
                )}
                <button className="btn primary block" onClick={finishAnswer} disabled={saving}>
                  {saving ? '정리하는 중…' : '답변 완료'}
                </button>
              </>
            )}

            {phase === 'ending' && <div className="loader small" />}
          </div>
        </section>

        <aside className="card sticky log">
          <h4>대화 기록</h4>
          {!turns.some((t) => t.answer) ? (
            <p className="muted small">답변을 마치면 여기에 기록돼요.</p>
          ) : (
            <ul>
              {turns.map((t, i) =>
                t.answer ? (
                  <li key={t.question.id}>
                    <p className="log-q">
                      Q{i + 1}. {t.question.text}
                    </p>
                    <p className="log-a">{t.answer.transcript || '(답변 없음)'}</p>
                    {t.followUp?.answer && (
                      <>
                        <p className="log-q">
                          <span className="chip follow">꼬리</span> {t.followUp.question}
                        </p>
                        <p className="log-a">{t.followUp.answer.transcript || '(답변 없음)'}</p>
                      </>
                    )}
                  </li>
                ) : null,
              )}
            </ul>
          )}
          <div ref={logEndRef} />
        </aside>
      </div>
    </div>
  );
}
