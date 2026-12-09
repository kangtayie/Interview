'use client';

import Image from 'next/image';
import { useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import JobPicker, { DETAIL_EXAMPLES, JOB_CATEGORIES, OTHER_CATEGORY } from '@/components/JobPicker';
import { useCoins } from '@/context/CoinContext';
import { useInterview } from '@/context/InterviewContext';
import { track, useTrackOnce } from '@/lib/analytics';
import { checkPdfBytes, formatBytes, PDF_MESSAGES } from '@/lib/pdfCheck';
import { MAX_DOC_BYTES, MAX_PDF_BYTES, MAX_RESUME_CHARS, MAX_ROLE_CHARS, MIN_RESUME_CHARS } from '@/schemas';
import { ApiRequestError, generateQuestions } from '@/services/api';
import { startInterview } from '@/services/coins';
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

/** 분류명과 "분류 (세부)"의 괄호를 뺀 나머지가 MAX_ROLE_CHARS를 넘지 않게 */
const MAX_DETAIL_CHARS = MAX_ROLE_CHARS - Math.max(...JOB_CATEGORIES.map((c) => c.length)) - 3;

/** 저장된 지원 직무를 분류와 세부 직무로 나눈다. 목록에 없는 값은 직접 입력한 직무로 본다 */
function splitRole(role: string): { category: string; detail: string } {
  if (!role) return { category: '', detail: '' };
  const m = role.match(/^(.+?) \((.*)\)$/);
  const head = m ? m[1] : role;
  if (head !== OTHER_CATEGORY && (JOB_CATEGORIES as readonly string[]).includes(head)) {
    return { category: head, detail: m ? m[2] : '' };
  }
  return { category: OTHER_CATEGORY, detail: role };
}

/** 고른 분류와 세부 직무로 서버에 넘길 지원 직무를 만든다. 직접 입력이면 적은 글 그대로 */
function joinRole(category: string, detail: string): string {
  const d = detail.trim();
  if (category === OTHER_CATEGORY) return d;
  if (!category) return '';
  return d ? `${category} (${d})` : category;
}

const UNSUPPORTED_FILE = 'PDF, Word(docx), 한글(hwp·hwpx), txt 파일만 올릴 수 있어요.';

/** 입력 화면 (F1): 지원 직무와 자소서를 받아 질문 QUESTION_COUNT개를 만든다 */
export default function SetupPage() {
  const { ready } = useInterview();
  if (!ready) return null;
  return <SetupForm />;
}

function SetupForm() {
  const router = useRouter();
  const { session, startSession } = useInterview();
  const { refresh: refreshCoins } = useCoins();
  useTrackOnce('setup_start');

  const initialRole = splitRole(session?.role ?? '');
  const [category, setCategory] = useState(initialRole.category);
  const [detail, setDetail] = useState(initialRole.detail);
  const role = joinRole(category, detail);
  const [resumeText, setResumeText] = useState(session?.resumeText ?? '');
  // 텍스트 자소서(txt·md 파일, 예시, 이전에 넣은 글)의 표시 이름
  const [fileName, setFileName] = useState(session?.resumeText ? '이전 자기소개서' : '');
  const [fileNotice, setFileNotice] = useState('');
  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resumeLength = resumeText.trim().length;
  const hasResume = pdf !== null || resumeLength >= MIN_RESUME_CHARS;
  const isOther = category === OTHER_CATEGORY;
  const roleReady = category !== '' && (!isOther || detail.trim() !== '');
  const canSubmit = roleReady && hasResume && !submitting && !readingFile;
  const pickedName = pdf ? pdf.fileName : resumeText ? fileName || '자기소개서' : '';
  const textTooShort = !pdf && resumeText !== '' && resumeLength < MIN_RESUME_CHARS;

  const clearResume = () => {
    setPdf(null);
    setResumeText('');
    setFileName('');
  };

  const pickFile = async (file: File) => {
    setFileNotice('');
    setError(null);

    const applyText = (text: string) => {
      setPdf(null);
      setFileName(file.name);
      setResumeText(text.slice(0, MAX_RESUME_CHARS));
    };

    if (/\.(txt|md)$/i.test(file.name)) {
      applyText(await file.text());
      return;
    }

    const isDoc = /\.(docx|hwpx?)$/i.test(file.name);
    if (!isDoc && !/\.pdf$/i.test(file.name)) {
      setFileNotice(UNSUPPORTED_FILE);
      return;
    }
    if (file.size === 0) {
      setFileNotice('빈 파일이에요. 다시 골라 주세요.');
      return;
    }

    setReadingFile(true);
    try {
      // Word·한글은 브라우저에서 글자만 뽑아 글 자소서로 보낸다 (원본은 올리지 않음)
      if (isDoc) {
        if (file.size > MAX_DOC_BYTES) {
          setFileNotice(`파일은 ${MAX_DOC_BYTES / (1024 * 1024)}MB까지 올릴 수 있어요.`);
          return;
        }
        const { docKind, extractDocText, DocTextError } = await import('@/lib/docText');
        try {
          const text = extractDocText(docKind(file.name)!, new Uint8Array(await file.arrayBuffer()));
          if (!text) setFileNotice('파일에서 글자를 찾지 못했어요. 글자가 들어 있는 파일인지 확인해 주세요.');
          else applyText(text);
        } catch (err) {
          setFileNotice(err instanceof DocTextError ? err.message : '파일을 읽지 못했어요. 다시 골라 주세요.');
        }
        return;
      }

      const result = await readPdf(file);
      if (typeof result === 'string') {
        setFileNotice(result);
        return;
      }
      setPdf(result);
      setResumeText('');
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

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void pickFile(file);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit) return;
    track('setup_submit');
    setSubmitting(true);
    setError(null);

    try {
      const resume: ResumeInput = pdf
        ? { kind: 'pdf', fileName: pdf.fileName, base64: pdf.base64 }
        : { kind: 'text', text: resumeText.trim() };
      const result = await questionsWithTicket(role.trim(), resume);
      if (!result) {
        // 코인이 없어 면접권을 받지 못함 → 코인 구매 화면으로
        track('coin_blocked', { where: 'setup' });
        router.push('/coins?empty=1');
        return;
      }
      const { questions, notice } = result;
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
      track('questions_ready');
      router.push('/check');
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : '질문을 만들지 못했어요. 다시 시도해 주세요.',
      );
      setSubmitting(false);
    }
  };

  /**
   * 질문을 만든다. 면접권 없이 들어왔으면(로그인하고 바로 정보 입력으로 온 경우 등) 여기서 면접권을 받고 다시 시도한다.
   * 코인이 없어 면접권을 받지 못하면 null.
   */
  const questionsWithTicket = async (jobRole: string, resume: ResumeInput) => {
    try {
      return await generateQuestions(jobRole, resume);
    } catch (err) {
      if (!(err instanceof ApiRequestError) || err.code !== 'no_ticket') throw err;
    }
    try {
      await startInterview(); // 코인 1개 사용 (관리자는 사용하지 않음)
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'no_coins') return null;
      throw err;
    } finally {
      void refreshCoins();
    }
    return generateQuestions(jobRole, resume);
  };

  return (
    <form className="page narrow" onSubmit={handleSubmit}>
      <div className="page-head">
        <h2>면접 정보 입력</h2>
        <p>지원 직무와 자기소개서를 바탕으로 면접 질문을 만들어 드려요.</p>
      </div>

      <div className="card">
        <div className="field">
          <span>지원 직무</span>
          <JobPicker
            value={category}
            onChange={(c) => {
              setCategory(c);
              // 직접 입력에서 분류로 바꾸면 세부 직무 칸 길이 제한에 맞춘다
              if (c !== OTHER_CATEGORY) setDetail((d) => d.slice(0, MAX_DETAIL_CHARS));
            }}
            disabled={submitting}
          />
        </div>
        {category && (
          <label className="field">
            <span>
              {isOther ? '직무 직접 입력' : '세부 직무'} {!isOther && <span className="muted small">(선택)</span>}
            </span>
            <input
              key={isOther ? 'other' : 'detail'}
              value={detail}
              maxLength={isOther ? MAX_ROLE_CHARS : MAX_DETAIL_CHARS}
              autoFocus={isOther}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={isOther ? '지원하는 직무를 적어 주세요' : `예: ${DETAIL_EXAMPLES[category] ?? '프론트엔드 개발자'}`}
            />
          </label>
        )}
      </div>

      <div className="card">
        <div className="field">
          <span>자기소개서</span>

          {pickedName ? (
            <div className="file-chip">
              <span className="file-chip-name">{pickedName}</span>
              <span className="muted small">{pdf ? formatBytes(pdf.size) : `${resumeLength}자`}</span>
              <button type="button" className="link-btn" onClick={clearResume} disabled={submitting}>
                빼기
              </button>
            </div>
          ) : (
            <div
              className="upload-row"
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <label className={dragging ? 'upload-btn dragging' : 'upload-btn'}>
                <input type="file" accept=".pdf,application/pdf,.docx,.hwp,.hwpx,.txt,.md" onChange={handleFile} hidden />
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 16V4" />
                  <path d="m6 10 6-6 6 6" />
                  <path d="M5 20h14" />
                </svg>
                {readingFile ? '확인하는 중…' : '파일 올리기'}
              </label>
              <span className="muted small">
                {/* PDF는 3MB까지지만, 넘으면 올릴 때 오류 문구로 알린다 */}
                PDF · HWP · HWPX · DOCX · TXT · 최대 {MAX_DOC_BYTES / (1024 * 1024)}MB
              </span>
            </div>
          )}
          {fileNotice && (
            <p className="hint warn" role="alert">
              {fileNotice}
            </p>
          )}
          {textTooShort && (
            <p className="hint warn" role="alert">
              내용이 너무 짧아요. {MIN_RESUME_CHARS}자 이상인 파일을 올려 주세요.
            </p>
          )}
        </div>
      </div>

      {error && <p className="hint warn">{error}</p>}

      <div className="actions split">
        <button type="button" className="btn" onClick={() => router.push('/')}>
          ← 이전
        </button>
        <button type="submit" className="btn primary" disabled={!canSubmit}>
          다음 →
        </button>
      </div>

      {submitting && (
        <div className="gen-overlay" role="status" aria-live="polite">
          <div className="brand gen-brand">
            <Image src="/AiiN_logo.png" alt="AiiN" width={560} height={289} className="brand-logo" />
          </div>
          <p className="gen-text">
            {pdf ? '자기소개서 읽고 질문 만드는 중' : '질문 만드는 중'}
            <span className="gen-dots" aria-hidden="true">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        </div>
      )}
    </form>
  );
}
