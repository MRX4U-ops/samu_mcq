import { supabase } from '../lib/supabase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) {
    throw new Error('Authentication expired. Please sign in again.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function apiRequest(path, options = {}) {
  const headers = options.public ? { 'Content-Type': 'application/json' } : await getAuthHeaders();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 28000);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json.error || json.message || `Request failed (${res.status})`);
      err.status = res.status;
      if (json.currentVersion !== undefined) err.currentVersion = json.currentVersion;
      throw err;
    }
    return json;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.', { cause: err });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const resumeApi = {
  listResumes: () => apiRequest('/api/resumes'),
  getResume: (id) => apiRequest(`/api/resumes/${encodeURIComponent(id)}`),
  createResume: (payload) => apiRequest('/api/resumes', { method: 'POST', body: payload }),
  updateResume: (id, payload) => apiRequest(`/api/resumes/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  duplicateResume: (id, title) => apiRequest(`/api/resumes/${encodeURIComponent(id)}/duplicate`, { method: 'POST', body: { title } }),
  deleteResume: (id) => apiRequest(`/api/resumes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createShare: (id, expiresInDays) => apiRequest(`/api/resumes/${encodeURIComponent(id)}/share`, { method: 'POST', body: { expiresInDays } }),
  revokeShare: (id) => apiRequest(`/api/resumes/${encodeURIComponent(id)}/share`, { method: 'DELETE' }),
  getPublicShared: (token) => apiRequest(`/api/resumes/public/${encodeURIComponent(token)}`, { public: true }),
  getImportPreview: () => apiRequest('/api/resumes/import-preview'),
  runCopilot: (payload) => apiRequest('/api/resumes/ai/copilot', { method: 'POST', body: payload, timeoutMs: 32000 }),
  runReview: (payload) => apiRequest('/api/resumes/ai/review', { method: 'POST', body: payload, timeoutMs: 32000 }),
};
