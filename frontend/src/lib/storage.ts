/** Browser storage can be blocked or full; callers learn whether a write really happened. */
export function readJson<T>(store: 'local' | 'session', key: string, fallback: T): T {
  try {
    const raw = (store === 'local' ? localStorage : sessionStorage).getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(store: 'local' | 'session', key: string, value: unknown): boolean {
  try {
    (store === 'local' ? localStorage : sessionStorage).setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Random per-browser id used to block duplicate reviews. Not an account. */
export function browserToken(): string {
  const existing = readJson<string>('local', 'careroute.token', '');
  if (existing) return existing;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  writeJson('local', 'careroute.token', token);
  return token;
}
