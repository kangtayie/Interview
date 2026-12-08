'use client';

import { useEffect, useRef, useState } from 'react';

/** 고를 수 있는 직무 분류 */
export const JOB_CATEGORIES = [
  '생산',
  '건설·건축',
  '상품기획·MD',
  '미디어·문화·스포츠',
  '마케팅·홍보·조사',
  '디자인',
  '기획·전략',
  '금융·보험',
  '구매·자재·물류',
  '교육',
  'IT개발·데이터',
  '회계·세무·재무',
  '총무·법무·사무',
  '인사·노무·HRD',
  '의료',
  '운전·운송·배송',
  '영업·판매·무역',
  '연구·R&D',
  '공공·복지',
  '고객상담·TM',
  '서비스',
  '엔지니어링·설계',
  '전문·특수직',
  '직접 입력',
] as const;

/** 분류마다 세부 직무 칸에 보여 줄 예시 */
export const DETAIL_EXAMPLES: Record<string, string> = {
  '생산': '품질관리',
  '건설·건축': '현장 시공관리',
  '상품기획·MD': '패션 MD',
  '미디어·문화·스포츠': '영상 PD',
  '마케팅·홍보·조사': '퍼포먼스 마케터',
  '디자인': 'UX/UI 디자이너',
  '기획·전략': '서비스 기획자',
  '금융·보험': '은행 창구 텔러',
  '구매·자재·물류': '물류 관리',
  '교육': '초등 교사',
  'IT개발·데이터': '프론트엔드 개발자',
  '회계·세무·재무': '재무회계',
  '총무·법무·사무': '사내 변호사',
  '인사·노무·HRD': '채용 담당자',
  '의료': '간호사',
  '운전·운송·배송': '화물 운송',
  '영업·판매·무역': '해외영업',
  '연구·R&D': '반도체 공정 연구원',
  '공공·복지': '사회복지사',
  '고객상담·TM': '고객센터 상담원',
  '서비스': '호텔 프런트',
  '엔지니어링·설계': '기계 설계',
  '전문·특수직': '공인회계사',
};

/** 목록에 없는 직무. 이걸 고르면 직무를 꼭 직접 적어야 하고, 적은 글이 그대로 지원 직무가 된다 */
export const OTHER_CATEGORY = '직접 입력';

type Props = {
  value: string;
  onChange: (category: string) => void;
  disabled?: boolean;
};

/** 지원 직무 분류를 고르는 버튼과 선택 창 */
export default function JobPicker({ value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const q = query.trim().replace(/[\s·]/g, '').toLowerCase();
  const list = q
    ? JOB_CATEGORIES.filter((c) => c.replace(/·/g, '').toLowerCase().includes(q))
    : JOB_CATEGORIES;

  const pick = (c: string) => {
    // 이미 고른 직무를 다시 누르면 선택을 취소하고, 다른 걸 고를 수 있게 창은 열어 둔다
    if (c === value) {
      onChange('');
      return;
    }
    onChange(c);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <button
        type="button"
        className={value ? 'job-select picked' : 'job-select'}
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-haspopup="dialog"
      >
        <span>{value || '직무를 선택해 주세요'}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="job-backdrop" onClick={() => setOpen(false)}>
          <div className="job-modal" role="dialog" aria-modal="true" aria-label="직무·직업" onClick={(e) => e.stopPropagation()}>
            <div className="job-modal-head">
              <h3>직무·직업</h3>
              <button type="button" className="job-close" onClick={() => setOpen(false)} aria-label="닫기">
                ✕
              </button>
            </div>
            <div className="job-modal-search">
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="직무 검색"
                autoFocus
              />
              {query && (
                <button
                  type="button"
                  className="job-search-clear"
                  onClick={() => {
                    setQuery('');
                    searchRef.current?.focus();
                  }}
                  aria-label="검색어 지우기"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="job-grid">
              {list.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={c === value ? 'job-item active' : 'job-item'}
                  aria-pressed={c === value}
                  onClick={() => pick(c)}
                >
                  {c}
                </button>
              ))}
              {list.length === 0 && <p className="muted small">찾는 직무가 없어요.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
