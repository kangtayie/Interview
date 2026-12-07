import type { QuestionCategory } from '@/types';

/** 질문 분류에 맞는 chip CSS 클래스 */
export function categoryClass(category: QuestionCategory | string): string {
  return (
    {
      '자소서 기반': 'resume',
      직무: 'role',
      인성: 'personality',
      꼬리질문: 'follow',
    }[category] ?? 'custom'
  );
}
