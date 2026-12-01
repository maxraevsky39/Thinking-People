export const CONSENT_COOKIE = 'tp_cookie_consent';
export const CONSENT_VERSION = 1;
export const CONSENT_DAYS = 180;
export type Consent = { version: number; analytics: boolean; savedAt: number };
export function readConsent(cookie: string, now = Date.now()): Consent | null {
  try {
    const pair = cookie.split(';').find(x => x.trim().startsWith(CONSENT_COOKIE + '='));
    if (!pair) return null;
    const value = JSON.parse(decodeURIComponent(pair.trim().slice(CONSENT_COOKIE.length + 1)));
    return value.version === CONSENT_VERSION && typeof value.analytics === 'boolean' &&
      typeof value.savedAt === 'number' && value.savedAt <= now && now - value.savedAt < CONSENT_DAYS * 86400000 ? value : null;
  } catch { return null; }
}
export function consentCookie(analytics: boolean, now = Date.now()): string {
  const value: Consent = { version: CONSENT_VERSION, analytics, savedAt: now };
  return `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${CONSENT_DAYS * 86400}; Path=/; SameSite=Lax; Secure`;
}
