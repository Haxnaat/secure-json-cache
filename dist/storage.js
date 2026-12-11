"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setItem = setItem;
exports.getItem = getItem;
exports.removeItem = removeItem;
exports.hasItem = hasItem;
exports.clearItems = clearItems;
exports.getStoredCryptoKey = getStoredCryptoKey;
exports.setStoredCryptoKey = setStoredCryptoKey;
const DB_NAME = 'secure-json-cache';
const DB_VERSION = 2;
const CACHE_STORE = 'cache';
const META_STORE = 'meta';
function openDB() {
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
        request.onerror = () => { var _a; return reject((_a = request.error) !== null && _a !== void 0 ? _a : new Error('Failed to open IndexedDB')); };
    });
}
async function withStore(storeName, mode, run) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let req;
        try {
            const result = run(store);
            if (result)
                req = result;
        }
        catch (err) {
            reject(err);
            db.close();
            return;
        }
        tx.oncomplete = () => {
            db.close();
            resolve(req ? req.result : undefined);
        };
        tx.onerror = () => {
            var _a;
            db.close();
            reject((_a = tx.error) !== null && _a !== void 0 ? _a : new Error('IndexedDB transaction failed'));
        };
        tx.onabort = () => {
            var _a;
            db.close();
            reject((_a = tx.error) !== null && _a !== void 0 ? _a : new Error('IndexedDB transaction aborted'));
        };
    });
}
async function setItem(key, value) {
    await withStore(CACHE_STORE, 'readwrite', (store) => {
        store.put(value, key);
    });
}
async function getItem(key) {
    const db = await openDB();
    try {
        const fromCache = await new Promise((resolve) => {
            const tx = db.transaction(CACHE_STORE, 'readonly');
            const req = tx.objectStore(CACHE_STORE).get(key);
            req.onsuccess = () => { var _a; return resolve((_a = req.result) !== null && _a !== void 0 ? _a : null); };
            req.onerror = () => resolve(null);
        });
        if (fromCache != null)
            return fromCache;
        if (db.objectStoreNames.contains('hb')) {
            return await new Promise((resolve) => {
                const tx = db.transaction('hb', 'readonly');
                const req = tx.objectStore('hb').get(key);
                req.onsuccess = () => { var _a; return resolve((_a = req.result) !== null && _a !== void 0 ? _a : null); };
                req.onerror = () => resolve(null);
            });
        }
        return null;
    }
    finally {
        db.close();
    }
}
async function removeItem(key) {
    const db = await openDB();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(CACHE_STORE, 'readwrite');
            tx.objectStore(CACHE_STORE).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
        if (db.objectStoreNames.contains('hb')) {
            await new Promise((resolve, reject) => {
                const tx = db.transaction('hb', 'readwrite');
                tx.objectStore('hb').delete(key);
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(tx.error);
            });
        }
    }
    finally {
        db.close();
    }
}
async function hasItem(key) {
    return (await getItem(key)) != null;
}
async function clearItems() {
    const db = await openDB();
    try {
        await new Promise((resolve, reject) => {
            const tx = db.transaction(CACHE_STORE, 'readwrite');
            tx.objectStore(CACHE_STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
        if (db.objectStoreNames.contains('hb')) {
            await new Promise((resolve, reject) => {
                const tx = db.transaction('hb', 'readwrite');
                tx.objectStore('hb').clear();
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(tx.error);
            });
        }
    }
    finally {
        db.close();
    }
}
const KEY_META = 'aes-gcm-key';
async function getStoredCryptoKey() {
    try {
        const value = await withStore(META_STORE, 'readonly', (store) => store.get(KEY_META));
        return value !== null && value !== void 0 ? value : null;
    }
    catch {
        return null;
    }
}
async function setStoredCryptoKey(key) {
    await withStore(META_STORE, 'readwrite', (store) => {
        store.put(key, KEY_META);
    });
}
