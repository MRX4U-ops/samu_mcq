import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell, Plus, Send, Clock, Edit3, Trash2, X, BarChart3,
  CheckCircle2, Users, Eye, EyeOff, AlertTriangle, RefreshCw, Search, Ban
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const CATEGORIES = [
  { value: 'announcements', label: 'Important Announcements' },
  { value: 'content_updates', label: 'MCQ & Content Updates' },
  { value: 'subscription', label: 'Subscription Notifications' },
  { value: 'quiz_battle', label: 'Quiz & Battle Notifications' },
  { value: 'account_security', label: 'Account & Security' },
];

const TARGET_TYPES = [
  { value: 'all', label: 'All Students' },
  { value: 'selected_users', label: 'Selected Student IDs' },
  { value: 'course', label: 'By Course Year' },
  { value: 'subscription_status', label: 'By Subscription Status' },
];

const STATUS_BADGE = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

const EMPTY_FORM = {
  title: '',
  message: '',
  type: 'announcements',
  imageUrl: '',
  actionText: '',
  actionUrl: '',
  targetType: 'all',
  targetIdsRaw: '',
  mode: 'publish',
  scheduledAt: '',
};

const Notifications = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [summary, setSummary] = useState({
    totalCreated: 0,
    totalRecipients: 0,
    totalDelivered: 0,
    totalRead: 0,
    totalUnread: 0,
    readPercentage: 0,
    scheduledCount: 0,
    failedDeliveries: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [analyticsModal, setAnalyticsModal] = useState(null);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (fromDate) params.set('fromDate', fromDate);
      if (toDate) params.set('toDate', toDate);
      if (search.trim()) params.set('search', search.trim());

      const { data } = await axiosInstance.get(`/admin/notifications?${params.toString()}`);
      setCampaigns(data?.campaigns || []);
      if (data?.summary) setSummary(data.summary);
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to load notifications', 'error');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, fromDate, toDate, search]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (c) => {
    setEditingId(c.id);
    setForm({
      title: c.title || '',
      message: c.message || '',
      type: c.type || 'announcements',
      imageUrl: c.imageUrl || '',
      actionText: c.actionText || '',
      actionUrl: c.actionUrl || '',
      targetType: c.targetType || 'all',
      targetIdsRaw: Array.isArray(c.targetIds) ? c.targetIds.join(', ') : '',
      mode: c.status === 'scheduled' ? 'scheduled' : 'draft',
      scheduledAt: c.scheduledAt ? c.scheduledAt.slice(0, 16) : '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      notify('Title and message are required', 'error');
      return;
    }
    if (form.mode === 'scheduled' && !form.scheduledAt) {
      notify('Please pick a future date and time to schedule', 'error');
      return;
    }

    setSaving(true);
    try {
      const targetIds = form.targetType === 'all'
        ? []
        : form.targetIdsRaw.split(',').map((s) => s.trim()).filter(Boolean);

      const payload = {
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
        imageUrl: form.imageUrl.trim(),
        actionText: form.actionText.trim(),
        actionUrl: form.actionUrl.trim(),
        targetType: form.targetType,
        targetIds,
        mode: form.mode,
        scheduledAt: form.mode === 'scheduled' ? new Date(form.scheduledAt).toISOString() : null,
      };

      if (editingId) {
        await axiosInstance.put(`/admin/notifications/${editingId}`, payload);
        if (form.mode === 'publish') {
          await axiosInstance.post(`/admin/notifications/${editingId}/publish`);
          notify('Notification updated & published!');
        } else if (form.mode === 'scheduled') {
          await axiosInstance.post(`/admin/notifications/${editingId}/schedule`, { scheduledAt: payload.scheduledAt });
          notify('Scheduled notification updated!');
        } else {
          notify('Draft updated!');
        }
      } else {
        await axiosInstance.post('/admin/notifications', payload);
        notify(
          form.mode === 'publish'
            ? 'Notification published & delivered!'
            : form.mode === 'scheduled'
            ? 'Notification scheduled!'
            : 'Draft saved!'
        );
      }

      setShowModal(false);
      loadCampaigns();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to save notification', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNow = async (id) => {
    try {
      await axiosInstance.post(`/admin/notifications/${id}/publish`);
      notify('Notification published and delivered!');
      loadCampaigns();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to publish', 'error');
    }
  };

  const handleCancelScheduled = async (id) => {
    try {
      await axiosInstance.post(`/admin/notifications/${id}/cancel`);
      notify('Scheduled notification cancelled');
      loadCampaigns();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to cancel', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this notification and its delivered copies?')) return;
    try {
      await axiosInstance.delete(`/admin/notifications/${id}`);
      notify('Notification deleted');
      loadCampaigns();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to delete', 'error');
    }
  };

  const handleViewAnalytics = async (id) => {
    try {
      const { data } = await axiosInstance.get(`/admin/notifications/${id}/analytics`);
      setAnalyticsModal(data);
    } catch (err) {
      notify('Failed to load analytics', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-xl font-bold text-sm text-white ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Bell className="text-indigo-600" size={26} />
            Notification Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create, target, schedule, and analyze in-app & FCM push notifications.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadCampaigns}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-bold flex items-center gap-2"
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 shadow-md shadow-indigo-600/20"
          >
            <Plus size={16} /> Create Notification
          </button>
        </div>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Created', value: summary.totalCreated, icon: Bell, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Total Recipients', value: summary.totalRecipients, icon: Users, color: 'text-sky-600', bg: 'bg-sky-50' },
          { label: 'Delivered', value: summary.totalDelivered, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: `Read (${summary.readPercentage}%)`, value: summary.totalRead, icon: Eye, color: 'text-violet-600', bg: 'bg-violet-50' },
          { label: 'Unread', value: summary.totalUnread, icon: EyeOff, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Scheduled', value: summary.scheduledCount, icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Failed Deliveries', value: summary.failedDeliveries, icon: AlertTriangle, color: 'text-rose-600', bg: 'bg-rose-50' },
          { label: 'Read Rate', value: `${summary.readPercentage}%`, icon: BarChart3, color: 'text-teal-600', bg: 'bg-teal-50' },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
            <div className={`w-11 h-11 rounded-xl ${card.bg} flex items-center justify-center shrink-0`}>
              <card.icon className={card.color} size={20} />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500">{card.label}</div>
              <div className="text-xl font-black text-slate-900">{card.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title or message..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="scheduled">Scheduled</option>
          <option value="draft">Draft</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          title="From Date"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          title="To Date"
        />
      </div>

      {/* Campaigns History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Notification</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Target</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Delivery / Read</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 font-semibold">
                    Loading notifications...
                  </td>
                </tr>
              ) : campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 font-semibold">
                    No notifications found. Click "Create Notification" to send your first alert.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 max-w-xs">
                      <div className="font-bold text-slate-900 truncate">{c.title}</div>
                      <div className="text-xs text-slate-500 line-clamp-2">{c.message}</div>
                      {c.scheduledAt && c.status === 'scheduled' && (
                        <div className="text-[11px] text-amber-700 font-semibold mt-1">
                          Scheduled: {new Date(c.scheduledAt).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                      {CATEGORIES.find((x) => x.value === c.type)?.label || c.type}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                      {c.targetType}
                      {c.targetIds?.length > 0 && ` (${c.targetIds.join(', ')})`}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase ${STATUS_BADGE[c.status] || STATUS_BADGE.draft}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-bold text-slate-800">
                        {c.analytics?.totalDelivered || 0} delivered
                      </div>
                      <div className="text-slate-500">
                        {c.analytics?.totalRead || 0} read ({c.analytics?.readPercentage || 0}%)
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {c.status !== 'published' && c.status !== 'cancelled' && (
                          <button
                            onClick={() => handlePublishNow(c.id)}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            title="Publish Now"
                          >
                            <Send size={15} />
                          </button>
                        )}
                        {c.status !== 'published' && (
                          <button
                            onClick={() => openEditModal(c)}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                            title="Edit"
                          >
                            <Edit3 size={15} />
                          </button>
                        )}
                        {c.status === 'scheduled' && (
                          <button
                            onClick={() => handleCancelScheduled(c.id)}
                            className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100"
                            title="Cancel Schedule"
                          >
                            <Ban size={15} />
                          </button>
                        )}
                        <button
                          onClick={() => handleViewAnalytics(c.id)}
                          className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          title="View Analytics"
                        >
                          <BarChart3 size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-lg font-black text-slate-900">
                {editingId ? 'Edit Notification' : 'Create New Notification'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Title *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. New Physiology MCQs Added!"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Message / Description *</label>
                <textarea
                  rows={3}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Write the notification message..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Target Audience</label>
                  <select
                    value={form.targetType}
                    onChange={(e) => setForm({ ...form, targetType: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {TARGET_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {form.targetType !== 'all' && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {form.targetType === 'selected_users'
                      ? 'Student User IDs (comma-separated UUIDs)'
                      : form.targetType === 'course'
                      ? 'Course Years (e.g. 1st Course, 2nd Course)'
                      : 'Subscription Statuses (active, expired, free)'}
                  </label>
                  <input
                    type="text"
                    value={form.targetIdsRaw}
                    onChange={(e) => setForm({ ...form, targetIdsRaw: e.target.value })}
                    placeholder={
                      form.targetType === 'selected_users'
                        ? 'uuid-1, uuid-2'
                        : form.targetType === 'course'
                        ? '1st Course, 2nd Course'
                        : 'active, expired, free'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Optional Banner Image URL</label>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Action Button Text (optional)</label>
                  <input
                    type="text"
                    value={form.actionText}
                    onChange={(e) => setForm({ ...form, actionText: e.target.value })}
                    placeholder="e.g. Practice Now"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Action Destination (optional)</label>
                  <input
                    type="text"
                    value={form.actionUrl}
                    onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
                    placeholder="e.g. /home or /subscribe"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Delivery Mode</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="publish">Publish Immediately</option>
                    <option value="scheduled">Schedule for Future</option>
                    <option value="draft">Save as Draft</option>
                  </select>
                </div>

                {form.mode === 'scheduled' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Schedule Date & Time</label>
                    <input
                      type="datetime-local"
                      value={form.scheduledAt}
                      onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm"
                      required
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-50"
                >
                  {saving ? 'Saving...' : form.mode === 'publish' ? 'Publish Notification' : form.mode === 'scheduled' ? 'Schedule Notification' : 'Save Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Analytics Modal */}
      {analyticsModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-slate-900">Delivery Analytics</h3>
              <button onClick={() => setAnalyticsModal(null)} className="p-1 rounded-lg hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <div className="text-sm font-bold text-slate-800 mb-3">{analyticsModal.title}</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Recipients</div>
                <div className="text-lg font-black">{analyticsModal.analytics?.totalRecipients || 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50">
                <div className="text-xs text-emerald-700">Delivered</div>
                <div className="text-lg font-black text-emerald-800">{analyticsModal.analytics?.totalDelivered || 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50">
                <div className="text-xs text-indigo-700">Read</div>
                <div className="text-lg font-black text-indigo-800">{analyticsModal.analytics?.totalRead || 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50">
                <div className="text-xs text-amber-700">Unread</div>
                <div className="text-lg font-black text-amber-800">{analyticsModal.analytics?.totalUnread || 0}</div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50">
                <div className="text-xs text-violet-700">Read Rate</div>
                <div className="text-lg font-black text-violet-800">{analyticsModal.analytics?.readPercentage || 0}%</div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50">
                <div className="text-xs text-rose-700">Failed</div>
                <div className="text-lg font-black text-rose-800">{analyticsModal.analytics?.failedDeliveries || 0}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Notifications;
