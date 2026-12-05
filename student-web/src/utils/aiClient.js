import { supabase } from '../lib/supabase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function getAccessToken() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    let token = session?.access_token || null;

    // Self-heal legacy bloated JWTs (>8KB) caused by base64 avatar_url in user_metadata
    if (token && token.length > 8000) {
      const av = session?.user?.user_metadata?.avatar_url;
      if (typeof av === 'string' && av.length > 1000) {
        await supabase.from('profiles').update({ avatar_url: av }).eq('id', session.user.id).catch(() => {});
        await supabase.auth.updateUser({ data: { avatar_url: null } }).catch(() => {});
      }
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed?.session?.access_token) {
        token = refreshed.session.access_token;
      }
    }

    if (token) return token;
    const { data: refreshed } = await supabase.auth.refreshSession();
    return refreshed?.session?.access_token || null;
  } catch {
    return null;
  }
}

async function fetchWithColdStartRetry(url, options, maxAttempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, options);
      if ([502, 503, 504].includes(response.status) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 3000));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      // Network / CORS on Render 502 cold-start throws TypeError: Failed to fetch
      if (attempt < maxAttempts) {
        // Ping root health endpoint to help wake Render container before retrying
        fetch(`${API_BASE_URL}/`).catch(() => {});
        await new Promise((r) => setTimeout(r, attempt * 3000));
        continue;
      }
    }
  }
  throw lastError || new Error('Unable to reach AI server. Please try again in a few seconds.');
}

export async function requestAI({ question, language = 'English', history = [], imageBase64 = null, prompt = '' }) {
  const token = await getAccessToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const endpoint = imageBase64 ? `${API_BASE_URL}/api/ai/analyze-image` : `${API_BASE_URL}/api/ai/ask`;
  const payload = imageBase64
    ? { imageBase64, prompt, language }
    : { question, language, history };

  let response = await fetchWithColdStartRetry(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    try {
      const { data: refreshed } = await supabase.auth.refreshSession();
      const freshToken = refreshed?.session?.access_token;
      if (freshToken) {
        response = await fetchWithColdStartRetry(endpoint, {
          method: 'POST',
          headers: { ...headers, Authorization: `Bearer ${freshToken}` },
          body: JSON.stringify(payload),
        });
      }
    } catch {}
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}
