'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Users,
  Download,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Edit2,
  Eye,
  FileSpreadsheet,
  Database,
  Lock,
  Layers,
  ArrowRight,
  TrendingUp,
  Award,
  Trash2,
  PlusCircle,
  RefreshCw,
  X,
  UploadCloud,
  FileText,
  PlayCircle,
  Clock,
  Sparkles,
  Check,
  CheckSquare,
  ListOrdered,
  ChevronRight,
  ExternalLink,
  BookOpen
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchApi, fetchApiBlob } from '../../utils/api';
import { DSSSB_EXAM_CATEGORIES } from '../../utils/categories';
import SubmissionVerifyModal from '../../components/SubmissionVerifyModal';

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isAdmin, token, loading: authLoading, authTransition, completeAuthTransition } = useAuth();

  // Tabs: 'users' | 'submissions'
  const [activeTab, setActiveTab] = useState('users');

  // Core Data States
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [mocks, setMocks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState({ text: '', type: '' });

  // Users Filters & Search
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [selectedUser, setSelectedUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);

  // Submissions Management & Verification States
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [submissionPreview, setSubmissionPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [approvingSubId, setApprovingSubId] = useState(null);
  const [rejectingSubId, setRejectingSubId] = useState(null);
  const [subFilter, setSubFilter] = useState('ALL'); // 'ALL' | 'Pending Review' | 'Approved'
  const [subSearch, setSubSearch] = useState('');

  const [editFormData, setEditFormData] = useState({
    name: '',
    mobile: '',
    role: 'candidate',
    status: 'active',
    targetExam: ''
  });

  const isLoggingOut = authTransition?.mode === 'logout';

  useEffect(() => {
    if (!authLoading && !user && !isLoggingOut) {
      router.replace('/login');
    }
  }, [user, authLoading, isLoggingOut, router]);

  useEffect(() => {
    if (user && user.role === 'admin') {
      loadAdminData();
    } else if (user && user.role !== 'admin') {
      completeAuthTransition();
    }
  }, [user?.id, user?.role, completeAuthTransition]);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [overviewData, usersData, mocksData, subsData] = await Promise.all([
        fetchApi('/admin/overview').catch(() => null),
        fetchApi('/admin/users').catch(() => ({ users: [] })),
        fetchApi('/mocks').catch(() => ({ mocks: [] })),
        fetchApi('/submissions').catch(() => ({ submissions: [] }))
      ]);

      if (overviewData) setOverview(overviewData);
      if (usersData && usersData.users) setUsers(usersData.users);
      if (mocksData && mocksData.mocks) setMocks(mocksData.mocks);
      if (subsData && subsData.submissions) setSubmissions(subsData.submissions);
    } catch (err) {
      console.error('Failed to load admin portal:', err);
      setMsg({ text: 'Failed to load admin data: ' + err.message, type: 'error' });
    } finally {
      setLoading(false);
      completeAuthTransition();
    }
  };

  // ==========================================
  // Submission Verification & Ingestion Handlers
  // ==========================================
  const handleOpenSubmissionPdf = async (sub) => {
    try {
      const blob = await fetchApiBlob(`/submissions/${sub.id}/file`);
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (err) {
      setMsg({
        text: err.message || 'Failed to open uploaded PDF file.',
        type: 'error'
      });
    }
  };

  const handleViewSubmission = async (sub, shiftIndex = 0) => {
    setSelectedSubmission(sub);
    setSubmissionPreview(null);
    setLoadingPreview(true);
    try {
      const query = shiftIndex > 0 ? `?shiftIndex=${encodeURIComponent(shiftIndex)}` : '';
      const data = await fetchApi(`/submissions/${sub.id}/preview${query}`);
      setSubmissionPreview({
        ...data.preview,
        redundancy: data.redundancy || data.preview?.redundancy
      });
    } catch (err) {
      setSubmissionPreview({ error: err.message || 'Failed to analyze submission file' });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleApproveSubmission = async (subId, approvalOptions = null) => {
    setApprovingSubId(subId);
    try {
      const fetchOpts = { method: 'POST' };
      if (approvalOptions && typeof approvalOptions === 'object') {
        fetchOpts.body = JSON.stringify(approvalOptions);
      }
      const res = await fetchApi(`/submissions/${subId}/approve`, fetchOpts);
      setMsg({
        text: res.message || 'Submission approved! Mocks created and published successfully.',
        type: 'success'
      });
      setSelectedSubmission(null);
      await loadAdminData();
    } catch (err) {
      setMsg({
        text: 'Approval failed: ' + (err.message || 'Unknown error occurred'),
        type: 'error'
      });
    } finally {
      setApprovingSubId(null);
    }
  };

  const handleRejectSubmission = async (subId, examTitle) => {
    if (!window.confirm(`Are you sure you want to reject and permanently delete "${examTitle}"?`)) {
      return;
    }
    setRejectingSubId(subId);
    try {
      await fetchApi(`/submissions/${subId}/reject`, {
        method: 'POST'
      });
      setMsg({
        text: `Submission for "${examTitle}" was rejected and permanently removed.`,
        type: 'info'
      });
      if (selectedSubmission?.id === subId) {
        setSelectedSubmission(null);
      }
      setSubmissions(prev => prev.filter(s => s.id !== subId));
      await loadAdminData();
    } catch (err) {
      setMsg({
        text: 'Rejection failed: ' + (err.message || 'Unknown error occurred'),
        type: 'error'
      });
    } finally {
      setRejectingSubId(null);
    }
  };

  // ==========================================
  // User CSV Export & Edit Handlers
  // ==========================================
  const handleDownloadCsv = async () => {
    setActionLoading(true);
    setMsg({ text: '', type: '' });
    try {
      const savedToken = localStorage.getItem('examvory_token');
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${apiBase}/admin/users/export/csv`, {
        headers: {
          Authorization: `Bearer ${savedToken}`
        }
      });

      if (!res.ok) {
        throw new Error('Failed to generate CSV export from backend.');
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `users_login_details_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setMsg({
        text: '✅ User Login Details CSV downloaded successfully! (Contains only identity & login credentials, excluding test responses)',
        type: 'success'
      });
    } catch (err) {
      setMsg({ text: 'Error downloading CSV: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEdit = (targetUser) => {
    setEditingUser(targetUser);
    setEditFormData({
      name: targetUser.name || '',
      mobile: targetUser.mobile || '',
      role: targetUser.role || 'candidate',
      status: targetUser.status || 'active',
      targetExam: targetUser.targetExam || 'Assistant Section Officer (ASO)'
    });
  };

  const handleSaveUserEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setActionLoading(true);

    try {
      const res = await fetchApi(`/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editFormData)
      });

      setMsg({ text: `Profile for "${res.user.name}" updated successfully!`, type: 'success' });
      setEditingUser(null);
      loadAdminData();
    } catch (err) {
      setMsg({ text: 'Failed to update user profile: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewProfile = async (targetUserId) => {
    setActionLoading(true);
    try {
      const data = await fetchApi(`/admin/users/${targetUserId}`);
      setSelectedUser(data);
    } catch (err) {
      setMsg({ text: 'Could not load full profile details: ' + err.message, type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Check role authorization
  if (!authLoading && user && user.role !== 'admin') {
    return (
      <div className="container" style={{ padding: '80px 16px', minHeight: '75vh', display: 'flex', justifyContent: 'center' }}>
        <div className="clay-card" style={{ maxWidth: 500, padding: 40, textAlign: 'center', borderRadius: 20 }}>
          <Lock size={48} color="#ef4444" style={{ marginBottom: 16 }} />
          <h2 style={{ fontSize: '1.6rem', color: '#fff', marginBottom: 10 }}>Access Denied</h2>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: 24 }}>
            You do not have administrative privileges to access this area.
          </p>
          <Link href="/dashboard" className="btn btn-primary">
            Return to Candidate Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const metrics = overview?.metrics || {};

  // Filter users
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.mobile && u.mobile.includes(q)) ||
        (u.targetExam && u.targetExam.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div style={{ minHeight: '85vh', paddingBottom: 60 }}>
      {/* Admin Header Hero */}
      <section
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          background: '#ffffff',
          padding: '34px 0 26px 0'
        }}
      >
        <div className="container">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 20
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'rgba(147, 51, 234, 0.1)',
                    border: '1px solid rgba(147, 51, 234, 0.3)',
                    color: '#7e22ce',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em'
                  }}
                >
                  <ShieldCheck size={13} color="#9333ea" />
                  Examvory Admin Portal
                </span>

                <span
                  style={{
                    fontSize: '0.72rem',
                    color: '#059669',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontWeight: 600
                  }}
                >
                  <Database size={12} /> MongoDB Active
                </span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(1.6rem, 3.8vw, 2.2rem)',
                  fontWeight: 800,
                  fontFamily: 'Outfit',
                  color: 'var(--text-main)',
                  margin: '0 0 6px 0'
                }}
              >
                Administrator Control Center
              </h1>

              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
                Upload CBT answer key PDFs, auto-generate authentic full & sectional tests, track candidate records, and export login audit CSVs.
              </p>
            </div>

            {/* Top Action Bar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <Link
                href="/admin/mocks"
                className="btn btn-primary"
                style={{
                  background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                  boxShadow: '0 4px 14px rgba(79, 70, 229, 0.25)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <BookOpen size={17} />
                <span>Go to Mock Handle Page →</span>
              </Link>

              <button
                onClick={handleDownloadCsv}
                disabled={actionLoading}
                className="btn btn-soft"
                style={{
                  borderColor: 'rgba(5, 150, 105, 0.4)',
                  color: '#059669',
                  fontWeight: 700,
                  fontSize: '0.88rem'
                }}
              >
                <FileSpreadsheet size={16} />
                <span>{actionLoading ? 'Exporting...' : 'Export Users CSV'}</span>
              </button>

              <Link
                href="/dashboard"
                className="btn btn-soft"
                style={{ fontSize: '0.88rem', fontWeight: 600 }}
              >
                <span>Candidate View →</span>
              </Link>
            </div>
          </div>

          {/* Feedback message banner */}
          {msg.text && (
            <div
              style={{
                marginTop: 20,
                padding: '12px 18px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: msg.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(5, 150, 105, 0.1)',
                border: msg.type === 'error' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(5, 150, 105, 0.3)',
                color: msg.type === 'error' ? '#e11d48' : '#059669',
                fontSize: '0.88rem'
              }}
            >
              <span>{msg.text}</span>
              <button
                onClick={() => setMsg({ text: '', type: '' })}
                style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Top Metrics Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 14,
              marginTop: 24
            }}
          >
            <div className="clay-card" style={{ padding: '16px 18px', borderRadius: 14, background: '#f8fafc', border: '1px solid var(--border-subtle)', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Published Mock Tests</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0284c7', fontFamily: 'Outfit', marginTop: 4 }}>
                {mocks.length}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                {mocks.filter(m => m.mockType === 'FULL').length} Full • {mocks.filter(m => m.mockType === 'SECTIONAL').length} Sectional
                {metrics.pendingMocksCount > 0 ? ` • ${metrics.pendingMocksCount} Pending Verification` : ''}
              </div>
            </div>

            <div className="clay-card" style={{ padding: '16px 18px', borderRadius: 14, background: '#f8fafc', border: '1px solid var(--border-subtle)', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Registered Aspirants</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'Outfit', marginTop: 4 }}>
                {users.length}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600 }}>Primary Database Active</div>
            </div>

            <div className="clay-card" style={{ padding: '16px 18px', borderRadius: 14, background: '#f8fafc', border: '1px solid var(--border-subtle)', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Email Verified</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#4f46e5', fontFamily: 'Outfit', marginTop: 4 }}>
                {users.filter(u => u.isEmailVerified).length}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Authentication Complete</div>
            </div>

            <div className="clay-card" style={{ padding: '16px 18px', borderRadius: 14, background: '#f8fafc', border: '1px solid var(--border-subtle)', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Test Attempts</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit', marginTop: 4 }}>
                {metrics.totalAttemptsCompleted || 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Tracked in Database</div>
            </div>
          </div>

          {/* Navigation Tab Pills */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 26,
              borderBottom: '1px solid var(--border-subtle)',
              paddingBottom: 12
            }}
          >
            <button
              onClick={() => setActiveTab('users')}
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'users' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'users' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: activeTab === 'users' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none'
              }}
            >
              <Users size={16} />
              <span>Candidates &amp; Logins ({users.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('submissions')}
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: activeTab === 'submissions' ? '#4f46e5' : '#f1f5f9',
                color: activeTab === 'submissions' ? '#ffffff' : 'var(--text-muted)',
                boxShadow: activeTab === 'submissions' ? '0 4px 12px rgba(79, 70, 229, 0.25)' : 'none'
              }}
            >
              <UploadCloud size={16} />
              <span>Missing Paper Submissions ({submissions.length})</span>
            </button>

            <Link
              href="/admin/mocks"
              style={{
                padding: '9px 18px',
                borderRadius: 10,
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.88rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'rgba(79, 70, 229, 0.08)',
                color: 'var(--primary)',
                border: '1px solid rgba(79, 70, 229, 0.25)',
                marginLeft: 'auto'
              }}
            >
              <BookOpen size={16} />
              <span>Open Mock Handle Page ↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Main Container Content */}
      <section style={{ padding: '30px 0' }}>
        <div className="container">
          {/* ========================================================= */}
          {/* CANDIDATES & LOGIN TRACKER                                */}
          {/* ========================================================= */}
          {activeTab === 'users' && (
            <div>
              <div
                className="clay-card"
                style={{
                  padding: '18px 22px',
                  borderRadius: 18,
                  marginBottom: 24,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 16
                }}
              >
                {/* Search */}
                <div style={{ position: 'relative', flex: '1 1 280px' }}>
                  <input
                    type="text"
                    placeholder="Search candidates by name, email, or mobile..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 14px 11px 38px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-input)',
                      color: 'var(--text-main)',
                      fontSize: '0.88rem',
                      outline: 'none'
                    }}
                  />
                  <Search
                    size={16}
                    style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
                  />
                </div>

                {/* Filter Dropdowns */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>Role:</span>
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                        fontWeight: 600
                      }}
                    >
                      <option value="ALL">All Roles</option>
                      <option value="candidate">Candidates</option>
                      <option value="admin">Administrators</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>Status:</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-input)',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                        fontWeight: 600
                      }}
                    >
                      <option value="ALL">All Status</option>
                      <option value="active">Active</option>
                      <option value="pending_verification">Pending Verification</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>

                  <button
                    onClick={loadAdminData}
                    className="btn btn-soft btn-sm"
                    title="Refresh user list"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              {/* Users Table */}
              <div
                className="clay-card"
                style={{
                  padding: 0,
                  borderRadius: 18,
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface)',
                  boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)'
                }}
              >
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
                    <thead>
                      <tr
                        style={{
                          background: '#f8fafc',
                          borderBottom: '2px solid var(--border-subtle)',
                          color: '#1e293b',
                          fontSize: '0.74rem',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          fontWeight: 800
                        }}
                      >
                        <th style={{ padding: '14px 18px' }}>Aspirant Details</th>
                        <th style={{ padding: '14px 18px' }}>Target Examination</th>
                        <th style={{ padding: '14px 18px' }}>Role &amp; Status</th>
                        <th style={{ padding: '14px 18px' }}>Email Verification</th>
                        <th style={{ padding: '14px 18px' }}>Tests Attempted</th>
                        <th style={{ padding: '14px 18px', textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr
                          key={u.id}
                          style={{
                            borderBottom: '1px solid var(--border-subtle)',
                            transition: 'background 0.15s ease'
                          }}
                        >
                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div
                                style={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: '50%',
                                  background: u.role === 'admin' ? 'linear-gradient(135deg, #7c3aed, #9333ea)' : 'linear-gradient(135deg, #4f46e5, #0284c7)',
                                  color: '#fff',
                                  display: 'grid',
                                  placeItems: 'center',
                                  fontWeight: 800,
                                  fontSize: '0.82rem',
                                  boxShadow: '0 2px 8px rgba(79, 70, 229, 0.25)'
                                }}
                              >
                                {(u.name || 'A')[0].toUpperCase()}
                              </div>
                              <div>
                                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.94rem' }}>{u.name}</div>
                                <div style={{ fontSize: '0.8rem', color: '#334155', fontWeight: 600, marginTop: 2 }}>
                                  {u.email} • {u.mobile || 'No Mobile'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span style={{ fontSize: '0.88rem', color: '#0369a1', fontWeight: 800 }}>
                              {u.targetExam || 'General'}
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '4px 9px',
                                  borderRadius: 6,
                                  background: u.role === 'admin' ? '#f3e8ff' : '#e0e7ff',
                                  color: u.role === 'admin' ? '#581c87' : '#1e1b4b',
                                  border: u.role === 'admin' ? '1px solid #c084fc' : '1px solid #a5b4fc'
                                }}
                              >
                                {u.role.toUpperCase()}
                              </span>

                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '4px 9px',
                                  borderRadius: 6,
                                  background: u.status === 'active' ? '#dcfce7' : '#fee2e2',
                                  color: u.status === 'active' ? '#14532d' : '#7f1d1d',
                                  border: u.status === 'active' ? '1px solid #86efac' : '1px solid #fca5a5'
                                }}
                              >
                                {u.status}
                              </span>
                            </div>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span
                              style={{
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                color: u.isEmailVerified ? '#15803d' : '#b91c1c'
                              }}
                            >
                              {u.isEmailVerified ? <CheckCircle2 size={15} color="#16a34a" /> : <XCircle size={15} color="#dc2626" />}
                              <span>{u.isEmailVerified ? 'Verified' : 'Pending Link'}</span>
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px' }}>
                            <span style={{ fontWeight: 800, color: '#b45309', fontSize: '1rem' }}>
                              {u.totalTestsAttempted || 0}
                            </span>
                          </td>

                          <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                              <button
                                onClick={() => handleViewProfile(u.id)}
                                className="btn btn-soft btn-sm"
                                style={{
                                  fontSize: '0.8rem',
                                  padding: '6px 12px',
                                  gap: 5,
                                  fontWeight: 700,
                                  color: '#0f172a',
                                  borderColor: '#cbd5e1',
                                  background: '#ffffff'
                                }}
                                title="View Profile"
                              >
                                <Eye size={13} />
                                <span>Profile</span>
                              </button>

                              <button
                                onClick={() => handleOpenEdit(u)}
                                className="btn btn-soft btn-sm"
                                style={{
                                  fontSize: '0.8rem',
                                  padding: '6px 12px',
                                  gap: 5,
                                  fontWeight: 700,
                                  color: '#0f172a',
                                  borderColor: '#cbd5e1',
                                  background: '#ffffff'
                                }}
                                title="Edit Candidate"
                              >
                                <Edit2 size={13} />
                                <span>Edit</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: MISSING PAPER SUBMISSIONS & VERIFICATION          */}
          {/* ========================================================= */}
          {activeTab === 'submissions' && (
            <div
              className="clay-card"
              style={{
                padding: '28px',
                borderRadius: 20,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 2px 12px rgba(15, 23, 42, 0.05)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
                <div>
                  <h3 style={{ color: 'var(--text-main)', fontSize: '1.25rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <UploadCloud size={20} color="var(--primary)" />
                    <span>Candidate Missing Paper Submissions</span>
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: 4, marginBottom: 0 }}>
                    Aspirants submit links to official CBT answer keys &amp; PDFs. Verify the file preview, then click Approve to automatically extract all questions and publish 1 Full Mock + 5 Sectionals without any hardcoded data.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {['ALL', 'Pending Review', 'Approved'].map((statusKey) => {
                    const count = statusKey === 'ALL'
                      ? submissions.length
                      : submissions.filter(s => s.status === statusKey).length;
                    const isActive = subFilter === statusKey;
                    return (
                      <button
                        key={statusKey}
                        onClick={() => setSubFilter(statusKey)}
                        style={{
                          padding: '6px 14px',
                          borderRadius: 8,
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: isActive ? 'var(--primary)' : '#f8fafc',
                          color: isActive ? '#ffffff' : 'var(--text-muted)',
                          border: isActive ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                          boxShadow: isActive ? '0 2px 8px rgba(79, 70, 229, 0.25)' : 'none'
                        }}
                      >
                        {statusKey === 'ALL' ? 'All' : statusKey} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submissions Search Bar */}
              <div style={{ position: 'relative', marginBottom: 20 }}>
                <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                <input
                  type="text"
                  placeholder="Search submissions by exam title, URL, submitter, or category..."
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px 10px 40px',
                    borderRadius: 10,
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-main)',
                    fontSize: '0.86rem'
                  }}
                />
              </div>

              {submissions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: 14, border: '1px dashed var(--border-subtle)' }}>
                  <UploadCloud size={36} style={{ margin: '0 auto 12px', color: 'var(--primary)', opacity: 0.6 }} />
                  <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>No candidate submissions in database</div>
                  <div style={{ fontSize: '0.82rem', marginTop: 4 }}>Submissions from the &quot;Submit Paper&quot; page will appear here.</div>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 14 }}>
                  {submissions
                    .filter(s => {
                      if (subFilter !== 'ALL' && s.status !== subFilter) return false;
                      if (!subSearch.trim()) return true;
                      const q = subSearch.toLowerCase();
                      return (
                        s.examTitle?.toLowerCase().includes(q) ||
                        s.paperUrl?.toLowerCase().includes(q) ||
                        s.originalFileName?.toLowerCase().includes(q) ||
                        s.submittedBy?.toLowerCase().includes(q) ||
                        s.category?.toLowerCase().includes(q)
                      );
                    })
                    .map((sub) => {
                      const isApproved = sub.status === 'Approved';
                      const isApproving = approvingSubId === sub.id;
                      const isRejecting = rejectingSubId === sub.id;

                      return (
                        <div
                          key={sub.id}
                          style={{
                            padding: '20px',
                            borderRadius: 14,
                            background: isApproved ? 'rgba(5, 150, 105, 0.04)' : '#ffffff',
                            border: isApproved ? '1px solid rgba(5, 150, 105, 0.25)' : '1px solid var(--border-subtle)',
                            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 14
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                            <div style={{ flex: 1, minWidth: 260 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-main)' }}>
                                  {sub.examTitle}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 800,
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    background: isApproved ? 'rgba(5, 150, 105, 0.1)' : 'rgba(217, 119, 6, 0.1)',
                                    color: isApproved ? '#047857' : '#b45309',
                                    border: isApproved ? '1px solid rgba(5, 150, 105, 0.25)' : '1px solid rgba(217, 119, 6, 0.25)'
                                  }}
                                >
                                  {sub.status || 'Pending Review'}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    fontWeight: 700,
                                    background: 'rgba(2, 132, 199, 0.08)',
                                    color: '#0284c7',
                                    border: '1px solid rgba(2, 132, 199, 0.2)'
                                  }}
                                >
                                  {sub.category || 'General'}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    padding: '3px 8px',
                                    borderRadius: 6,
                                    fontWeight: 800,
                                    background: sub.submissionType === 'PDF' ? 'rgba(5, 150, 105, 0.1)' : 'rgba(79, 70, 229, 0.08)',
                                    color: sub.submissionType === 'PDF' ? '#047857' : '#4f46e5',
                                    border: sub.submissionType === 'PDF' ? '1px solid rgba(5, 150, 105, 0.25)' : '1px solid rgba(79, 70, 229, 0.2)'
                                  }}
                                >
                                  {sub.submissionType === 'PDF' ? 'PDF Upload' : 'URL Link'}
                                </span>
                              </div>

                              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 6, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                                <span><strong style={{ color: 'var(--text-main)' }}>Submitted by:</strong> {sub.submittedBy || 'Anonymous Aspirant'}</span>
                                {sub.createdAt && (
                                  <span><strong style={{ color: 'var(--text-main)' }}>Date:</strong> {new Date(sub.createdAt).toLocaleDateString('en-GB')}</span>
                                )}
                                {sub.submissionType === 'PDF' && sub.originalFileName && (
                                  <span>
                                    <strong style={{ color: 'var(--text-main)' }}>File:</strong> {sub.originalFileName}
                                    {sub.fileSizeBytes ? ` (${(sub.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)` : ''}
                                  </span>
                                )}
                              </div>

                              {sub.notes && (
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', marginTop: 8, fontStyle: 'italic', background: '#f8fafc', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-subtle)', borderLeft: '3px solid var(--primary)' }}>
                                  &ldquo;{sub.notes}&rdquo;
                                </div>
                              )}
                            </div>

                            {/* Paper URL direct link / PDF viewer & actions */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              {sub.submissionType === 'PDF' && sub.hasPdfFile ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenSubmissionPdf(sub)}
                                  className="btn btn-soft btn-sm"
                                  style={{ fontSize: '0.76rem', padding: '6px 12px', gap: 5, fontWeight: 600 }}
                                  title="Open uploaded answer key PDF in new tab"
                                >
                                  <FileText size={13} />
                                  <span>View PDF</span>
                                </button>
                              ) : sub.paperUrl ? (
                                <a
                                  href={sub.paperUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-soft btn-sm"
                                  style={{ fontSize: '0.76rem', padding: '6px 12px', gap: 5, fontWeight: 600 }}
                                  title="Open raw answer key link in new tab"
                                >
                                  <ExternalLink size={13} />
                                  <span>Open Raw Link</span>
                                </a>
                              ) : null}

                              <button
                                onClick={() => handleViewSubmission(sub)}
                                className="btn btn-soft btn-sm"
                                style={{
                                  fontSize: '0.76rem',
                                  padding: '6px 12px',
                                  gap: 5,
                                  background: 'rgba(79, 70, 229, 0.08)',
                                  color: 'var(--primary)',
                                  border: '1px solid rgba(79, 70, 229, 0.25)',
                                  fontWeight: 700
                                }}
                                title="View extracted questions, shift, date, and diagram verification"
                              >
                                <Eye size={13} />
                                <span>View / Verify Paper</span>
                              </button>

                              {!isApproved ? (
                                <>
                                  <button
                                    onClick={() => handleApproveSubmission(sub.id)}
                                    disabled={isApproving}
                                    className="btn btn-primary btn-sm"
                                    style={{
                                      fontSize: '0.76rem',
                                      padding: '6px 14px',
                                      gap: 6,
                                      fontWeight: 700,
                                      background: 'linear-gradient(135deg, #059669, #10b981)',
                                      boxShadow: '0 0 12px rgba(16, 185, 129, 0.3)'
                                    }}
                                  >
                                    <CheckCircle2 size={13} />
                                    <span>{isApproving ? 'Approving...' : 'Approve & Create Mocks'}</span>
                                  </button>

                                  <button
                                    onClick={() => handleRejectSubmission(sub.id, sub.examTitle)}
                                    disabled={isRejecting}
                                    className="btn btn-soft btn-sm"
                                    style={{
                                      fontSize: '0.76rem',
                                      padding: '6px 12px',
                                      gap: 5,
                                      color: '#f87171',
                                      background: 'rgba(239, 68, 68, 0.1)',
                                      border: '1px solid rgba(239, 68, 68, 0.25)'
                                    }}
                                    title="Reject and permanently delete this submission"
                                  >
                                    <Trash2 size={13} />
                                    <span>{isRejecting ? 'Removing...' : 'Reject'}</span>
                                  </button>
                                </>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ fontSize: '0.76rem', color: '#34d399', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <Check size={14} />
                                    <span>Live in Catalog</span>
                                  </span>
                                  <button
                                    onClick={() => handleRejectSubmission(sub.id, sub.examTitle)}
                                    className="btn btn-soft btn-sm"
                                    style={{ fontSize: '0.72rem', padding: '4px 8px', color: '#64748b' }}
                                    title="Remove this submission record"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ========================================================= */}
      {/* MODAL 2: VIEW FULL CANDIDATE PROFILE                       */}
      {/* ========================================================= */}
      {selectedUser && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            className="clay-card"
            style={{
              width: '100%',
              maxWidth: 620,
              padding: '32px 28px',
              borderRadius: 24,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.25)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #4f46e5, #0284c7)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    fontSize: '1.1rem'
                  }}
                >
                  {(selectedUser.user.name || 'U')[0].toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-main)', fontFamily: 'Outfit', fontWeight: 800 }}>
                    {selectedUser.user.name}
                  </h3>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>ID: {selectedUser.user.id}</div>
                </div>
              </div>

              <button
                onClick={() => setSelectedUser(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 22 }}>
              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Email Address</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)' }}>{selectedUser.user.email}</div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Mobile Number</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)' }}>{selectedUser.user.mobile || 'N/A'}</div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Role &amp; Status</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0284c7' }}>
                  {selectedUser.user.role.toUpperCase()} • {selectedUser.user.status.toUpperCase()}
                </div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Target Exam</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#d97706' }}>{selectedUser.user.targetExam}</div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Current Daily Streak</div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#d97706', fontFamily: 'Outfit' }}>
                  🔥 {selectedUser.activity?.currentStreak || 0} Days (Longest: {selectedUser.activity?.longestStreak || 0})
                </div>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid var(--border-subtle)', padding: '10px 14px', borderRadius: 10 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Registration Date</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {selectedUser.user.createdAt ? new Date(selectedUser.user.createdAt).toLocaleDateString('en-GB') : 'N/A'}
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedUser(null)}
              className="btn btn-soft"
              style={{ width: '100%', fontWeight: 700 }}
            >
              Close Profile View
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: EDIT CANDIDATE PROFILE                           */}
      {/* ========================================================= */}
      {editingUser && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            className="clay-card"
            style={{
              width: '100%',
              maxWidth: 500,
              padding: '30px 24px',
              borderRadius: 20,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.25)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: 0, color: 'var(--text-main)', fontSize: '1.2rem', fontFamily: 'Outfit', fontWeight: 800 }}>
                Edit Profile: {editingUser.name}
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveUserEdit} style={{ display: 'grid', gap: 14 }}>
              <div className="form-field">
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Full Name</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}
                />
              </div>

              <div className="form-field">
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Mobile Number</label>
                <input
                  type="tel"
                  value={editFormData.mobile}
                  onChange={(e) => setEditFormData({ ...editFormData, mobile: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-field">
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Role</label>
                  <select
                    value={editFormData.role}
                    onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                    style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}
                  >
                    <option value="candidate">Candidate</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div className="form-field">
                  <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>Status</label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}
                  >
                    <option value="active">Active</option>
                    <option value="pending_verification">Pending Verification</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 5 }}>
                  Target Examination Category
                </label>
                <select
                  value={editFormData.targetExam}
                  onChange={(e) => setEditFormData({ ...editFormData, targetExam: e.target.value })}
                  style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', color: 'var(--text-main)' }}
                >
                  {DSSSB_EXAM_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn btn-soft"
                  style={{ flex: 1, fontWeight: 700 }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={actionLoading}
                  className="btn btn-primary"
                  style={{ flex: 1, fontWeight: 700 }}
                >
                  {actionLoading ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: VERIFY CANDIDATE PAPER SUBMISSION                */}
      {/* ========================================================= */}
      {selectedSubmission && (
        <SubmissionVerifyModal
          submission={selectedSubmission}
          preview={submissionPreview}
          loadingPreview={loadingPreview}
          approving={approvingSubId === selectedSubmission.id}
          rejecting={rejectingSubId === selectedSubmission.id}
          onClose={() => {
            setSelectedSubmission(null);
            setSubmissionPreview(null);
          }}
          onApprove={handleApproveSubmission}
          onReject={handleRejectSubmission}
          onOpenPdf={handleOpenSubmissionPdf}
          onPreviewUpdate={setSubmissionPreview}
          onSwitchShift={(shiftIndex) => handleViewSubmission(selectedSubmission, shiftIndex)}
        />
      )}
    </div>
  );
}
