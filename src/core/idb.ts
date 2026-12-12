// Minimal promise wrapper over IndexedDB. Runs only in the extension origin (background
// and extension pages); content scripts would get the LMS's origin, so they use messages.
import type { Flashcard } from '../features/notes/flashcards';

export interface Note {
  id: string;
  /** Course key, or 'general' */
  courseKey: string;
  courseName?: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface Deck {
  id: string;
  courseKey: string;
  name: string;
  cards: Flashcard[];
  updatedAt: number;
}

type StoreName = 'notes' | 'decks';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('bookie', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ['notes', 'decks'] as const) {
        if (!db.objectStoreNames.contains(name)) {
          const s = db.createObjectStore(name, { keyPath: 'id' });
          s.createIndex('courseKey', 'courseKey');
          s.createIndex('updatedAt', 'updatedAt');
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbp = null;
      reject(req.error);
    };
  });
  return dbp;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name: StoreName, mode: IDBTransactionMode) {
  return (await open()).transaction(name, mode).objectStore(name);
}

export async function idbList<T>(name: StoreName, courseKey?: string): Promise<T[]> {
  const s = await store(name, 'readonly');
  const rows = await wrap<T[]>(courseKey ? s.index('courseKey').getAll(courseKey) : s.getAll());
  return (rows as (T & { updatedAt: number })[]).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function idbGet<T>(name: StoreName, id: string): Promise<T | undefined> {
  return wrap<T | undefined>((await store(name, 'readonly')).get(id) as IDBRequest<T | undefined>);
}

export async function idbPut<T>(name: StoreName, value: T): Promise<void> {
  await wrap((await store(name, 'readwrite')).put(value));
}

export async function idbDelete(name: StoreName, id: string): Promise<void> {
  await wrap((await store(name, 'readwrite')).delete(id));
}
