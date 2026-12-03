const SEARCH_SESSION_STORAGE_KEY = 'superapp_search_session_id';

let sessionFallbackCounter = 0;

function createSessionId() {
  const cryptoObj: Crypto | undefined =
    typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;

  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID().replace(/-/g, '');
  }

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  sessionFallbackCounter += 1;
  return `sess_${Date.now().toString(36)}_${sessionFallbackCounter.toString(36).padStart(6, '0')}`;
}

export function getSearchSessionId(): string {
  if (typeof window === 'undefined') {
    return 'superapp_ssr_session_01';
  }
  const existing = window.localStorage.getItem(SEARCH_SESSION_STORAGE_KEY);
  if (existing && existing.length >= 16) {
    return existing;
  }
  const created = createSessionId();
  window.localStorage.setItem(SEARCH_SESSION_STORAGE_KEY, created);
  return created;
}
