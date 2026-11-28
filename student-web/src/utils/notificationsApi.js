import { supabase } from '../lib/supabase';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const CATEGORY_META = {
  announcements: { label: 'Announcement', bg: '#E0F2FE', color: '#0369A1' },
  content_updates: { label: 'Content Update', bg: '#ECFDF5', color: '#047857' },
  subscription: { label: 'Subscription', bg: '#FEF3C7', color: '#B45309' },
  subscription_activated: { label: 'Subscription', bg: '#DCFCE7', color: '#15803D' },
  subscription_expired: { label: 'Subscription', bg: '#FEE2E2', color: '#B91C1C' },
  payment_verification: { label: 'Payment', bg: '#FEF3C7', color: '#B45309' },
  payment_rejected: { label: 'Payment', bg: '#FEE2E2', color: '#B91C1C' },
  quiz_battle: { label: 'Quiz & Battle', bg: '#F3E8FF', color: '#7E22CE' },
  account_security: { label: 'Account & Security', bg: '#FFE4E6', color: '#BE123C' },
};

export function getCategoryMeta(type) {
  return CATEGORY_META[type] || { label: 'Notification', bg: '#F1F5F9', color: '#475569' };
}

export function groupNotificationsByDate(list = []) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;

  const groups = { Today: [], Yesterday: [], Earlier: [] };
  for (const item of list) {
    const ts = new Date(item.created_at).getTime();
    if (ts >= todayStart) groups.Today.push(item);
    else if (ts >= yesterdayStart) groups.Yesterday.push(item);
    else groups.Earlier.push(item);
  }
  return Object.entries(groups).filter(([, items]) => items.length > 0);
}

export const notificationsApi = {
  async list({ page = 1, limit = 15, type = 'all', unreadOnly = false } = {}) {
    const headers = await authHeaders();
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      type,
      unreadOnly: String(unreadOnly),
    });
    const res = await fetch(`${API_BASE_URL}/api/notifications?${qs}`, { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
    return data;
  },

  async unreadCount() {
    const headers = await authHeaders();
    const res = await fetch(`${API_BASE_URL}/api/notifications/unread-count`, { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load unread count');
    return data.unreadCount || 0;
  },

  async markRead(id) {
    const headers = await authHeaders();
    const res = await fetch(`${API_BASE_URL}/api/notifications/${id}/read`, {
      method: 'PATCH',
      headers,
    });
    if (!res.ok) throw new Error('Failed to mark notification as read');
    return res.json();
  },

  async markAllRead() {
    const headers = await authHeaders();
    const res = await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
      method: 'PATCH',
      headers,
    });
    if (!res.ok) throw new Error('Failed to mark all read');
    return res.json();
  },

  async remove(id) {
    const headers = await authHeaders();
    const res = await fetch(`${API_BASE_URL}/api/notifications/${id}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) throw new Error('Failed to delete notification');
    return res.json();
  },

  async clearAll() {
    const headers = await authHeaders();
    const res = await fetch(`${API_BASE_URL}/api/notifications/clear-all`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) throw new Error('Failed to clear notifications');
    return res.json();
  },
};
