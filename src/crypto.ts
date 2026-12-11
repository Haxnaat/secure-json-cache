import { getStoredCryptoKey, setStoredCryptoKey } from './storage';

const algorithm: AesKeyGenParams = { name: 'AES-GCM', length: 256 };

let keyPromise: Promise<CryptoKey> | null = null;

async function createKey(): Promise<CryptoKey> {
  // Non-extractable key can still be stored in IndexedDB and reused across reloads.
  return crypto.subtle.generateKey(algorithm, false, ['encrypt', 'decrypt']);
}

async function getKey(): Promise<CryptoKey> {
  const existing = await getStoredCryptoKey();
  if (existing) return existing;
  const key = await createKey();
  await setStoredCryptoKey(key);
  return key;
}

function getKeyCached(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = getKey().catch((err) => {
      keyPromise = null;
      throw err;
    });
  }
  return keyPromise;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encrypt(data: unknown): Promise<string> {
  const key = await getKeyCached();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  const buffer = new Uint8Array(iv.byteLength + ciphertext.byteLength);
  buffer.set(iv, 0);
  buffer.set(new Uint8Array(ciphertext), iv.byteLength);

  return bytesToBase64(buffer);
}

export async function decrypt(data: string): Promise<unknown> {
  const key = await getKeyCached();
  const raw = base64ToBytes(data);
  const iv = raw.slice(0, 12);
  const ciphertext = raw.slice(12);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(decrypted)) as unknown;
}
