import { encrypt, decrypt } from './crypto';
import { setItem, getItem, removeItem, clearItems, hasItem } from './storage';

export interface CacheOptions {
  /** Time to live in seconds. Defaults to 48 hours. */
  ttl?: number;
}

interface CachePayload {
  value: unknown;
  expiresAt: number;
}

const DEFAULT_TTL = 48 * 3600;

function assertBrowser(): void {
  if (typeof indexedDB === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('secure-json-cache requires a browser with IndexedDB and Web Crypto');
  }
}

async function set(key: string, value: unknown, options: CacheOptions = {}): Promise<void> {
  assertBrowser();
  if (!key) throw new Error('Cache key is required');
  const ttl = options.ttl ?? DEFAULT_TTL;
  const expiresAt = Date.now() + ttl * 1000;
  const payload: CachePayload = { value, expiresAt };
  const encrypted = await encrypt(payload);
  await setItem(key, encrypted);
}

async function get<T = unknown>(key: string): Promise<T | null> {
  assertBrowser();
  if (!key) throw new Error('Cache key is required');
  const encrypted = await getItem(key);
  if (!encrypted) return null;

  try {
    const payload = (await decrypt(encrypted)) as CachePayload;
    if (typeof payload?.expiresAt !== 'number') {
      await removeItem(key);
      return null;
    }
    if (Date.now() > payload.expiresAt) {
      await removeItem(key);
      return null;
    }
    return payload.value as T;
  } catch {
    return null;
  }
}

async function reset(key: string): Promise<void> {
  assertBrowser();
  if (!key) throw new Error('Cache key is required');
  await removeItem(key);
}

async function has(key: string): Promise<boolean> {
  assertBrowser();
  if (!key) throw new Error('Cache key is required');
  const value = await get(key);
  return value != null;
}

async function clear(): Promise<void> {
  assertBrowser();
  await clearItems();
}

const cache = { set, get, reset, has, clear };
export default cache;
export { set, get, reset, has, clear };
