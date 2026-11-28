import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, MessageSquare, Bug, Lightbulb, Megaphone, Flag, ShieldBan,
  Pin, Trash2, CheckCircle2, RefreshCw, Search, Send, BarChart3
} from 'lucide-react';
import axiosInstance from '../services/axiosInstance';

const BUG_STATUSES = ['Submitted', 'Under Review', 'Confirmed', 'In Progress', 'Fixed', 'Rejected'];
const FEATURE_STATUSES = ['Submitted', 'Under Review', 'Planned', 'In Progress', 'Shipped', 'Declined'];

export default function CommunityManagement() {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [posts, setPosts] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [reports, setReports] = useState([]);
  const [restrictions, setRestrictions] = useState({});
  const [modLogs, setModLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [editBug, setEditBug] = useState({ bugStatus: 'Submitted', priority: 'medium', resolutionMessage: '', internalNotes: '' });
  const [editFeature, setEditFeature] = useState({ devStatus: 'Submitted', statusNote: '' });
  const [officialReply, setOfficialReply] = useState('');

  const [annForm, setAnnForm] = useState({ title: '', message: '', category: 'Website Update', pinned: true });
  const [restrictForm, setRestrictForm] = useState({ userId: '', type: 'temporary', hours: 24, reason: '' });
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, ps, anns, reps, rests, logs] = await Promise.all([
        axiosInstance.get('/admin/community/overview'),
        axiosInstance.get('/admin/community/posts', { params: { category: categoryFilter, search } }),
        axiosInstance.get('/admin/community/announcements'),
        axiosInstance.get('/admin/community/reports'),
        axiosInstance.get('/admin/community/restrictions'),
        axiosInstance.get('/admin/community/moderation-logs'),
      ]);
      setOverview(ov.data);
      setPosts(ps.data || []);
      setAnnouncements(anns.data || []);
      setReports(reps.data || []);
      setRestrictions(rests.data || {});
      setModLogs(logs.data || []);
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to load community data');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openManagePost = (p) => {
    setSelectedPost(p);
    setOfficialReply(p.officialReply?.message || '');
    if (p.bugMeta) {
      setEditBug({
        bugStatus: p.bugMeta.bugStatus || 'Submitted',
        priority: p.bugMeta.priority || 'medium',
        resolutionMessage: p.bugMeta.resolutionMessage || '',
        internalNotes: p.bugMeta.internalNotes || '',
      });
    }
    if (p.featureMeta) {
      setEditFeature({
        devStatus: p.featureMeta.devStatus || 'Submitted',
        statusNote: p.featureMeta.statusNote || '',
      });
    }
  };

  const handleSavePostChanges = async () => {
    if (!selectedPost) return;
    try {
      const payload = {
        officialReply: officialReply.trim() || null,
        ...(selectedPost.category === 'bug_report' ? editBug : {}),
        ...(selectedPost.category === 'feature_request' ? editFeature : {}),
      };
      await axiosInstance.put(`/admin/community/posts/${selectedPost.id}`, payload);
      notify('Post updated and student notified!');
      setSelectedPost(null);
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || 'Update failed');
    }
  };

  const handleTogglePin = async (p) => {
    try {
      await axiosInstance.put(`/admin/community/posts/${p.id}`, { pinned: !p.pinned });
      notify(p.pinned ? 'Post unpinned' : 'Post pinned');
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update pin');
    }
  };

  const handleRemovePost = async (id) => {
    if (!window.confirm('Remove this post from Community Hub?')) return;
    try {
      await axiosInstance.delete(`/admin/community/posts/${id}`, { data: { reason: 'Removed by Admin' } });
      notify('Post removed');
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to remove post');
    }
  };

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/admin/community/announcements', annForm);
      setAnnForm({ title: '', message: '', category: 'Website Update', pinned: true });
      notify('Announcement published & all students notified!');
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to publish announcement');
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    try {
      await axiosInstance.delete(`/admin/community/announcements/${id}`);
      notify('Announcement deleted');
      loadAll();
    } catch {}
  };

  const handleResolveReport = async (id, status) => {
    try {
      await axiosInstance.put(`/admin/community/reports/${id}`, { status });
      notify(`Report marked ${status}`);
      loadAll();
    } catch {}
  };

  const handleSetRestriction = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/admin/community/restrictions', restrictForm);
      setRestrictForm({ userId: '', type: 'temporary', hours: 24, reason: '' });
      notify('User restriction updated');
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update restriction');
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-xl">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Users className="text-indigo-600" /> Community Hub Management
          </h1>
          <p className="text-sm text-slate-500">
            Moderate discussions, track bug reports, prioritize feature requests, and publish announcements.
          </p>
        </div>
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'overview', label: 'Analytics Overview', icon: BarChart3 },
          { id: 'posts', label: 'Posts & Features', icon: MessageSquare },
          { id: 'bugs', label: 'Bug Tracker', icon: Bug },
          { id: 'announcements', label: 'Announcements', icon: Megaphone },
          { id: 'moderation', label: `Reports & Moderation (${overview?.openReports || 0})`, icon: Flag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                tab === t.id ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Members', val: overview.totalMembers, color: 'text-indigo-600' },
              { label: 'Active Contributors', val: overview.activeMembers, color: 'text-sky-600' },
              { label: 'Total Posts', val: overview.totalPosts, color: 'text-emerald-600' },
              { label: 'Total Comments', val: overview.totalComments, color: 'text-violet-600' },
              { label: 'Feature Requests', val: overview.totalFeatureRequests, color: 'text-amber-600' },
              { label: 'Bug Reports', val: overview.totalBugReports, color: 'text-rose-600' },
              { label: 'Resolved Bugs', val: overview.resolvedBugs, color: 'text-emerald-700' },
              { label: 'Pending Bugs', val: overview.pendingBugs, color: 'text-orange-600' },
            ].map((s) => (
              <div key={s.label} className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-slate-500 uppercase">{s.label}</p>
                <p className={`text-2xl font-black mt-1 ${s.color}`}>{s.val}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <h3 className="font-black text-slate-800 mb-3 flex items-center gap-2">
                <Lightbulb size={16} className="text-amber-500" /> Most Requested Features
              </h3>
              <div className="space-y-2">
                {(overview.mostRequestedFeatures || []).map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-sm">
                    <span className="font-semibold text-slate-800 truncate pr-3">{f.title}</span>
                    <span className="px-2.5 py-0.5 bg-amber-100 text-amber-800 rounded-full text-xs font-black">
                      ▲ {f.voteCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <h3 className="font-black text-slate-800 mb-3 flex items-center gap-2">
                <MessageSquare size={16} className="text-indigo-500" /> Most Active Discussions
              </h3>
              <div className="space-y-2">
                {(overview.mostActiveDiscussions || []).map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-sm">
                    <span className="font-semibold text-slate-800 truncate pr-3">{d.title}</span>
                    <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 rounded-full text-xs font-black">
                      {d.commentCount} replies
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Posts & Bug Tracker Tabs */}
      {(tab === 'posts' || tab === 'bugs') && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={16} className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search posts, BUG-2026-..., author..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm"
              />
            </div>
            {tab === 'posts' && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold"
              >
                <option value="all">All Categories</option>
                <option value="general">General Discussion</option>
                <option value="suggestion">Suggestions</option>
                <option value="feature_request">Feature Requests</option>
                <option value="bug_report">Bug Reports</option>
                <option value="help_support">Help & Support</option>
                <option value="academic">Academic Discussion</option>
              </select>
            )}
          </div>

          <div className="space-y-3">
            {posts
              .filter((p) => (tab === 'bugs' ? p.category === 'bug_report' : true))
              .map((p) => (
                <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 flex-1 min-w-[250px]">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.pinned && (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">Pinned</span>
                      )}
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-xs font-bold uppercase">
                        {p.category.replace('_', ' ')}
                      </span>
                      {p.bugMeta && (
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded-md text-xs font-mono font-bold">
                          {p.bugMeta.reportId} · {p.bugMeta.bugStatus}
                        </span>
                      )}
                      {p.category === 'feature_request' && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-xs font-bold">
                          ▲ {p.voteCount} votes · {p.featureMeta?.devStatus || 'Submitted'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-slate-900">{p.title}</h3>
                    <p className="text-xs text-slate-500">
                      By {p.authorName} · {new Date(p.createdAt).toLocaleString()} · {p.commentCount} comments
                    </p>
                    <p className="text-sm text-slate-700 line-clamp-2">{p.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openManagePost(p)}
                      className="px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold hover:bg-indigo-100"
                    >
                      Manage / Reply
                    </button>
                    <button
                      onClick={() => handleTogglePin(p)}
                      className="p-2 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200"
                      title="Pin / Unpin"
                    >
                      <Pin size={14} />
                    </button>
                    <button
                      onClick={() => handleRemovePost(p.id)}
                      className="p-2 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100"
                      title="Remove Post"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Announcements Tab */}
      {tab === 'announcements' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={handlePublishAnnouncement} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="font-black text-slate-900">Publish Community Announcement</h3>
            <input
              type="text"
              required
              placeholder="Announcement Title"
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <select
              value={annForm.category}
              onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
              className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
            >
              <option>Website Update</option>
              <option>New Feature</option>
              <option>Maintenance Notice</option>
              <option>Exam Platform Update</option>
              <option>New Subject Available</option>
            </select>
            <textarea
              rows={4}
              required
              placeholder="Write announcement details..."
              value={annForm.message}
              onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
              className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
            />
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={annForm.pinned}
                onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
              />
              Pin announcement at top of Community Hub
            </label>
            <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2">
              <Send size={15} /> Publish &amp; Notify Students
            </button>
          </form>

          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex justify-between items-start gap-3">
                <div>
                  <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">{a.category}</span>
                  <h4 className="font-bold text-slate-900 mt-1">{a.title}</h4>
                  <p className="text-sm text-slate-600 mt-1">{a.message}</p>
                </div>
                <button onClick={() => handleDeleteAnnouncement(a.id)} className="text-rose-600 p-1.5 hover:bg-rose-50 rounded-lg">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reports & Moderation Tab */}
      {tab === 'moderation' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="font-black text-slate-900">User Reports</h3>
              {reports.length === 0 ? (
                <p className="text-sm text-slate-500">No reports submitted.</p>
              ) : (
                reports.map((r) => (
                  <div key={r.id} className="p-3 bg-slate-50 rounded-xl space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-800 uppercase text-xs">{r.targetType} · {r.status}</span>
                      <span className="text-xs text-slate-500">By {r.reporterName}</span>
                    </div>
                    <p className="text-slate-700">{r.reason}</p>
                    {r.status === 'open' && (
                      <div className="flex gap-2">
                        <button onClick={() => handleResolveReport(r.id, 'resolved')} className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold">
                          Resolve
                        </button>
                        <button onClick={() => handleResolveReport(r.id, 'dismissed')} className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSetRestriction} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="font-black text-slate-900 flex items-center gap-2">
                <ShieldBan size={16} className="text-rose-600" /> Restrict / Restore User Posting
              </h3>
              <input
                type="text"
                required
                placeholder="Student User ID (UUID)"
                value={restrictForm.userId}
                onChange={(e) => setRestrictForm({ ...restrictForm, userId: e.target.value })}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
              />
              <select
                value={restrictForm.type}
                onChange={(e) => setRestrictForm({ ...restrictForm, type: e.target.value })}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
              >
                <option value="temporary">Temporary Restriction</option>
                <option value="permanent">Permanent Suspension</option>
                <option value="none">Restore Posting Permissions</option>
              </select>
              {restrictForm.type === 'temporary' && (
                <input
                  type="number"
                  min={1}
                  placeholder="Duration (hours)"
                  value={restrictForm.hours}
                  onChange={(e) => setRestrictForm({ ...restrictForm, hours: e.target.value })}
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
                />
              )}
              <input
                type="text"
                placeholder="Reason"
                value={restrictForm.reason}
                onChange={(e) => setRestrictForm({ ...restrictForm, reason: e.target.value })}
                className="w-full p-2.5 border border-slate-200 rounded-xl text-sm"
              />
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm">
                Apply Action
              </button>

              <div className="pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Active Restrictions</h4>
                {Object.values(restrictions).map((rec) => (
                  <div key={rec.userId} className="text-xs p-2 bg-rose-50 text-rose-800 rounded-lg mb-1">
                    {rec.userId} — {rec.type} ({rec.reason || 'No reason'})
                  </div>
                ))}
              </div>
            </form>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <h3 className="font-black text-slate-900 mb-3">Moderation Logs</h3>
            <div className="space-y-1.5 max-h-60 overflow-y-auto text-xs">
              {modLogs.map((l) => (
                <div key={l.id} className="p-2 bg-slate-50 rounded-lg flex justify-between">
                  <span><strong>{l.action}</strong> ({l.targetType}: {l.targetId}) — {l.details}</span>
                  <span className="text-slate-500">{l.adminEmail} · {new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Manage / Reply Modal */}
      {selectedPost && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedPost(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-black text-lg text-slate-900">Manage Post: {selectedPost.title}</h3>

            {selectedPost.category === 'bug_report' && (
              <div className="space-y-3 p-3 bg-rose-50/50 rounded-xl border border-rose-100">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-bold text-slate-700">
                    Bug Status
                    <select
                      value={editBug.bugStatus}
                      onChange={(e) => setEditBug({ ...editBug, bugStatus: e.target.value })}
                      className="w-full mt-1 p-2 border border-slate-200 rounded-lg bg-white"
                    >
                      {BUG_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-bold text-slate-700">
                    Priority
                    <select
                      value={editBug.priority}
                      onChange={(e) => setEditBug({ ...editBug, priority: e.target.value })}
                      className="w-full mt-1 p-2 border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-bold text-slate-700">
                  Public Resolution Message (visible to student)
                  <input
                    type="text"
                    value={editBug.resolutionMessage}
                    onChange={(e) => setEditBug({ ...editBug, resolutionMessage: e.target.value })}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-lg bg-white"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Internal Admin Notes (hidden from students)
                  <textarea
                    rows={2}
                    value={editBug.internalNotes}
                    onChange={(e) => setEditBug({ ...editBug, internalNotes: e.target.value })}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-lg bg-white"
                  />
                </label>
              </div>
            )}

            {selectedPost.category === 'feature_request' && (
              <div className="space-y-2 p-3 bg-amber-50/50 rounded-xl border border-amber-100">
                <label className="block text-xs font-bold text-slate-700">
                  Feature Development Status
                  <select
                    value={editFeature.devStatus}
                    onChange={(e) => setEditFeature({ ...editFeature, devStatus: e.target.value })}
                    className="w-full mt-1 p-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {FEATURE_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>
            )}

            <label className="block text-xs font-bold text-slate-700">
              Official Admin Reply (visible on post &amp; notifies student)
              <textarea
                rows={3}
                value={officialReply}
                onChange={(e) => setOfficialReply(e.target.value)}
                className="w-full mt-1 p-2 border border-slate-200 rounded-xl"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setSelectedPost(null)} className="px-4 py-2 bg-slate-100 rounded-xl text-sm font-bold">
                Cancel
              </button>
              <button onClick={handleSavePostChanges} className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold flex items-center gap-1.5">
                <CheckCircle2 size={15} /> Save &amp; Notify Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
