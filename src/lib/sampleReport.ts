import type { FeedbackCriterion } from '@/types';

/**
 * 피드백 보고서 샘플 1개 (실제 AI 피드백 #13이 붙기 전까지 보여 준다).
 * samples/01_프론트엔드개발자_코어테크.txt 자소서로 면접을 봤다고 가정하고 사람이 쓴 예시다.
 * 모범답안의 숫자와 사례는 모두 그 자소서에 있는 내용만 쓴다.
 */
export type ReportGrade = '우수' | '보통' | '보완 필요';

export interface ReportItem {
  id: string;
  /** 본 질문 번호 (1부터). 꼬리질문은 딸린 본 질문의 번호 */
  number: number;
  isFollowUp: boolean;
  question: string;
  myAnswer: string;
  answerSeconds: number;
  modelAnswer: string;
  isGood: boolean;
  /** 한 줄 피드백 */
  feedback: string;
}

export const SAMPLE_REPORT = {
  role: 'IT개발·데이터 · 프론트엔드 개발자',
  date: '12월 9일',
  summary: [
    "경험은 충분히 좋습니다. 다만 '빠르다, 편하다'처럼 느낌으로 말해서",
    '압박 질문에서 근거가 약해 보였어요. 숫자 하나만 준비하세요.',
  ],
  grades: [
    { criterion: 'structure', grade: '우수' },
    { criterion: 'specificity', grade: '보완 필요' },
    { criterion: 'relevance', grade: '보통' },
    { criterion: 'delivery', grade: '우수' },
  ] satisfies { criterion: FeedbackCriterion; grade: ReportGrade }[],
  items: [
    {
      id: 'q1',
      number: 1,
      isFollowUp: false,
      question: '1분 동안 자기소개를 해 주세요.',
      myAnswer:
        '안녕하세요. 사용자가 느끼는 속도를 개선하는 프론트엔드 개발자 지원자입니다. 학과 커뮤니티 웹사이트를 React로 다시 만들면서 첫 화면이 늦게 뜨는 문제를 해결했고, 방문자도 많이 늘었습니다. 코어테크에서도 이런 경험을 살리고 싶습니다.',
      answerSeconds: 52,
      modelAnswer:
        '사용자가 느끼는 속도를 숫자로 개선하는 프론트엔드 개발자 지원자입니다. 학과 커뮤니티 웹사이트를 React로 다시 만들며 첫 화면 로딩을 약 6초에서 1.8초로 줄였고, 월 방문자는 약 40% 늘었습니다. 코어테크 쇼핑 앱에서도 사용자가 기다리지 않는 화면을 만들겠습니다.',
      isGood: true,
      feedback: '첫 문장에서 직무와 강점을 바로 연결한 점이 좋아요. 이 구조는 그대로 유지하세요.',
    },
    {
      id: 'q1-follow',
      number: 1,
      isFollowUp: true,
      question: '방문자가 늘어난 게 정말 속도 때문입니까? 다른 이유일 수도 있지 않나요?',
      myAnswer: '음… 개편하고 나서 늘었으니까 속도 때문이라고 생각합니다. 친구들도 훨씬 편해졌다고 했습니다.',
      answerSeconds: 38,
      modelAnswer:
        '속도만의 효과라고 단정하기는 어렵습니다. 모바일에서 깨지던 레이아웃도 함께 고쳤기 때문입니다. 확실히 말씀드릴 수 있는 것은 개편 뒤 월 방문자가 약 40% 늘었다는 점입니다. 다시 한다면 속도 개선만 먼저 배포해 효과를 따로 확인하겠습니다.',
      isGood: false,
      feedback: '모르는 부분은 인정하고, 확인된 사실과 추측을 나눠 말하면 오히려 신뢰를 얻어요.',
    },
    {
      id: 'q2',
      number: 2,
      isFollowUp: false,
      question: '웹사이트 로딩 속도를 개선할 때 본인이 직접 한 일을 설명해 주세요.',
      myAnswer:
        '라이브러리가 너무 많아서 정리를 했고, 코드도 나누고 이미지도 바꿨습니다. 그랬더니 체감상 훨씬 빨라졌습니다.',
      answerSeconds: 71,
      modelAnswer:
        '먼저 Lighthouse로 측정해 번들이 2MB를 넘고 쓰지 않는 라이브러리가 절반 이상인 것을 확인했습니다. 그래서 라우트 단위로 코드를 나누고, 차트 라이브러리를 가벼운 것으로 바꾸고, 이미지를 WebP로 변환했습니다. 그 결과 첫 화면 로딩이 1.8초로 줄었습니다.',
      isGood: false,
      feedback: '한 일만 나열했어요. 원인 → 행동 → 결과 순서로 묶으면 같은 경험도 훨씬 강해져요.',
    },
    {
      id: 'q2-follow',
      number: 2,
      isFollowUp: true,
      question: '무엇을 근거로 빠르다고 판단하셨습니까?',
      myAnswer: '직접 써 봤을 때 체감상 빨랐고, 주변에서도 빨라졌다고 했습니다.',
      answerSeconds: 34,
      modelAnswer:
        '개편 전후를 Lighthouse로 측정했습니다. 첫 화면 로딩은 약 6초에서 1.8초로, 성능 점수는 42점에서 91점으로 바뀌었습니다.',
      isGood: false,
      feedback: '"체감상 빨랐다"는 바로 다음 압박 질문을 불러요. 측정 도구와 전후 숫자로 답하세요.',
    },
    {
      id: 'q3',
      number: 3,
      isFollowUp: false,
      question: '팀원과 일하면서 어려웠던 점과 어떻게 해결했는지 말씀해 주세요.',
      myAnswer:
        'API 응답 형식이 자주 바뀌어서 화면을 여러 번 다시 만들어야 했습니다. 그래서 Swagger 문서를 기준으로 삼자고 제안했고, 저는 목 서버를 띄워서 먼저 개발했습니다. 그 뒤로는 다시 만드는 일이 거의 없었습니다.',
      answerSeconds: 68,
      modelAnswer:
        'API 응답 형식이 자주 바뀌어 화면을 여러 번 다시 만들어야 했습니다. 저는 Swagger 문서를 기준으로 삼자고 제안하고, MSW로 목 서버를 띄워 백엔드 일정과 상관없이 개발했습니다. 이후 재작업이 거의 사라졌고, 일정도 예정보다 1주일 일찍 마쳤습니다.',
      isGood: true,
      feedback: '문제와 해결이 분명해요. 마지막에 "1주일 일찍 마쳤다"는 결과까지 붙이면 완성이에요.',
    },
    {
      id: 'q3-follow',
      number: 3,
      isFollowUp: true,
      question: '백엔드 팀원이 문서를 안 지켰다면 어떻게 하셨을 건가요?',
      myAnswer: '그러면 다시 한번 잘 말해서 지켜 달라고 부탁했을 것 같습니다.',
      answerSeconds: 45,
      modelAnswer:
        '먼저 왜 지키기 어려운지 묻겠습니다. 문서를 고칠 시간이 부족한 것이라면, 형식을 바꾸기 전에 팀 채팅에 한 줄만 남기는 식으로 규칙을 줄이겠습니다. 그래도 어긋나면 그로 인해 다시 작업한 시간을 보여 드리고 함께 방법을 정하겠습니다.',
      isGood: false,
      feedback: '부탁만으로는 해결책이 약해요. 이유 확인 → 대안 제시 순서로 답해 보세요.',
    },
  ] satisfies ReportItem[],
  todos: [
    '프로젝트마다 성과 숫자 1개씩 정리하기',
    '"왜 그렇게 판단했나" 30초 답변 준비하기',
    '압박 면접 한 번 더 보기',
  ],
};
