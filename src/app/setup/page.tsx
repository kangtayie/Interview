'use client';

import { useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useInterview } from '@/context/InterviewContext';
import { checkPdfBytes, formatBytes, PDF_MESSAGES } from '@/lib/pdfCheck';
import { MAX_PDF_BYTES, MAX_RESUME_CHARS, MAX_ROLE_CHARS, MIN_RESUME_CHARS, QUESTION_COUNT } from '@/schemas';
import { ApiRequestError, generateQuestions } from '@/services/api';
import type { InterviewSession, ResumeInput } from '@/types';

/** 고른 자소서 PDF. 질문을 만드는 요청에만 쓰고 어디에도 저장하지 않는다 (#22) */
type PickedPdf = { fileName: string; base64: string; size: number };

/** PDF를 검사하고 base64로 읽는다. 문제가 있으면 사용자에게 보여 줄 문구 */
async function readPdf(file: File): Promise<PickedPdf | string> {
  if (file.size === 0) return PDF_MESSAGES.empty;
  if (file.size > MAX_PDF_BYTES) return PDF_MESSAGES.too_large;
  // 확장자는 바꿔 붙일 수 있으므로 파일 앞부분이 "%PDF-"인지 본다
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const problem = checkPdfBytes(head);
  if (problem) return PDF_MESSAGES[problem];

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { fileName: file.name, base64: dataUrl.slice(dataUrl.indexOf(',') + 1), size: file.size };
}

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
  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resumeLength = resumeText.trim().length;
  const hasResume = pdf !== null || resumeLength >= MIN_RESUME_CHARS;
  const canSubmit = role.trim().length > 0 && hasResume && !submitting && !readingFile;

  const pickFile = async (file: File) => {
    setFileNotice('');
    setError(null);

    if (/\.(txt|md)$/i.test(file.name)) {
      setPdf(null);
      setFileName(file.name);
      setResumeText(await file.text());
      return;
    }

    // txt·md가 아니면 PDF로 보고 검사한다 (hwp·docx 등은 "PDF가 아니에요"로 안내)
    setReadingFile(true);
    try {
      const result = await readPdf(file);
      if (typeof result === 'string') {
        setFileNotice(result);
        return;
      }
      setPdf(result);
      setFileName('');
    } catch {
      setFileNotice('파일을 읽지 못했어요. 다시 골라 주세요.');
    } finally {
      setReadingFile(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 같은 파일을 다시 골라도 바뀐 것으로 알도록
    if (file) void pickFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void pickFile(file);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    try {
      const resume: ResumeInput = pdf
        ? { kind: 'pdf', fileName: pdf.fileName, base64: pdf.base64 }
        : { kind: 'text', text: resumeText.trim() };
      const { questions, notice } = await generateQuestions(role.trim(), resume);
      const newSession: InterviewSession = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        status: 'in_progress',
        role: role.trim(),
        resumeText: pdf ? null : resumeText.trim(),
        resumeFileName: pdf ? pdf.fileName : null,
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
            <button type="button" className="link-btn" onClick={() => {
                setPdf(null);
                setResumeText(SAMPLE_RESUME);
              }}>
              예시 자소서 넣기
            </button>
          </div>

          {pdf ? (
            <div className="file-chip">
              <span className="dropzone-icon">📄</span>
              <span className="file-chip-name">{pdf.fileName}</span>
              <span className="muted small">{formatBytes(pdf.size)}</span>
              <button type="button" className="link-btn" onClick={() => setPdf(null)} disabled={submitting}>
                빼기
              </button>
            </div>
          ) : (
            <label
              className={dragging ? 'dropzone dragging' : 'dropzone'}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input type="file" accept=".pdf,application/pdf,.txt,.md" onChange={handleFile} hidden />
              <span className="dropzone-icon">📄</span>
              <span>
                {readingFile ? 'PDF 확인하는 중…' : fileName || '자기소개서 PDF 올리기 (끌어다 놓거나 눌러서 선택)'}
              </span>
              <span className="muted small">PDF 최대 {MAX_PDF_BYTES / (1024 * 1024)}MB · txt, md도 돼요</span>
            </label>
          )}
          {fileNotice && (
            <p className="hint warn" role="alert">
              {fileNotice}
            </p>
          )}

          {pdf ? (
            <p className="hint">
              AI가 PDF를 읽고 분석해서 질문을 만들어요. 글을 붙여넣으려면 PDF를 빼 주세요.
            </p>
          ) : (
            <>
              <textarea
                rows={10}
                value={resumeText}
                maxLength={MAX_RESUME_CHARS}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="또는 자기소개서 내용을 붙여넣어 주세요."
              />
              <p className="hint">
                {resumeLength}자
                {resumeLength < MIN_RESUME_CHARS && ` · 최소 ${MIN_RESUME_CHARS}자 이상 입력해 주세요`}
              </p>
            </>
          )}
          <p className="hint">자기소개서는 질문을 만드는 데만 쓰고 서버에 저장하지 않아요.</p>
        </div>
      </div>

      {error && <p className="hint warn">{error}</p>}

      <div className="actions split">
        <button type="button" className="btn" onClick={() => router.push('/')}>
          ← 이전
        </button>
        <button type="submit" className="btn primary" disabled={!canSubmit}>
          {submitting ? (pdf ? '자기소개서 읽고 질문 만드는 중…' : '질문 만드는 중…') : '다음 →'}
        </button>
      </div>
    </form>
  );
}
