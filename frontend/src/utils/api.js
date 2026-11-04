const PRIMARY_API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const FALLBACK_API = 'http://localhost:5001/api';

let activeBase = PRIMARY_API;

export async function fetchApi(endpoint, options = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('mockmaster_token') : null;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const formattedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  // Try current active base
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
    // If primary failed due to network / connection refused, try fallback port 5001
    if (activeBase === PRIMARY_API && (err.message.includes('Failed to fetch') || err.message.includes('fetch failed') || err.name === 'TypeError')) {
      try {
        const fallbackUrl = `${FALLBACK_API}${formattedEndpoint}`;
        const fallbackRes = await fetch(fallbackUrl, { ...options, headers });
        if (fallbackRes.ok) {
          activeBase = FALLBACK_API; // switch active base
          return await fallbackRes.json();
        }
      } catch (fallbackErr) {
        // Both failed, throw original
      }
    }
    console.warn(`API fetch error on ${endpoint}:`, err.message);
    throw err;
  }
}
