# secure-json-cache

Browser JSON cache backed by **IndexedDB**, with **AES-GCM** encryption and **TTL** expiry.

Useful for keeping non-secret app state out of plain `localStorage`. Values are encrypted before they are written to IndexedDB.

## Install

```bash
npm install secure-json-cache
```

## Requirements

- Browser environment with `indexedDB` and `crypto.subtle` (HTTPS or localhost)
- Not for Node.js server runtimes

## Usage

```ts
import cache from 'secure-json-cache';

await cache.set('user', { name: 'Hasnat' }, { ttl: 3600 }); // seconds
const user = await cache.get<{ name: string }>('user');
await cache.has('user');
await cache.reset('user'); // remove one key
await cache.clear(); // remove all cached entries
```

### React

```tsx
import { useEffect, useState } from 'react';
import cache from 'secure-json-cache';

function useCachedUser() {
  const [user, setUser] = useState<{ name: string } | null>(null);

  useEffect(() => {
    void cache.get<{ name: string }>('user').then(setUser);
  }, []);

  return user;
}
```

## API

| Method | Description |
| --- | --- |
| `set(key, value, { ttl? })` | Encrypt and store. Default TTL is 48 hours. |
| `get(key)` | Decrypt and return value, or `null` if missing/expired/corrupt. |
| `has(key)` | `true` if a non-expired value exists. |
| `reset(key)` | Delete one key. |
| `clear()` | Delete all cache entries. |

## Security notes

- Encryption uses a **persistent non-extractable AES-GCM key** stored in IndexedDB, so values survive page reloads in the same origin.
- This reduces casual inspection of cached JSON in DevTools compared with `localStorage`.
- It does **not** protect data from a fully compromised origin (XSS, malicious extensions, physical access to the profile). Do not store passwords, refresh tokens, or payment secrets here.

## License

MIT
