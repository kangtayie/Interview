'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';
import type { InterviewSetup, InterviewType } from '@/types';

const SAMPLE_RESUME = `저는 대학 시절 교내 앱 개발 동아리에서 팀장을 맡아 6명의 팀원과 함께 학식 메뉴 알림 서비스를 만들었습니다.
초기에는 일정 관리가 되지 않아 마감이 계속 밀렸지만, 주 1회 스프린트 회의를 도입해 개발 속도를 2배 가까이 끌어올렸습니다.
출시 후 3개월 만에 사용자 1,200명을 모았고, 사용자 피드백을 반영해 알림 기능을 개선했습니다.
이 경험을 통해 기술보다 중요한 것은 팀원 간의 소통과 명확한 목표 설정이라는 것을 배웠습니다.
입사 후에는 사용자의 목소리에 귀 기울이며 서비스를 빠르게 개선하는 개발자가 되고 싶습니다.`;

const MIN_RESUME_LENGTH = 50;

export default function SetupPage() {
  const { state, ready } = useInterview();
  // 저장된 입력값을 다 읽은 뒤에 폼을 그려야 이전 값이 채워진다
  if (!ready) return null;
  return <SetupForm prev={state.setup} />;
}

function SetupForm({ prev }: { prev: InterviewSetup | null }) {
  const router = useRouter();
  const { update } = useInterview();

  const [company, setCompany] = useState(prev?.company ?? '');
  const [role, setRole] = useState(prev?.role ?? '');
  const [interviewType, setInterviewType] = useState<InterviewType>(prev?.interviewType ?? 'mixed');
  const [count, setCount] = useState<number>(prev?.count ?? 5);
  const [resumeText, setResumeText] = useState(prev?.resumeText ?? '');
  const [fileName, setFileName] = useState(prev?.fileName ?? '');
  const [fileNotice, setFileNotice] = useState('');

  const canSubmit =
    company.trim() && role.trim() && resumeText.trim().length >= MIN_RESUME_LENGTH;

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
      // TODO(API): PDF/DOCX 텍스트 추출은 백엔드에서 처리 (POST /api/resume/parse)
      setFileNotice(
        'PDF·DOCX 텍스트 추출은 서버 연결 후 지원됩니다. 지금은 아래에 자소서 내용을 붙여넣어 주세요.',
      );
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    update({
      setup: {
        company: company.trim(),
        role: role.trim(),
        interviewType,
        count: Number(count),
        resumeText: resumeText.trim(),
        fileName,
      },
      // 설정이 바뀌면 이후 단계 데이터는 초기화
      questions: [],
      selected: [],
      turns: [],
      result: null,
    });
    router.push('/questions');
  };

  return (
    <form className="page narrow" onSubmit={handleSubmit}>
      <div className="page-head">
        <h2>면접 정보 입력</h2>
        <p>지원 정보와 자기소개서를 바탕으로 예상 질문을 만들어 드려요.</p>
      </div>

      <div className="card">
        <div className="grid-2">
          <label className="field">
            <span>지원 회사</span>
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="예: 코어테크"
            />
          </label>
          <label className="field">
            <span>지원 직무</span>
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="예: 프론트엔드 개발자"
            />
          </label>
        </div>

        <div className="field">
          <span>면접 유형</span>
          <div className="segmented">
            {(
              [
                ['mixed', '종합'],
                ['personality', '인성 중심'],
                ['role', '직무 중심'],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={interviewType === value ? 'seg active' : 'seg'}
                onClick={() => setInterviewType(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>
            질문 개수 <b>{count}개</b>
          </span>
          <input
            type="range"
            min="3"
            max="10"
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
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
            <input type="file" accept=".txt,.md,.pdf,.docx" onChange={handleFile} hidden />
            <span className="dropzone-icon">📄</span>
            <span>{fileName ? fileName : '파일 업로드 (.txt, .md, .pdf, .docx)'}</span>
          </label>
          {fileNotice && <p className="hint warn">{fileNotice}</p>}

          <textarea
            rows={10}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="자기소개서 내용을 붙여넣어 주세요."
          />
          <p className="hint">
            {resumeText.trim().length}자
            {resumeText.trim().length < MIN_RESUME_LENGTH && ` · 최소 ${MIN_RESUME_LENGTH}자 이상 입력해 주세요`}
          </p>
        </div>
      </div>

      <div className="actions">
        <button type="button" className="btn ghost" onClick={() => router.push('/')}>
          이전
        </button>
        <button type="submit" className="btn primary" disabled={!canSubmit}>
          질문 생성하기 →
        </button>
      </div>
    </form>
  );
}
