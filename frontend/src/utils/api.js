const RAW_API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
export const API_BASE = RAW_API_BASE;
const FALLBACK_API = 'http://localhost:5001/api';
const IS_PROD = process.env.NODE_ENV === 'production';

if (
  IS_PROD &&
  typeof window !== 'undefined' &&
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(API_BASE) &&
  !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
) {
  console.error('[Config] NEXT_PUBLIC_API_URL is pointing to localhost in production. Set NEXT_PUBLIC_API_URL to your live backend /api URL and rebuild.');
}

let activeBase = API_BASE;

export async function fetchApi(endpoint, options = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('examvory_token') : null;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const formattedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  try {
    const url = `${activeBase}${formattedEndpoint}`;
    const res = await fetch(url, { ...options, headers });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const err = new Error(errorData.error || `Request failed with status ${res.status}`);
      err.status = res.status;
      err.data = errorData;
      throw err;
    }
    return await res.json();
  } catch (err) {
    // Only probe secondary localhost port in non-production development environments
    if (!IS_PROD && activeBase === API_BASE && (err.message.includes('Failed to fetch') || err.message.includes('fetch failed') || err.name === 'TypeError')) {
      try {
        const fallbackUrl = `${FALLBACK_API}${formattedEndpoint}`;
        const fallbackRes = await fetch(fallbackUrl, { ...options, headers });
        if (fallbackRes.ok) {
          activeBase = FALLBACK_API;
          return await fallbackRes.json();
        }
      } catch {
        // Fallback unreachable; rethrow original error
      }
    }
    if (!IS_PROD) {
      console.warn(`API fetch error on ${endpoint}:`, err.message);
    }
    throw err;
  }
}

export async function fetchApiBlob(endpoint, options = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('examvory_token') : null;
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const formattedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  try {
    const res = await fetch(`${activeBase}${formattedEndpoint}`, { ...options, headers });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const err = new Error(errorData.error || `Request failed with status ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.blob();
  } catch (err) {
    if (!IS_PROD && activeBase === API_BASE && (err.message.includes('Failed to fetch') || err.message.includes('fetch failed') || err.name === 'TypeError')) {
      const fallbackRes = await fetch(`${FALLBACK_API}${formattedEndpoint}`, { ...options, headers });
      if (fallbackRes.ok) {
        activeBase = FALLBACK_API;
        return await fallbackRes.blob();
      }
    }
    throw err;
  }
}
