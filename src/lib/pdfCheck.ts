import { MAX_PDF_BYTES } from '@/schemas';

/**
 * 자소서 PDF 검사 (#22). 화면과 서버가 같은 규칙과 문구를 쓴다.
 *
 * - 확장자나 MIME 형식은 바꿔 붙일 수 있으므로, 파일 맨 앞 5바이트가 "%PDF-"인지 본다.
 * - 크기는 MAX_PDF_BYTES(3MB)까지. base64로 바꾸면 약 1.33배라 Vercel 요청 한도(4.5MB) 안에 든다.
 */
export type PdfProblem = 'empty' | 'too_large' | 'not_pdf';

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export const PDF_MAX_MB = MAX_PDF_BYTES / (1024 * 1024);

export const PDF_MESSAGES: Record<PdfProblem, string> = {
  empty: '빈 파일이에요. 자기소개서 PDF를 다시 골라 주세요.',
  too_large: `PDF는 ${PDF_MAX_MB}MB까지 올릴 수 있어요. 용량을 줄이거나 txt 파일로 올려 주세요.`,
  not_pdf: 'PDF 파일이 아니에요. PDF로 저장한 자기소개서를 올려 주세요.',
};

/** 문제가 없으면 null */
export function checkPdfBytes(bytes: Uint8Array): PdfProblem | null {
  if (bytes.length === 0) return 'empty';
  if (bytes.length > MAX_PDF_BYTES) return 'too_large';
  if (!PDF_MAGIC.every((b, i) => bytes[i] === b)) return 'not_pdf';
  return null;
}

/** 파일 크기 표시 (예: 1.2MB, 340KB) */
export function formatBytes(n: number): string {
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;
}
