'use client';

import Image from 'next/image';
import { SAMPLE_REPORT, type ReportGrade, type ReportItem } from '@/lib/sampleReport';
import { useStartNewInterview } from '@/lib/useStartNewInterview';
import { FEEDBACK_CRITERION_LABELS } from '@/schemas';

const GRADE_CLASS: Record<ReportGrade, string> = { 우수: 'good', 보통: '', '보완 필요': 'improve' };

const formatDuration = (total: number) => {
  const minutes = Math.floor(total / 60);
  return minutes > 0 ? `${minutes}분 ${total % 60}초` : `${total}초`;
};

/** 실전 피드백 보고서 샘플: 질문별 내 답변·모범답안·한 줄 피드백. 내용은 lib/sampleReport.ts */
export default function FeedbackPage() {
  const { start: newInterview, starting } = useStartNewInterview();
  const { role, date, summary, grades, items, todos } = SAMPLE_REPORT;
  const followUpCount = items.filter((item) => item.isFollowUp).length;
  const totalSeconds = items.reduce((sum, item) => sum + item.answerSeconds, 0);

  return (
    <div className="page wide report">
      <div className="page-head row">
        <div>
          <h2>
            실전 피드백 보고서 <span className="chip resume">샘플</span>
          </h2>
          <p>
            {role} · {date} 면접 · 이해를 돕기 위한 예시예요
          </p>
        </div>
        <button className="btn report-print" onClick={() => window.print()}>
          PDF로 저장
        </button>
      </div>

      <section className="call" aria-label="총평">
        <div className="report-hero">
          <div className="call-tile speaking">
            <Image src="/interviewer.webp" alt="" fill sizes="320px" className="report-avatar" priority />
            <span className="call-status done">
              <i className="dot" /> 피드백 완료
            </span>
            <span className="call-name">AI 면접관</span>
          </div>
          <div className="call-caption">
            <span className="chip follow">총평</span>
            <p className="report-summary">
              {summary[0]} <br />
              {summary[1]}
            </p>
          </div>
        </div>
        <dl className="report-grades">
          {grades.map(({ criterion, grade }) => (
            <div key={criterion}>
              <dt>{FEEDBACK_CRITERION_LABELS[criterion]}</dt>
              <dd className={GRADE_CLASS[grade]}>{grade}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="split">
        <section className="card">
          <h3>질문별 피드백</h3>
          {items.map((item) => (
            <ReportEntry key={item.id} item={item} />
          ))}
        </section>

        <aside className="card sticky">
          <h3>다음 면접 전에 할 일</h3>
          <ul className="report-todos">
            {todos.map((todo) => (
              <li key={todo}>
                <label>
                  <input type="checkbox" /> <span>{todo}</span>
                </label>
              </li>
            ))}
          </ul>
          <h3 className="report-stats-title">이번 면접</h3>
          <dl className="report-stats">
            <div>
              <dt>질문</dt>
              <dd>{items.length - followUpCount}개</dd>
            </div>
            <div>
              <dt>꼬리질문</dt>
              <dd>{followUpCount}개</dd>
            </div>
            <div>
              <dt>답변 시간</dt>
              <dd>{formatDuration(totalSeconds)}</dd>
            </div>
          </dl>
          <button
            className="btn primary block report-restart"
            onClick={() => void newInterview()}
            disabled={starting}
          >
            {starting ? '시작하는 중…' : '새 면접으로 다시 연습하기'}
          </button>
        </aside>
      </div>
    </div>
  );
}

function ReportEntry({ item }: { item: ReportItem }) {
  return (
    <article className="report-item">
      <h4>
        <span className={item.isFollowUp ? 'chip follow' : 'chip resume'}>
          {item.isFollowUp ? `Q${item.number} 꼬리질문` : `Q${item.number}`}
        </span>
        {item.question}
      </h4>
      <div className="report-answers">
        <div>
          <h5>내 답변 · {formatDuration(item.answerSeconds)}</h5>
          <p>{item.myAnswer}</p>
        </div>
        <div className="model">
          <h5>모범답안</h5>
          <p>{item.modelAnswer}</p>
        </div>
      </div>
      <p className={item.isGood ? 'report-line good' : 'report-line improve'}>
        <b>{item.isGood ? '좋았던 점' : '한 줄 피드백'}</b>
        <span>{item.feedback}</span>
      </p>
    </article>
  );
}
