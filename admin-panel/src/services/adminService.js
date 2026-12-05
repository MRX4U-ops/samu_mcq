import axiosInstance from './axiosInstance';

/**
 * adminService.js — Routes all privileged admin operations through the
 * authenticated Express backend (/api/admin/*) so the Supabase service_role
 * key is never exposed in frontend bundles.
 */
export const adminService = {
  // ── 1. Dashboard Metrics ──
  async getDashboardStats() {
    try {
      const { data } = await axiosInstance.get('/admin/dashboard');
      return data || {};
    } catch (e) {
      console.error('adminService.getDashboardStats error:', e);
      return {
        totalUsers: 0, activeUsers: 0, blockedUsers: 0,
        totalMCQs: 0, pendingPayments: 0, approvedPayments: 0,
        totalRevenue: 0, activeSubscriptions: 0, totalCourses: 0,
        totalSubjects: 0, totalTopics: 0, openTickets: 0, recentSubs: [],
      };
    }
  },

  // ── 2. User Management ──
  async getUsers({ search = '', status = 'all' } = {}) {
    const params = { limit: 500 };
    if (search) params.search = search;
    if (status && status !== 'all') params.status = status;
    const { data } = await axiosInstance.get('/admin/users', { params });
    const users = (data?.users || []).map((u) => ({
      ...u,
      hasActiveSub: u.hasActiveSub ?? Boolean(u.hasActiveSubscription),
      activeSubEndDate: u.activeSubEndDate ?? u.subscriptionEndDate ?? null,
      role: u.role || 'user',
      status: u.status || 'active',
    }));
    return { users, total: data?.total ?? users.length };
  },

  async updateUser(userId, updates) {
    const { data } = await axiosInstance.put(`/admin/users/${encodeURIComponent(userId)}`, updates);
    return data?.user || data;
  },

  async deleteUser(userId) {
    await axiosInstance.delete(`/admin/users/${encodeURIComponent(userId)}`);
    return true;
  },

  async createUser({ email, name, phone, grantDays = 90 }) {
    const { data } = await axiosInstance.post('/admin/users', {
      email: (email || '').trim().toLowerCase(),
      name,
      phone,
      grantDays: Number(grantDays) || 0,
    });
    return data?.user || data;
  },

  // ── 3. Subscriptions ──
  async getSubscriptions({ search = '', status = 'all' } = {}) {
    const params = {};
    if (search) params.search = search;
    if (status && status !== 'all') params.status = status;
    const { data } = await axiosInstance.get('/admin/subscriptions', { params });
    return { subscriptions: data?.subscriptions || [], total: data?.total ?? 0 };
  },

  async grantSubscription(userId, { days = 90, customDate = '', reason = 'Admin Manual Grant' }) {
    let validityDays = Number(days) || 90;
    if (customDate) {
      const target = new Date(customDate);
      const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000);
      if (Number.isFinite(diffDays) && diffDays > 0) validityDays = diffDays;
    }
    const { data } = await axiosInstance.post('/admin/subscriptions/manual', {
      userId,
      validityDays,
      reason,
    });
    return data;
  },

  // ── 4. Support Tickets ──
  async getSupportTickets({ search = '', status = 'all' } = {}) {
    const params = {};
    if (status && status !== 'all') params.status = status;
    const { data } = await axiosInstance.get('/admin/support', { params });
    let list = Array.isArray(data) ? data : [];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((t) =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.profiles?.email || '').toLowerCase().includes(q) ||
        (t.profiles?.name || '').toLowerCase().includes(q)
      );
    }
    return list;
  },

  async updateSupportTicket(ticketId, { status, adminNotes }) {
    const { data } = await axiosInstance.put(`/admin/support/${encodeURIComponent(ticketId)}`, {
      status,
      adminNotes,
    });
    return data?.ticket || data;
  },

  // ── 5. Payment Requests ──
  async getPaymentRequests({ search = '', status = 'all' } = {}) {
    const params = {};
    if (search) params.search = search;
    if (status && status !== 'all') params.status = status;
    const { data } = await axiosInstance.get('/admin/payments', { params });
    return data?.payments || (Array.isArray(data) ? data : []);
  },

  async updatePaymentRequest(requestId, { status }) {
    if (status === 'approved') {
      const { data } = await axiosInstance.post(`/admin/payments/${encodeURIComponent(requestId)}/approve`, {});
      return data;
    }
    const { data } = await axiosInstance.post(`/admin/payments/${encodeURIComponent(requestId)}/reject`, {
      reason: 'Rejected by Admin',
    });
    return data;
  },

  async recordManualPayment({ userId, amount = 49, transactionId = '', validityDays = 90 }) {
    const { data } = await axiosInstance.post('/admin/payments/manual', {
      userId,
      amount,
      transactionId,
      validityDays,
    });
    return data;
  },

  // ── 6. Academic Hierarchy (Courses, Subjects, Topics) ──
  async getFullAcademicHierarchy() {
    try {
      const { data } = await axiosInstance.get('/admin/academic/hierarchy');
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.error('adminService.getFullAcademicHierarchy error:', e);
      return [];
    }
  },

  async getCourses() {
    const { data } = await axiosInstance.get('/admin/academic/courses');
    return Array.isArray(data) ? data : [];
  },

  async getSubjects(courseId) {
    const params = courseId ? { courseId } : {};
    const { data } = await axiosInstance.get('/admin/academic/subjects', { params });
    return Array.isArray(data) ? data : [];
  },

  async getTopics(subjectId) {
    const params = subjectId ? { subjectId } : {};
    const { data } = await axiosInstance.get('/admin/academic/topics', { params });
    return Array.isArray(data) ? data : [];
  },

  // ── Subject Management & Recycle Bin ──
  async createSubject({ courseId, title }) {
    const { data } = await axiosInstance.post('/admin/academic/subjects', { courseId, title });
    return data;
  },

  async updateSubject(subjectId, { title, courseId }) {
    const { data } = await axiosInstance.put(`/admin/academic/subjects/${encodeURIComponent(subjectId)}`, {
      title,
      courseId,
    });
    return data;
  },

  async moveSubjectToBin(subjectId, currentTitle) {
    const binTitle = `[BIN] ${String(currentTitle || '').replace(/^\[BIN\]\s*/, '')}`;
    return this.updateSubject(subjectId, { title: binTitle });
  },

  async restoreSubjectFromBin(subjectId, currentTitle) {
    const restoredTitle = String(currentTitle || '').replace(/^\[BIN\]\s*/, '');
    return this.updateSubject(subjectId, { title: restoredTitle });
  },

  async deleteSubjectPermanently(subjectId) {
    await axiosInstance.delete(`/admin/academic/subjects/${encodeURIComponent(subjectId)}`);
    return true;
  },

  // ── Topic Management & Recycle Bin ──
  async createTopic({ subjectId, title }) {
    const { data } = await axiosInstance.post('/admin/academic/topics', { subjectId, title });
    return data;
  },

  async updateTopic(topicId, { title, subjectId }) {
    const { data } = await axiosInstance.put(`/admin/academic/topics/${encodeURIComponent(topicId)}`, {
      title,
      subjectId,
    });
    return data;
  },

  async moveTopicToBin(topicId, currentTitle) {
    const binTitle = `[BIN] ${String(currentTitle || '').replace(/^\[BIN\]\s*/, '')}`;
    return this.updateTopic(topicId, { title: binTitle });
  },

  async restoreTopicFromBin(topicId, currentTitle) {
    const restoredTitle = String(currentTitle || '').replace(/^\[BIN\]\s*/, '');
    return this.updateTopic(topicId, { title: restoredTitle });
  },

  async deleteTopicPermanently(topicId) {
    await axiosInstance.delete(`/admin/academic/topics/${encodeURIComponent(topicId)}`);
    return true;
  },

  async getRecycleBinItems() {
    try {
      const { data } = await axiosInstance.get('/admin/academic/bin');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  // ── 7. MCQs Live Management ──
  async getMcqs(topicId, taskType) {
    const params = { limit: 1000 };
    if (Array.isArray(topicId)) {
      if (topicId.length === 0) return [];
      params.topicIds = topicId.join(',');
    } else if (topicId && topicId !== 'all') {
      params.topicId = topicId;
    }
    if (taskType) params.taskType = taskType;
    const { data } = await axiosInstance.get('/admin/academic/mcqs', { params });
    return data?.mcqs || [];
  },

  async saveMcq(mcqData) {
    const payload = {
      topicId: mcqData.topic_id || mcqData.topicId,
      question: mcqData.question,
      options: mcqData.options,
      correctIndex: mcqData.correct_index ?? mcqData.correctIndex ?? 0,
      explanation: mcqData.explanation || '',
      taskType: mcqData.task_type || mcqData.taskType || 'test_question',
    };
    if (mcqData.id) {
      const { data } = await axiosInstance.put(`/admin/academic/mcqs/${encodeURIComponent(mcqData.id)}`, payload);
      return data?.mcq || data;
    }
    const { data } = await axiosInstance.post('/admin/academic/mcqs', payload);
    return data?.mcq || data;
  },

  async deleteMcq(mcqId) {
    await axiosInstance.delete(`/admin/academic/mcqs/${encodeURIComponent(mcqId)}`);
    return true;
  },

  async bulkInsertMcqs(topicId, questions, taskType = 'test_question') {
    const chunkSize = 200;
    let totalCount = 0;
    for (let i = 0; i < questions.length; i += chunkSize) {
      const slice = questions.slice(i, i + chunkSize).map((q) => ({
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex ?? 0,
        explanation: q.explanation || '',
      }));
      const { data } = await axiosInstance.post('/admin/academic/mcqs/bulk', {
        topicId,
        mcqs: slice,
        taskType,
      });
      totalCount += Number(data?.count || slice.length);
    }
    return { count: totalCount };
  },

  // ── 8. Sub-Admin Staff Management ──
  async getSubAdmins() {
    const { data } = await axiosInstance.get('/admin/sub-admins');
    return Array.isArray(data) ? data : [];
  },

  async addSubAdmin(email) {
    await axiosInstance.post('/admin/sub-admins', { email });
    return true;
  },

  async removeSubAdmin(userId) {
    await axiosInstance.delete(`/admin/sub-admins/${encodeURIComponent(userId)}`);
    return true;
  },

  // ── 9. Coupon & Promo Code Management ──
  async getCoupons() {
    const { data } = await axiosInstance.get('/admin/coupons');
    return (Array.isArray(data) ? data : []).map((c) => {
      const discountVal = parseFloat(c.discount_percentage) || 0;
      const isDays = discountVal < 0;
      const days = isDays ? Math.round(Math.abs(discountVal)) : null;
      const is100Percent = discountVal === 100;
      const discount = !isDays ? discountVal : null;
      const benefitLabel = isDays
        ? `${days} Days Free Access`
        : is100Percent
          ? '100% Free Access'
          : `${discount}% Discount`;
      return {
        ...c,
        type: isDays ? 'days' : 'discount',
        daysValue: days,
        discountValue: discount,
        benefitLabel,
        isLimitReached: (c.current_usage || 0) >= (c.usage_limit || 0),
        usagePercentage: Math.min(100, Math.round(((c.current_usage || 0) / Math.max(1, c.usage_limit || 1)) * 100)),
      };
    });
  },

  async createCoupon({ code, type, value, usageLimit = 100, isActive = true }) {
    const { data } = await axiosInstance.post('/admin/coupons', {
      code,
      type,
      value,
      usageLimit,
      isActive,
    });
    return data;
  },

  async toggleCouponStatus(id, currentStatus) {
    const { data } = await axiosInstance.put(`/admin/coupons/${encodeURIComponent(id)}`, {
      is_active: !currentStatus,
    });
    return data;
  },

  async updateCoupon(id, updates) {
    const { data } = await axiosInstance.put(`/admin/coupons/${encodeURIComponent(id)}`, updates);
    return data;
  },

  async deleteCoupon(id) {
    await axiosInstance.delete(`/admin/coupons/${encodeURIComponent(id)}`);
    return true;
  },
};

export default adminService;
