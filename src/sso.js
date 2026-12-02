// One sign-in for the TBS Panthers sites. People sign in once at the Panthers App; this page
// receives a short, single-use pass from it and opens a normal session. Nothing here changes how
// school staff sign in with an emailed code.
import { supabase, supabaseUrl, supabaseAnonKey } from './supabase';

const SITE_KEY = 'journey';
const PANTHERS = 'https://panthers.british-school.org';

let statusPromise = null;
/** { enabled, login_url, sites[] } — public, no personal data. Cached for the page's life. */
export function ssoStatus() {
  if (!supabase) return Promise.resolve({ enabled: false, login_url: PANTHERS, sites: [] });
  if (!statusPromise) {
    statusPromise = supabase
      .rpc('sso_site_status', { p_site_key: SITE_KEY })
      .then(({ data }) => ({
        enabled: Boolean(data?.enabled),
        login_url: data?.login_url || PANTHERS,
        sites: Array.isArray(data?.sites) ? data.sites : [],
      }))
      .catch(() => ({ enabled: false, login_url: PANTHERS, sites: [] }));
  }
  return statusPromise;
}

/** Where "Continue with Panthers" goes: the Panthers App confirms who it is, then sends them straight back. */
export function panthersSignInUrl(loginUrl, siteKey, returnTo) {
  const base = String(loginUrl || PANTHERS).replace(/\/+$/, '');
  return `${base}/?sso_site=${encodeURIComponent(siteKey)}&return_to=${encodeURIComponent(returnTo)}`;
}

export function currentReturnUrl() {
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}`;
}

function hashParam(name) {
  const m = new RegExp(`[#&]${name}=([^&]*)`).exec(window.location.hash || '');
  return m ? decodeURIComponent(m[1]) : '';
}

/** What this page was opened for: 'ticket', 'signout', or '' (nothing special). */
export function ssoIntent() {
  if (/^[0-9a-f]{64}$/.test(hashParam('sso_ticket'))) return 'ticket';
  if (hashParam('sso_signout')) return 'signout';
  return '';
}

function clearHash() {
  try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (_e) { /* ignore */ }
}

/** Swap the pass for a session. Resolves to the same-site path to open next, or '' if it did not work. */
export async function redeemFromHash() {
  const ticket = hashParam('sso_ticket');
  clearHash(); // the pass never stays in the address bar or history
  if (!supabase || !ticket) return '';
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/sso-redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: supabaseAnonKey },
      body: JSON.stringify({ site_key: SITE_KEY, ticket }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.token_hash) return '';
    const { error } = await supabase.auth.verifyOtp({ token_hash: body.token_hash, type: body.type || 'magiclink' });
    if (error) return '';
    try {
      const u = new URL(body.return_to || '/', window.location.origin);
      return u.origin === window.location.origin ? u.pathname + u.search : '/';
    } catch (_e) {
      return '/';
    }
  } catch (_e) {
    return '';
  }
}

/** "Sign out of all sites" passing through: sign out here, then carry on to the next address. */
export async function signOutAndContinue() {
  const next = hashParam('sso_signout');
  clearHash();
  try { await supabase?.auth.signOut(); } catch (_e) { /* ignore */ }
  let target = '/';
  try {
    const u = new URL(next);
    if (u.origin === PANTHERS) target = u.toString(); // only ever back to the Panthers App
  } catch (_e) { /* ignore */ }
  window.location.replace(target);
}
