import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RiskBadge from '../components/RiskBadge';
import StatusBadge from '../components/StatusBadge';

export default function ApprovalQueue() {
  const { user } = useAuth();
  const [tab, setTab] = useState('pending');
  const [pendingChanges, setPendingChanges] = useState([]);
  const [cabReviews, setCabReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveComment, setApproveComment] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const [cabNotes, setCabNotes] = useState('');
  const [cabReviewingId, setCabReviewingId] = useState(null);

  const isCabOrAdmin = ['cab_member', 'admin'].includes(user?.role);

  const fetchData = async () => {
    try {
      const [pending, ...rest] = await Promise.all([
        api.getPendingApprovals(),
        ...(isCabOrAdmin ? [api.getPendingCabReviews()] : []),
      ]);
      setPendingChanges(pending);
      if (rest[0]) setCabReviews(rest[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleApprove = async (id) => {
    setActionLoading(id);
    try {
      await api.approveChange(id, { comments: approveComment || undefined });
      setApprovingId(null);
      setApproveComment('');
      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (id) => {
    if (!rejectReason.trim()) return;
    setActionLoading(id);
    try {
      await api.rejectChange(id, { reason: rejectReason });
      setRejectingId(null);
      setRejectReason('');
      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleCabReview = async (id) => {
    setActionLoading(id);
    try {
      await api.cabReviewChange(id, { notes: cabNotes || undefined });
      setCabReviewingId(null);
      setCabNotes('');
      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <p>Loading approval queue...</p>;

  return (
    <div>
      <h1 style={styles.heading}>Approval Queue</h1>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* Tabs */}
      {isCabOrAdmin && (
        <div style={styles.tabs}>
          <button
            style={{ ...styles.tab, ...(tab === 'pending' ? styles.tabActive : {}) }}
            onClick={() => setTab('pending')}
          >
            Pending Approvals ({pendingChanges.length})
          </button>
          <button
            style={{ ...styles.tab, ...(tab === 'cab' ? styles.tabActive : {}) }}
            onClick={() => setTab('cab')}
          >
            CAB Reviews ({cabReviews.length})
          </button>
        </div>
      )}

      {/* Pending Approvals Tab */}
      {tab === 'pending' && (
        <div style={styles.section}>
          {pendingChanges.length === 0 ? (
            <p style={styles.empty}>No changes awaiting your approval.</p>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Requester</th>
                  <th style={styles.th}>Team</th>
                  <th style={styles.th}>Risk</th>
                  <th style={styles.th}>Approval Path</th>
                  <th style={styles.th}>Submitted</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingChanges.map((c) => {
                  const latestEval = c.evaluations?.[0];
                  return (
                    <tr key={c.id} style={styles.tr}>
                      <td style={styles.td}>
                        <Link to={`/changes/${c.id}`} style={styles.link}>{c.title}</Link>
                      </td>
                      <td style={styles.td}>{c.requester?.name}</td>
                      <td style={styles.td}>{c.team}</td>
                      <td style={styles.td}><RiskBadge level={latestEval?.riskRating} /></td>
                      <td style={styles.td}>
                        <span style={styles.pathBadge(latestEval?.approvalPathRecommendation)}>
                          {formatPath(latestEval?.approvalPathRecommendation)}
                        </span>
                      </td>
                      <td style={styles.td}>{new Date(c.updatedAt).toLocaleDateString()}</td>
                      <td style={styles.td}>
                        {rejectingId === c.id ? (
                          <div style={styles.inlineForm}>
                            <textarea
                              style={styles.inlineTextarea}
                              placeholder="Rejection reason (required)"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                            />
                            <div style={styles.inlineActions}>
                              <button
                                style={styles.rejectConfirmBtn}
                                onClick={() => handleReject(c.id)}
                                disabled={actionLoading === c.id || !rejectReason.trim()}
                              >
                                Confirm Reject
                              </button>
                              <button style={styles.cancelBtn} onClick={() => { setRejectingId(null); setRejectReason(''); }}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : approvingId === c.id ? (
                          <div style={styles.inlineForm}>
                            <textarea
                              style={styles.inlineTextarea}
                              placeholder="Comments (optional)"
                              value={approveComment}
                              onChange={(e) => setApproveComment(e.target.value)}
                            />
                            <div style={styles.inlineActions}>
                              <button
                                style={styles.approveBtn}
                                onClick={() => handleApprove(c.id)}
                                disabled={actionLoading === c.id}
                              >
                                {actionLoading === c.id ? 'Approving...' : 'Confirm Approve'}
                              </button>
                              <button style={styles.cancelBtn} onClick={() => { setApprovingId(null); setApproveComment(''); }}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={styles.actionBtns}>
                            <button
                              style={styles.approveBtn}
                              onClick={() => setApprovingId(c.id)}
                              disabled={actionLoading === c.id}
                            >
                              Approve
                            </button>
                            <button
                              style={styles.rejectBtn}
                              onClick={() => setRejectingId(c.id)}
                              disabled={actionLoading === c.id}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* CAB Reviews Tab */}
      {tab === 'cab' && isCabOrAdmin && (
        <div style={styles.section}>
          {cabReviews.length === 0 ? (
            <p style={styles.empty}>No emergency changes pending CAB review.</p>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Requester</th>
                  <th style={styles.th}>Risk</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Auto-Approved</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cabReviews.map((c) => {
                  const latestEval = c.evaluations?.[0];
                  return (
                    <tr key={c.id} style={styles.tr}>
                      <td style={styles.td}>
                        <Link to={`/changes/${c.id}`} style={styles.link}>{c.title}</Link>
                      </td>
                      <td style={styles.td}>{c.requester?.name}</td>
                      <td style={styles.td}><RiskBadge level={latestEval?.riskRating} /></td>
                      <td style={styles.td}><StatusBadge status={c.status} /></td>
                      <td style={styles.td}>{c.approvalDate ? new Date(c.approvalDate).toLocaleDateString() : '—'}</td>
                      <td style={styles.td}>
                        {cabReviewingId === c.id ? (
                          <div style={styles.inlineForm}>
                            <textarea
                              style={styles.inlineTextarea}
                              placeholder="CAB review notes (optional)"
                              value={cabNotes}
                              onChange={(e) => setCabNotes(e.target.value)}
                            />
                            <div style={styles.inlineActions}>
                              <button
                                style={styles.approveBtn}
                                onClick={() => handleCabReview(c.id)}
                                disabled={actionLoading === c.id}
                              >
                                {actionLoading === c.id ? 'Completing...' : 'Complete Review'}
                              </button>
                              <button style={styles.cancelBtn} onClick={() => { setCabReviewingId(null); setCabNotes(''); }}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            style={styles.approveBtn}
                            onClick={() => setCabReviewingId(c.id)}
                            disabled={actionLoading === c.id}
                          >
                            Review
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

function formatPath(path) {
  const labels = {
    manager_only: 'Manager Only',
    manager_documented: 'Manager + Documented',
    cab_review: 'CAB Review',
  };
  return labels[path] || path || '—';
}

const styles = {
  heading: { margin: '0 0 24px', color: '#1a365d' },
  errorBox: {
    background: '#fed7d7',
    color: '#742a2a',
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 16,
    fontSize: 14,
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: 20,
  },
  tab: {
    padding: '10px 20px',
    background: '#edf2f7',
    color: '#4a5568',
    border: '1px solid #e2e8f0',
    borderRadius: '6px 6px 0 0',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  tabActive: {
    background: '#fff',
    color: '#1a365d',
    fontWeight: 600,
    borderBottom: '2px solid #1a365d',
  },
  section: {
    background: '#fff',
    borderRadius: 10,
    padding: 24,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left',
    padding: '10px 12px',
    borderBottom: '2px solid #e2e8f0',
    fontSize: 13,
    color: '#718096',
    fontWeight: 600,
  },
  tr: { borderBottom: '1px solid #f0f0f0' },
  td: { padding: '12px', fontSize: 14, verticalAlign: 'top' },
  link: { color: '#2b6cb0', textDecoration: 'none', fontWeight: 500 },
  empty: { color: '#718096', fontSize: 14 },
  actionBtns: { display: 'flex', gap: 6 },
  approveBtn: {
    padding: '6px 14px',
    background: '#38a169',
    color: '#fff',
    border: 'none',
    borderRadius: 5,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  rejectBtn: {
    padding: '6px 14px',
    background: '#fff',
    color: '#e53e3e',
    border: '1px solid #fc8181',
    borderRadius: 5,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
  rejectConfirmBtn: {
    padding: '6px 14px',
    background: '#e53e3e',
    color: '#fff',
    border: 'none',
    borderRadius: 5,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  cancelBtn: {
    padding: '6px 14px',
    background: '#edf2f7',
    color: '#4a5568',
    border: '1px solid #e2e8f0',
    borderRadius: 5,
    fontSize: 13,
    cursor: 'pointer',
  },
  inlineForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    minWidth: 200,
  },
  inlineTextarea: {
    width: '100%',
    padding: '6px 8px',
    border: '1px solid #e2e8f0',
    borderRadius: 4,
    fontSize: 13,
    minHeight: 50,
    boxSizing: 'border-box',
  },
  inlineActions: { display: 'flex', gap: 6 },
  pathBadge: (path) => ({
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 500,
    background: path === 'cab_review' ? '#fed7d7' : path === 'manager_documented' ? '#fefcbf' : '#c6f6d5',
    color: path === 'cab_review' ? '#742a2a' : path === 'manager_documented' ? '#744210' : '#22543d',
  }),
};
