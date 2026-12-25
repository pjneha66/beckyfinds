import type { Catalog, UserState } from '../types';

const DB_NAME = 'flocksaga-chronoflock';
const DB_VERSION = 1;
const STORE = 'kv';
const KEY_PUBLISHED = 'catalog:published:v1';
const KEY_DRAFT = 'catalog:draft:v1';
const KEY_USER = 'user:state:v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function localGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function localSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable — IndexedDB is the primary store, so fail quietly.
  }
}

export async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return localGet<T>(key);
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? localGet<T>(key));
      req.onerror = () => resolve(localGet<T>(key));
    } catch {
      resolve(localGet<T>(key));
    }
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) {
    localSet(key, value);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        localSet(key, value);
        resolve();
      };
      tx.onabort = () => {
        localSet(key, value);
        resolve();
      };
    } catch {
      localSet(key, value);
      resolve();
    }
  });
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface PersistedState {
  published: Catalog | null;
  draft: Catalog | null;
  user: UserState | null;
}

export async function loadPersistedState(): Promise<PersistedState> {
  const [published, draft, user] = await Promise.all([
    idbGet<Catalog>(KEY_PUBLISHED),
    idbGet<Catalog>(KEY_DRAFT),
    idbGet<UserState>(KEY_USER),
  ]);
  const valid = (catalog: Catalog | null): Catalog | null =>
    catalog && catalog.schemaVersion === 1 && Array.isArray(catalog.franchises) && Array.isArray(catalog.works) ? catalog : null;
  return { published: valid(published), draft: valid(draft), user: user && Array.isArray(user.profiles) ? user : null };
}

export function savePublished(catalog: Catalog): Promise<void> {
  return idbSet(KEY_PUBLISHED, { ...catalog, revisions: [] });
}

export function saveDraft(catalog: Catalog): Promise<void> {
  return idbSet(KEY_DRAFT, catalog);
}

export function saveUser(user: UserState): Promise<void> {
  return idbSet(KEY_USER, user);
}

export async function clearPublishedCatalog(): Promise<void> {
  await idbDelete(KEY_PUBLISHED);
}

export async function clearAllLocalData(): Promise<void> {
  await Promise.all([idbDelete(KEY_PUBLISHED), idbDelete(KEY_DRAFT), idbDelete(KEY_USER)]);
}

export const storageKeys = {
  published: KEY_PUBLISHED,
  draft: KEY_DRAFT,
  user: KEY_USER,
};
