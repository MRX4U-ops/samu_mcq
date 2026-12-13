/**
 * Persistent client-side cache (IndexedDB with localStorage fallback)
 * for Medical Learning Library topics, lecture lists, and metadata.
 * Supports Stale-While-Revalidate so tab switches and revisits load in 0ms.
 */

const DB_NAME = 'samu_library_cache_v1';
const STORE_NAME = 'entries';
const LS_PREFIX = 'samu_lib_cache_';

function openCacheDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function cacheGet(key, maxAgeMs = 15 * 60 * 1000) {
  try {
    const db = await openCacheDb();
    if (db) {
      const entry = await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (entry) {
        const age = Date.now() - (entry.ts || 0);
        return { data: entry.data, isStale: age > maxAgeMs, ts: entry.ts };
      }
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const age = Date.now() - (parsed.ts || 0);
    return { data: parsed.data, isStale: age > maxAgeMs, ts: parsed.ts };
  } catch {
    return null;
  }
}

export async function cacheSet(key, data) {
  const record = { key, data, ts: Date.now() };
  try {
    const db = await openCacheDb();
    if (db) {
      await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
      return;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify({ data, ts: record.ts }));
  } catch {
    // Ignore storage quota errors
  }
}
