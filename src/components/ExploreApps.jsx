import { useEffect, useRef, useState } from 'react';
import { ssoStatus, panthersSignInUrl } from '../sso';

/* "Explore more PE apps": a small, quiet link next to Sign out. Shown only when single sign-in is on. */
export default function ExploreApps({ className = '', label = false }) {
  const [status, setStatus] = useState(null);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => { ssoStatus().then(setStatus); }, []);
  useEffect(() => {
    if (!open) return undefined;
    const close = event => { if (box.current && !box.current.contains(event.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);

  if (!status?.enabled) return null;
  const others = status.sites.filter(site => site.site_key !== 'journey');
  if (!others.length) return null;

  const href = site => (site.site_key === 'panthers_app'
    ? site.landing_url
    : panthersSignInUrl(status.login_url, site.site_key, site.landing_url));

  return (
    <span className={`exploreApps ${className}`} ref={box}>
      <button type="button" className="exploreBtn" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label="Explore more PE apps" title="Explore more PE apps">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
        </svg>
        {label && <span>Explore more PE apps</span>}
      </button>
      {open && (
        <div className="exploreMenu" role="menu">
          <p>Already signed in. No code needed.</p>
          {others.map(site => (
            <a key={site.site_key} href={href(site)} role="menuitem">
              <b>{site.name}</b>
              <small>{site.tagline}</small>
            </a>
          ))}
        </div>
      )}
    </span>
  );
}
