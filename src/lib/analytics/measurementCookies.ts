/**
 * Limpieza best-effort de cookies host-only de medición.
 * Solo la llama la política conservative al elegir «Solo necesarias».
 * En advanced no se usa: Consent Mode gobierna _ga, _gcl_* y el resto.
 *
 * Limitaciones:
 * - No puede borrar cookies HttpOnly ni cookies de terceros establecidas por dominios Google.
 * - Requiere coincidencia de path/domain al crear la cookie; se prueban variantes comunes.
 * - No elimina cookies estrictamente necesarias del sitio (solo prefijos de medición conocidos).
 */
const COOKIE_PREFIXES = ['_ga', '_gid', '_gat', '_gcl_', '_gac_', 'FPID', 'FPLC'];

function parseCookieNames(): string[] {
  if (!document.cookie) return [];
  return document.cookie
    .split(';')
    .map((c) => c.trim().split('=')[0]?.trim())
    .filter((name): name is string => Boolean(name));
}

function expireCookie(name: string): void {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const paths = ['/', ''];
  const domains: string[] = [''];
  if (!isLocal && host) {
    domains.push(host, `.${host}`);
    const parts = host.split('.');
    if (parts.length >= 2) {
      const registrable = parts.slice(-2).join('.');
      if (registrable !== host) {
        domains.push(`.${registrable}`);
      }
    }
  }
  const expires = 'Thu, 01 Jan 1970 00:00:00 GMT';
  for (const path of paths) {
    const p = path || '/';
    for (const domain of domains) {
      const dom = domain ? `; domain=${domain}` : '';
      document.cookie = `${name}=; expires=${expires}; Max-Age=0; path=${p}${dom}`;
      document.cookie = `${name}=; expires=${expires}; Max-Age=0; path=${p}${dom}; secure`;
    }
  }
}

export function clearThirdPartyMeasurementCookiesBestEffort(): void {
  if (typeof document === 'undefined') return;
  const cookies = parseCookieNames();
  for (const name of cookies) {
    if (COOKIE_PREFIXES.some((p) => name === p || name.startsWith(p))) {
      expireCookie(name);
    }
  }
}