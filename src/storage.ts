const DB_NAME = 'secure-json-cache';
const DB_VERSION = 2;
const CACHE_STORE = 'cache';
const META_STORE = 'meta';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE);
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
      // Migrate legacy v1 store name "hb" into cache if present.
      if (db.objectStoreNames.contains('hb') && !db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      // Best-effort copy from legacy store on first open after upgrade.
      if (db.objectStoreNames.contains('hb') && db.objectStoreNames.contains(CACHE_STORE)) {
        // leave legacy data; new writes go to cache. Reads check both.
      }
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let req: IDBRequest<T> | undefined;
    try {
      const result = run(store);
      if (result) req = result;
    } catch (err) {
      reject(err);
      db.close();
      return;
    }

    tx.oncomplete = () => {
      db.close();
      resolve(req ? req.result : (undefined as T));
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    };
  });
}

export async function setItem(key: string, value: string): Promise<void> {
  await withStore(CACHE_STORE, 'readwrite', (store) => {
    store.put(value, key);
  });
}

export async function getItem(key: string): Promise<string | null> {
  const db = await openDB();
  try {
    const fromCache = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(CACHE_STORE, 'readonly');
      const req = tx.objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    if (fromCache != null) return fromCache;

    if (db.objectStoreNames.contains('hb')) {
      return await new Promise<string | null>((resolve) => {
        const tx = db.transaction('hb', 'readonly');
        const req = tx.objectStore('hb').get(key);
        req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
    }
    return null;
  } finally {
    db.close();
  }
}

export async function removeItem(key: string): Promise<void> {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CACHE_STORE, 'readwrite');
      tx.objectStore(CACHE_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    if (db.objectStoreNames.contains('hb')) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('hb', 'readwrite');
        tx.objectStore('hb').delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    }
  } finally {
    db.close();
  }
}

export async function hasItem(key: string): Promise<boolean> {
  return (await getItem(key)) != null;
}

export async function clearItems(): Promise<void> {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CACHE_STORE, 'readwrite');
      tx.objectStore(CACHE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    if (db.objectStoreNames.contains('hb')) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('hb', 'readwrite');
        tx.objectStore('hb').clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    }
  } finally {
    db.close();
  }
}

const KEY_META = 'aes-gcm-key';

export async function getStoredCryptoKey(): Promise<CryptoKey | null> {
  try {
    const value = await withStore<CryptoKey | undefined>(META_STORE, 'readonly', (store) =>
      store.get(KEY_META) as IDBRequest<CryptoKey | undefined>,
    );
    return value ?? null;
  } catch {
    return null;
  }
}

export async function setStoredCryptoKey(key: CryptoKey): Promise<void> {
  await withStore(META_STORE, 'readwrite', (store) => {
    store.put(key, KEY_META);
  });
}
