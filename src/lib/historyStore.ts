import { InterviewSessionSchema } from '@/schemas';
import type { InterviewSession } from '@/types';

/**
 * 끝난 면접을 브라우저(IndexedDB)에 저장한다. 서버로는 보내지 않는다.
 * 브라우저에서만 부를 수 있다 (서버 렌더링 중에는 indexedDB가 없다).
 *
 * TODO(#14): 답변 영상(Blob)은 같은 DB의 별도 저장소에 videoKey로 넣는다
 */
const DB_NAME = 'interview-mvp';
const DB_VERSION = 1;
const SESSIONS = 'sessions';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SESSIONS)) {
        db.createObjectStore(SESSIONS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** 저장소 하나에 요청 하나를 보내고, 트랜잭션이 끝나면 결과를 돌려준다 */
async function run<T>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS, mode);
    const req = request(tx.objectStore(SESSIONS));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

/** 저장된 면접 전체, 최근 것부터. 모양이 맞지 않는 기록은 건너뛴다 */
export async function listSessions(): Promise<InterviewSession[]> {
  const rows: unknown[] = await run('readonly', (store) => store.getAll());
  return rows
    .flatMap((row) => {
      const parsed = InterviewSessionSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 같은 id가 있으면 덮어쓴다 */
export async function saveSession(session: InterviewSession): Promise<void> {
  await run('readwrite', (store) => store.put(session));
}

export async function deleteSession(id: string): Promise<void> {
  await run('readwrite', (store) => store.delete(id));
}
