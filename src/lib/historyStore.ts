import { InterviewSessionSchema } from '@/schemas';
import type { InterviewSession } from '@/types';

/**
 * 면접 기록과 답변 영상을 브라우저(IndexedDB)에 저장한다. 서버로는 보내지 않는다.
 * 로그인하면 면접 기록은 계정(서버)에 저장하고, 영상은 계속 여기에만 둔다 (#39, remoteHistory.ts).
 * 브라우저에서만 부를 수 있다 (서버 렌더링 중에는 indexedDB가 없다).
 *
 * - sessions: 끝난 면접 기록 (질문·받아쓴 글·피드백)
 * - videos  : 답변 영상 (#14). 답변 하나에 영상 하나, 키는 Answer.videoKey
 *   영상은 면접 도중에 저장되므로, 끝내지 않고 나간 면접의 영상은 pruneVideos로 지운다.
 */
const DB_NAME = 'interview-mvp';
const DB_VERSION = 2;
const SESSIONS = 'sessions';
const VIDEOS = 'videos';
const BY_SESSION = 'sessionId';

export type StoredVideo = {
  key: string;
  sessionId: string;
  blob: Blob;
  mimeType: string;
  /** ISO 8601 */
  createdAt: string;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSIONS)) {
        db.createObjectStore(SESSIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(VIDEOS)) {
        const videos = db.createObjectStore(VIDEOS, { keyPath: 'key' });
        videos.createIndex(BY_SESSION, 'sessionId');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** 저장소들에 걸친 작업 하나를 트랜잭션으로 돌리고, 끝나면 work의 결과를 돌려준다 */
async function run<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const req = work(tx);
    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : (undefined as T));
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// ─── 면접 기록 ─────────────────────────────────────────

/** 저장된 면접 전체, 최근 것부터. 모양이 맞지 않는 기록은 건너뛴다 */
export async function listSessions(): Promise<InterviewSession[]> {
  const rows: unknown[] = await run([SESSIONS], 'readonly', (tx) => tx.objectStore(SESSIONS).getAll());
  return rows
    .flatMap((row) => {
      const parsed = InterviewSessionSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 같은 id가 있으면 덮어쓴다 */
export async function saveSession(session: InterviewSession): Promise<void> {
  await run([SESSIONS], 'readwrite', (tx) => tx.objectStore(SESSIONS).put(session));
}

/** 면접 기록과 그 면접의 답변 영상을 함께 지운다 */
export async function deleteSession(id: string): Promise<void> {
  await run([SESSIONS, VIDEOS], 'readwrite', (tx) => {
    tx.objectStore(SESSIONS).delete(id);
    tx.objectStore(VIDEOS).index(BY_SESSION).openKeyCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
      const cursor = (e.target as IDBRequest<IDBCursor | null>).result;
      if (!cursor) return;
      tx.objectStore(VIDEOS).delete(cursor.primaryKey);
      cursor.continue();
    };
  });
}

/** 면접 기록만 지우고 영상은 남긴다 (로그인 뒤 기록을 계정으로 옮길 때, #39) */
export async function deleteSessionRecord(id: string): Promise<void> {
  await run([SESSIONS], 'readwrite', (tx) => tx.objectStore(SESSIONS).delete(id));
}

// ─── 답변 영상 (#14) ───────────────────────────────────

/** 면접 하나의 답변 영상을 모두 지운다 (계정에 저장된 기록을 지울 때, #39) */
export async function deleteVideosOf(sessionId: string): Promise<void> {
  await run([VIDEOS], 'readwrite', (tx) => {
    tx.objectStore(VIDEOS).index(BY_SESSION).openKeyCursor(IDBKeyRange.only(sessionId)).onsuccess = (e) => {
      const cursor = (e.target as IDBRequest<IDBCursor | null>).result;
      if (!cursor) return;
      tx.objectStore(VIDEOS).delete(cursor.primaryKey);
      cursor.continue();
    };
  });
}

/** 답변 하나의 영상 키. 같은 답변을 다시 녹화하면 덮어쓴다 */
export const videoKeyFor = (sessionId: string, questionId: string, part: 'main' | 'follow') =>
  `${sessionId}:${questionId}:${part}`;

/** 저장 공간이 모자라면 QuotaExceededError로 실패한다 (화면이 안내한다) */
export async function saveVideo(video: StoredVideo): Promise<void> {
  await run([VIDEOS], 'readwrite', (tx) => tx.objectStore(VIDEOS).put(video));
}

export async function getVideo(key: string): Promise<StoredVideo | null> {
  const row = await run<StoredVideo | undefined>([VIDEOS], 'readonly', (tx) => tx.objectStore(VIDEOS).get(key));
  return row ?? null;
}

/** keepSessionIds에 없는 면접의 영상을 지운다 (끝내지 않고 나간 면접의 영상 정리) */
export async function pruneVideos(keepSessionIds: Set<string>): Promise<void> {
  await run([VIDEOS], 'readwrite', (tx) => {
    tx.objectStore(VIDEOS).openCursor().onsuccess = (e) => {
      const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
      if (!cursor) return;
      const video = cursor.value as StoredVideo;
      if (!keepSessionIds.has(video.sessionId)) cursor.delete();
      cursor.continue();
    };
  });
}

/** 영상을 브라우저가 공간이 부족할 때 먼저 지우지 않게 요청한다. Chrome은 방문 기록을 보고 조용히 정한다 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}

/** 저장 공간이 모자라 실패했는지 */
export const isQuotaError = (err: unknown) =>
  err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22);
