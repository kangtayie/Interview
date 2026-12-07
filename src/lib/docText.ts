import CFB from 'cfb';
import { inflateSync, strFromU8, unzipSync } from 'fflate';

/**
 * Word(docx)·한글(hwp, hwpx) 자소서에서 글자만 뽑는다.
 *
 * 브라우저에서 읽고 뽑은 글만 서버로 보낸다. 그래서 파일이 커도 Vercel 요청 한도(4.5MB)에 걸리지 않고,
 * 원본 파일은 어디에도 올리지 않는다. 읽지 못하면 사용자에게 보여 줄 문구를 담아 DocTextError를 던진다.
 */
export class DocTextError extends Error {}

export type DocKind = 'docx' | 'hwp' | 'hwpx';

export function docKind(fileName: string): DocKind | null {
  const m = /\.(docx|hwpx|hwp)$/i.exec(fileName);
  return m ? (m[1].toLowerCase() as DocKind) : null;
}

export function extractDocText(kind: DocKind, bytes: Uint8Array): string {
  const text = kind === 'docx' ? docxText(bytes) : kind === 'hwpx' ? hwpxText(bytes) : hwpText(bytes);
  return tidy(text);
}

// ─── Word(docx): zip 안의 word/document.xml ────────────────────

function docxText(bytes: Uint8Array): string {
  const xml = readZipEntry(bytes, 'word/document.xml', 'Word');
  let out = '';
  const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\b[^>]*\/>|<\/w:p>/g;
  for (const m of xml.matchAll(re)) {
    if (m[1] !== undefined) out += decodeXml(m[1]);
    else if (m[0] === '<w:tab/>') out += '\t';
    else out += '\n';
  }
  return out;
}

// ─── 한글(hwpx): zip 안의 Contents/section0.xml, section1.xml … ───

function hwpxText(bytes: Uint8Array): string {
  const files = unzipOrThrow(bytes, '한글');
  const sections = Object.keys(files)
    .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
    .sort((a, b) => sectionNo(a) - sectionNo(b));
  if (sections.length === 0) throw new DocTextError('한글 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.');

  let out = '';
  for (const name of sections) {
    const xml = strFromU8(files[name]);
    for (const m of xml.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>|<\/hp:p>/g)) {
      if (m[1] !== undefined) out += decodeXml(m[1].replace(/<hp:tab\b[^>]*\/>/g, '\t').replace(/<[^>]+>/g, ''));
      else out += '\n';
    }
  }
  return out;
}

const sectionNo = (name: string) => Number(/(\d+)\.xml$/i.exec(name)?.[1] ?? 0);

// ─── 한글(hwp 5.0): OLE 복합 파일 안의 BodyText/SectionN 레코드 ──────

const HWPTAG_PARA_TEXT = 0x10 + 51;
/** 글자 1칸짜리 제어 문자. 나머지 제어 문자(0~31)는 8칸을 차지한다 */
const CHAR_CONTROLS = new Set([0, 10, 13, 24, 25, 26, 27, 28, 29, 30, 31]);

function hwpText(bytes: Uint8Array): string {
  let doc: CFB.CFB$Container;
  try {
    doc = CFB.read(bytes, { type: 'array' });
  } catch {
    throw new DocTextError('한글 파일을 읽지 못했어요. hwp 파일이 맞는지 확인해 주세요.');
  }

  const header = streamBytes(doc, 'FileHeader');
  if (!header || !strFromU8(header.subarray(0, 17)).startsWith('HWP Document File')) {
    throw new DocTextError('한글 파일을 읽지 못했어요. 한글 2002 이후 버전으로 저장한 파일인지 확인해 주세요.');
  }
  const flags = new DataView(header.buffer, header.byteOffset, header.byteLength).getUint32(36, true);
  if (flags & 0b10) throw new DocTextError('암호가 걸린 한글 파일은 읽을 수 없어요. 암호를 풀고 다시 저장해 주세요.');
  if (flags & 0b100) throw new DocTextError('배포용 한글 파일은 읽을 수 없어요. 일반 문서로 다시 저장해 주세요.');
  const compressed = (flags & 0b1) !== 0;

  let out = '';
  for (let i = 0; ; i++) {
    const raw = streamBytes(doc, `BodyText/Section${i}`);
    if (!raw) break;
    const data = compressed ? inflateSync(raw) : raw;
    out += paraTexts(data);
  }
  return out;
}

function streamBytes(doc: CFB.CFB$Container, path: string): Uint8Array | null {
  const entry = CFB.find(doc, `/${path}`);
  if (!entry?.content || entry.content.length === 0) return null;
  return entry.content instanceof Uint8Array ? entry.content : Uint8Array.from(entry.content as ArrayLike<number>);
}

/** 레코드를 훑으며 문단 글자(PARA_TEXT)만 모은다 */
function paraTexts(data: Uint8Array): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let out = '';
  let pos = 0;
  while (pos + 4 <= data.length) {
    const head = view.getUint32(pos, true);
    pos += 4;
    const tag = head & 0x3ff;
    let size = head >>> 20;
    if (size === 0xfff) {
      if (pos + 4 > data.length) break;
      size = view.getUint32(pos, true);
      pos += 4;
    }
    if (tag === HWPTAG_PARA_TEXT) out += paraText(view, pos, Math.min(size, data.length - pos)) + '\n';
    pos += size;
  }
  return out;
}

function paraText(view: DataView, start: number, size: number): string {
  let out = '';
  let i = 0;
  const count = Math.floor(size / 2);
  while (i < count) {
    const c = view.getUint16(start + i * 2, true);
    if (c >= 32) {
      out += String.fromCharCode(c);
      i += 1;
    } else if (CHAR_CONTROLS.has(c)) {
      if (c === 10) out += '\n';
      else if (c === 24) out += '-';
      else if (c === 30 || c === 31) out += ' ';
      i += 1; // 13(문단 끝)은 paraTexts가 줄을 바꾼다
    } else {
      if (c === 9) out += '\t';
      i += 8; // 표·그림·탭 같은 개체 자리
    }
  }
  return out;
}

// ─── 공통 ─────────────────────────────────────────────

function unzipOrThrow(bytes: Uint8Array, label: string): Record<string, Uint8Array> {
  try {
    return unzipSync(bytes);
  } catch {
    throw new DocTextError(`${label} 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.`);
  }
}

function readZipEntry(bytes: Uint8Array, path: string, label: string): string {
  const entry = unzipOrThrow(bytes, label)[path];
  if (!entry) throw new DocTextError(`${label} 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.`);
  return strFromU8(entry);
}

function decodeXml(s: string): string {
  return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e: string) => {
    const k = e.toLowerCase();
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'amp') return '&';
    if (k === 'quot') return '"';
    if (k === 'apos') return "'";
    return String.fromCodePoint(k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

/** 줄 끝 공백을 지우고 빈 줄이 여러 개면 하나로 줄인다 */
function tidy(text: string): string {
  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
