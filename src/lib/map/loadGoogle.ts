/* eslint-disable @typescript-eslint/no-explicit-any */
let loading: Promise<void> | null = null;

/**
 * Loads the Google Maps JavaScript API once. Rejects on missing key, network
 * failure, timeout or an authorization/quota failure so the caller can fall back to Leaflet.
 */
export function loadGoogleMaps(key: string | undefined, lang: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  const w = window as any;
  if (w.google?.maps?.Map) return Promise.resolve();
  if (!key) return Promise.reject(new Error('missing key'));
  if (loading) return loading;

  loading = new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      loading = null;
      reject(new Error('timeout'));
    }, 12000);

    w.__phGmReady = () => {
      window.clearTimeout(timer);
      resolve();
    };
    const prevAuthFailure = w.gm_authFailure;
    w.gm_authFailure = () => {
      window.clearTimeout(timer);
      loading = null;
      w.__phGmAuthFailed = true;
      window.dispatchEvent(new Event('ph-gm-auth-failure'));
      if (typeof prevAuthFailure === 'function') prevAuthFailure();
      reject(new Error('auth failure'));
    };

    const s = document.createElement('script');
    s.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}` +
      `&libraries=places&language=${lang === 'bn' ? 'bn' : 'en'}&region=BD&callback=__phGmReady`;
    s.async = true;
    s.defer = true;
    s.onerror = () => {
      window.clearTimeout(timer);
      loading = null;
      reject(new Error('network'));
    };
    document.head.appendChild(s);
  });
  return loading;
}
