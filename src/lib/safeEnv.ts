/**
 * Exception-safe wrappers around browser storage, History API,
 * and subpath-proxy-aware routing so /, /host, /play, /sim work everywhere.
 */

export type AppRouteKey = '/' | '/host' | '/play' | '/sim';

const memoryLocal = new Map<string, string>();
const memorySession = new Map<string, string>();

const ROUTE_SUFFIX_RE = /\/(host|play|sim)\/?$/i;

export function safeLocalGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryLocal.get(key) ?? null;
  }
}

export function safeLocalSet(key: string, value: string): void {
  memoryLocal.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Fallback stored in memory
  }
}

export function safeLocalRemove(key: string): void {
  memoryLocal.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return memorySession.get(key) ?? null;
  }
}

export function safeSessionSet(key: string, value: string): void {
  memorySession.set(key, value);
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore
  }
}

export function safeSessionRemove(key: string): void {
  memorySession.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function getSafePathname(): string {
  try {
    return window.location.pathname || '/';
  } catch {
    return '/';
  }
}

export function getSafeHash(): string {
  try {
    return window.location.hash || '';
  } catch {
    return '';
  }
}

/**
 * Detects any reverse-proxy base path prefix before /host, /play, or /sim,
 * safely ignoring .html filenames.
 */
export function getBasePrefix(): string {
  const pathname = getSafePathname().replace(/\/index\.html$/i, '');
  if (ROUTE_SUFFIX_RE.test(pathname)) {
    return pathname.replace(ROUTE_SUFFIX_RE, '');
  }
  const trimmed = pathname.replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';
  return trimmed;
}

export function resolveAppRoute(): AppRouteKey {
  const hash = getSafeHash().replace(/^#/, '');
  if (hash) {
    const cleanHash = hash.split('?')[0];
    const m = cleanHash.match(/(?:^|\/)(host|play|sim)\/?$/i);
    if (m) return `/${m[1].toLowerCase()}` as AppRouteKey;
  }

  const pathname = getSafePathname();
  const match = pathname.match(ROUTE_SUFFIX_RE);
  if (match) {
    return `/${match[1].toLowerCase()}` as AppRouteKey;
  }

  const routeParam = getSafeSearchParam('route');
  if (routeParam && /^(host|play|sim)$/i.test(routeParam)) {
    return `/${routeParam.toLowerCase()}` as AppRouteKey;
  }

  return '/';
}

export function safePushPath(pathWithQuery: string): void {
  try {
    const prefix = getBasePrefix();
    const normalized = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
    const fullTarget = normalized === '/' ? prefix || '/' : `${prefix}${normalized}`;
    window.history.pushState({}, '', fullTarget);
  } catch {
    // Handled via React state in sandboxed iframes
  }
}

export function getSafeOrigin(): string {
  try {
    if (window.location.origin && window.location.origin !== 'null') {
      return window.location.origin;
    }
  } catch {
    // Ignore
  }
  return '';
}

export function getSafeSearchParam(name: string): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const direct = params.get(name);
    if (direct) return direct;
    const hash = getSafeHash();
    const qIdx = hash.indexOf('?');
    if (qIdx !== -1) {
      return new URLSearchParams(hash.slice(qIdx + 1)).get(name);
    }
    return null;
  } catch {
    return null;
  }
}
