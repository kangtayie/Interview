'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';
import { MAX_RESUME_CHARS, MAX_ROLE_CHARS, MIN_RESUME_CHARS, QUESTION_COUNT } from '@/schemas';
import { ApiRequestError, generateQuestions } from '@/services/api';
import type { InterviewSession } from '@/types';

const SAMPLE_RESUME = `저는 대학 시절 교내 앱 개발 동아리에서 팀장을 맡아 6명의 팀원과 함께 학식 메뉴 알림 서비스를 만들었습니다.
초기에는 일정 관리가 되지 않아 마감이 계속 밀렸지만, 주 1회 스프린트 회의를 도입해 개발 속도를 2배 가까이 끌어올렸습니다.
출시 후 3개월 만에 사용자 1,200명을 모았고, 사용자 피드백을 반영해 알림 기능을 개선했습니다.
이 경험을 통해 기술보다 중요한 것은 팀원 간의 소통과 명확한 목표 설정이라는 것을 배웠습니다.
입사 후에는 사용자의 목소리에 귀 기울이며 서비스를 빠르게 개선하는 개발자가 되고 싶습니다.`;

/** 입력 화면 (F1): 지원 직무와 자소서를 받아 질문 QUESTION_COUNT개를 만든다 */
export default function SetupPage() {
  const { ready } = useInterview();
  if (!ready) return null;
  return <SetupForm />;
}

function SetupForm() {
  const router = useRouter();
  const { session, startSession } = useInterview();

  const [role, setRole] = useState(session?.role ?? '');
  const [resumeText, setResumeText] = useState(session?.resumeText ?? '');
  const [fileName, setFileName] = useState('');
  const [fileNotice, setFileNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resumeLength = resumeText.trim().length;
  const canSubmit = role.trim().length > 0 && resumeLength >= MIN_RESUME_CHARS && !submitting;

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    if (/\.(txt|md)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        setResumeText(String(reader.result));
        setFileNotice('');
      };
      reader.readAsText(file, 'utf-8');
    } else {
      // TODO(#21): PDF를 base64로 보내 서버에서 Claude document 블록으로 처리
      setFileNotice('PDF 업로드는 준비 중이에요. 지금은 아래에 자소서 내용을 붙여넣어 주세요.');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    try {
      const { questions, notice } = await generateQuestions(role.trim(), resumeText.trim());
      const newSession: InterviewSession = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        status: 'in_progress',
        role: role.trim(),
        resumeText: resumeText.trim(),
        resumeFileName: null,
        turns: questions.map((question) => ({
          question,
          answer: null,
          followUp: null,
          metrics: null,
          feedback: null,
        })),
      };
      startSession(newSession, notice);
      router.push('/check');
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '질문을 만들지 못했어요. 다시 시도해 주세요.',
      );
      setSubmitting(false);
    }
  };

  return (
    <form className="page narrow" onSubmit={handleSubmit}>
      <div className="page-head">
        <h2>면접 정보 입력</h2>
        <p>지원 직무와 자기소개서를 바탕으로 면접 질문 {QUESTION_COUNT}개를 만들어 드려요.</p>
      </div>

      <div className="card">
        <label className="field">
          <span>지원 직무</span>
          <input
            value={role}
            maxLength={MAX_ROLE_CHARS}
            onChange={(e) => setRole(e.target.value)}
            placeholder="예: 프론트엔드 개발자"
          />
        </label>
      </div>

      <div className="card">
        <div className="field">
          <div className="field-row">
            <span>자기소개서</span>
            <button type="button" className="link-btn" onClick={() => setResumeText(SAMPLE_RESUME)}>
              예시 자소서 넣기
            </button>
          </div>

          <label className="dropzone">
            <input type="file" accept=".txt,.md,.pdf" onChange={handleFile} hidden />
            <span className="dropzone-icon">📄</span>
            <span>{fileName || '파일 업로드 (.txt, .md, .pdf)'}</span>
          </label>
          {fileNotice && <p className="hint warn">{fileNotice}</p>}

          <textarea
            rows={10}
            value={resumeText}
            maxLength={MAX_RESUME_CHARS}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="자기소개서 내용을 붙여넣어 주세요."
          />
          <p className="hint">
            {resumeLength}자
            {resumeLength < MIN_RESUME_CHARS && ` · 최소 ${MIN_RESUME_CHARS}자 이상 입력해 주세요`}
          </p>
        </div>
      </div>

      {error && <p className="hint warn">{error}</p>}

      <div className="actions">
        <button type="button" className="btn ghost" onClick={() => router.push('/')}>
          이전
        </button>
        <button type="submit" className="btn primary" disabled={!canSubmit}>
          {submitting ? '질문 만드는 중…' : '질문 만들고 장비 점검하기 →'}
        </button>
      </div>
    </form>
  );
}
