import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RiskBadge from '../components/RiskBadge';
import StatusBadge from '../components/StatusBadge';

export default function ChangeDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [change, setChange] = useState(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [followUpAnswers, setFollowUpAnswers] = useState([]);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [approveComment, setApproveComment] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showApproveForm, setShowApproveForm] = useState(false);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [cabNotes, setCabNotes] = useState('');
  const [showCabForm, setShowCabForm] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);

  const fetchChange = async () => {
    try {
      const data = await api.getChange(id);
      setChange(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchChange(); }, [id]);

  const latestEval = change?.evaluations?.[0];

  const handleEvaluate = async () => {
    setEvaluating(true);
    setError('');
    try {
      await api.evaluate(id);
      await fetchChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setEvaluating(false);
    }
  };

  const handleFollowUpSubmit = async () => {
    setEvaluating(true);
    setError('');
    try {
      await api.submitFollowUp(id, followUpAnswers);
      await fetchChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setEvaluating(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setSubmitting(true);
    try {
      await api.submitForApproval(id, { isEmergency });
      await fetchChange();
      setIsEmergency(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    setError('');
    try {
      await api.approveChange(id, { comments: approveComment || undefined });
      setShowApproveForm(false);
      setApproveComment('');
      await fetchChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return;
    setRejecting(true);
    setError('');
    try {
      await api.rejectChange(id, { reason: rejectReason });
      setShowRejectForm(false);
      setRejectReason('');
      await fetchChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setRejecting(false);
    }
  };

  const handleResubmit = async () => {
    try {
      await api.resubmitChange(id);
      await fetchChange();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCabReview = async () => {
    try {
      await api.cabReviewChange(id, { notes: cabNotes || undefined });
      setShowCabForm(false);
      setCabNotes('');
      await fetchChange();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this change request?')) return;
    try {
      await api.cancelChange(id);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to permanently delete this change request? This cannot be undone.')) return;
    try {
      await api.deleteChange(id);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <p>Loading...</p>;
  if (error && !change) return <p style={{ color: 'red' }}>{error}</p>;
  if (!change) return <p>Change not found.</p>;

  const isOwner = change.requesterId === user?.id;
  const riskRating = latestEval?.riskRating;
  const userRole = user?.role;

  // Determine if current user can approve/reject this change
  const canApprove = change.status === 'pending_approval' && !isOwner && (() => {
    if (riskRating === 'high') return ['cab_member', 'admin'].includes(userRole);
    if (userRole === 'approver') return change.team === user?.team;
    return ['cab_member', 'admin'].includes(userRole);
  })();

  const canCabReview = change.cabReviewRequired && !change.cabReviewedAt && ['cab_member', 'admin'].includes(userRole);

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>{change.title}</h1>
          <div style={styles.meta}>
            <StatusBadge status={change.status} />
            {latestEval && <RiskBadge level={latestEval.riskRating} />}
            {change.isEmergency && <span style={styles.emergencyBadge}>Emergency</span>}
            {change.cabReviewRequired && !change.cabReviewedAt && (
              <span style={styles.cabPendingBadge}>CAB Review Pending</span>
            )}
            {change.cabReviewedAt && (
              <span style={styles.cabCompleteBadge}>CAB Reviewed</span>
            )}
            <span style={styles.metaText}>by {change.requester?.name} &middot; {change.requester?.team}</span>
          </div>
        </div>
        <div style={styles.actions}>
          {change.status === 'draft' && isOwner && (
            <button onClick={handleEvaluate} disabled={evaluating} style={styles.primaryBtn}>
              {evaluating ? 'Evaluating...' : 'Run AI Evaluation'}
            </button>
          )}
          {change.status === 'evaluated' && isOwner && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 13, color: '#4a5568', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <input
                    type="checkbox"
                    checked={isEmergency}
                    onChange={(e) => setIsEmergency(e.target.checked)}
                  />
                  Emergency
                </label>
                <button onClick={handleSubmitForApproval} disabled={submitting} style={styles.primaryBtn}>
                  {submitting ? 'Submitting...' : isEmergency ? 'Submit as Emergency' : 'Submit for Approval'}
                </button>
              </div>
              <button onClick={handleEvaluate} disabled={evaluating} style={styles.secondaryBtn}>
                Re-evaluate
              </button>
            </>
          )}
          {canApprove && !showApproveForm && !showRejectForm && (
            <>
              <button onClick={() => setShowApproveForm(true)} style={styles.approveBtn}>Approve</button>
              <button onClick={() => setShowRejectForm(true)} style={styles.rejectBtn}>Reject</button>
            </>
          )}
          {change.status === 'rejected' && isOwner && (
            <button onClick={handleResubmit} style={styles.primaryBtn}>Revise & Resubmit</button>
          )}
          {['draft', 'evaluated'].includes(change.status) && isOwner && (
            <button onClick={handleCancel} style={styles.dangerBtn}>Cancel</button>
          )}
          {(isOwner || user?.role === 'admin') && (
            <button onClick={handleDelete} style={styles.dangerBtn}>Delete</button>
          )}
        </div>
      </div>

      {/* Approve Form */}
      {showApproveForm && (
        <div style={styles.approvalForm}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, color: '#22543d' }}>Approve Change</h3>
          <textarea
            style={styles.textarea}
            placeholder="Comments (optional)"
            value={approveComment}
            onChange={(e) => setApproveComment(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button onClick={handleApprove} disabled={approving} style={styles.approveBtn}>
              {approving ? 'Approving...' : 'Confirm Approval'}
            </button>
            <button onClick={() => { setShowApproveForm(false); setApproveComment(''); }} style={styles.secondaryBtn}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Reject Form */}
      {showRejectForm && (
        <div style={styles.rejectForm}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, color: '#742a2a' }}>Reject Change</h3>
          <textarea
            style={styles.textarea}
            placeholder="Reason for rejection (required)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button onClick={handleReject} disabled={rejecting || !rejectReason.trim()} style={styles.rejectConfirmBtn}>
              {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
            <button onClick={() => { setShowRejectForm(false); setRejectReason(''); }} style={styles.secondaryBtn}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* CAB Review Form */}
      {canCabReview && !showCabForm && (
        <div style={styles.cabReviewBanner}>
          <span>This emergency change requires CAB review.</span>
          <button onClick={() => setShowCabForm(true)} style={styles.approveBtn}>Complete CAB Review</button>
        </div>
      )}
      {showCabForm && (
        <div style={styles.approvalForm}>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, color: '#1a365d' }}>CAB Review</h3>
          <textarea
            style={styles.textarea}
            placeholder="CAB review notes (optional)"
            value={cabNotes}
            onChange={(e) => setCabNotes(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button onClick={handleCabReview} style={styles.approveBtn}>Complete Review</button>
            <button onClick={() => { setShowCabForm(false); setCabNotes(''); }} style={styles.secondaryBtn}>Cancel</button>
          </div>
        </div>
      )}

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.grid}>
        {/* Change Details */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Change Details</h2>
          <div style={styles.detailGrid}>
            <Detail label="Change Type" value={change.changeType} />
            <Detail label="Scheduled Start" value={new Date(change.scheduledStart).toLocaleString()} />
            <Detail label="Scheduled End" value={new Date(change.scheduledEnd).toLocaleString()} />
            <Detail label="Impacted Users" value={change.estimatedImpactedUsers} />
            <Detail label="Rollback Plan" value={change.hasRollbackPlan ? 'Yes' : 'No'} />
          </div>
          <div style={{ marginTop: 16 }}>
            <Detail label="Business Justification" value={change.justification} />
          </div>
          {change.hasRollbackPlan && change.rollbackDescription && (
            <div style={{ marginTop: 12 }}>
              <Detail label="Rollback Description" value={change.rollbackDescription} />
            </div>
          )}
          {change.tags?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <span style={styles.detailLabel}>Tags</span>
              <div style={styles.systemTags}>
                {change.tags.map((tag) => (
                  <span key={tag} style={styles.tagBadge}>{tag}</span>
                ))}
              </div>
            </div>
          )}
          {change.systems?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <span style={styles.detailLabel}>Systems Affected</span>
              <div style={styles.systemTags}>
                {change.systems.map((s) => (
                  <span key={s.id} style={{
                    ...styles.systemTag,
                    borderColor: s.criticality === 'critical' ? '#fc8181' : s.criticality === 'high' ? '#f6e05e' : '#a0aec0',
                  }}>
                    {s.name} ({s.criticality})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AI Evaluation */}
        {latestEval && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>AI Risk Evaluation</h2>
            <div style={{ marginBottom: 16 }}>
              <RiskBadge level={latestEval.riskRating} />
              <span style={{ marginLeft: 12, fontSize: 14, color: '#718096' }}>
                {latestEval.approvalPathRecommendation === 'manager_only' && 'Manager approval only'}
                {latestEval.approvalPathRecommendation === 'manager_documented' && 'Manager approval + documented review'}
                {latestEval.approvalPathRecommendation === 'cab_review' && 'Full CAB review required'}
              </span>
            </div>
            <div style={styles.evalSection}>
              <h3 style={styles.evalHeading}>Risk Summary</h3>
              <p style={styles.evalText}>{latestEval.riskSummary}</p>
            </div>
            {latestEval.mitigationSteps?.length > 0 && (
              <div style={styles.evalSection}>
                <h3 style={styles.evalHeading}>Mitigation Steps</h3>
                <ul style={styles.evalList}>
                  {latestEval.mitigationSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            )}
            {latestEval.windowRecommendation && (
              <div style={styles.evalSection}>
                <h3 style={styles.evalHeading}>Window Recommendation</h3>
                <p style={styles.evalText}>{latestEval.windowRecommendation}</p>
              </div>
            )}

            {/* Follow-up Questions */}
            {!latestEval.evaluationComplete && latestEval.followUpQuestions?.length > 0 && (
              <div style={styles.followUp}>
                <h3 style={styles.evalHeading}>Follow-Up Questions</h3>
                <p style={styles.evalText}>Please answer these questions to complete the risk evaluation:</p>
                {latestEval.followUpQuestions.map((q, i) => (
                  <div key={i} style={styles.followUpQ}>
                    <label style={styles.label}>{q}</label>
                    <textarea
                      style={styles.textarea}
                      value={followUpAnswers[i] || ''}
                      onChange={(e) => {
                        const updated = [...followUpAnswers];
                        updated[i] = e.target.value;
                        setFollowUpAnswers(updated);
                      }}
                      placeholder="Your answer..."
                    />
                  </div>
                ))}
                <button
                  onClick={handleFollowUpSubmit}
                  disabled={evaluating || followUpAnswers.filter(Boolean).length < latestEval.followUpQuestions.length}
                  style={styles.primaryBtn}
                >
                  {evaluating ? 'Processing...' : 'Submit Answers'}
                </button>
              </div>
            )}

            {/* Show follow-up Q&A from all evaluations */}
            {change.evaluations?.some(ev => ev.followUpAnswers?.length > 0) && (
              <div style={styles.evalSection}>
                <h3 style={styles.evalHeading}>Follow-Up Q&A</h3>
                {[...change.evaluations].reverse().map((ev) =>
                  ev.followUpAnswers?.map((qa, i) => (
                    <div key={`${ev.id}-${i}`} style={{ marginBottom: 12 }}>
                      <p style={styles.qaQuestion}>{qa.question}</p>
                      <p style={styles.qaAnswer}>{qa.answer}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
        {/* Approval Info */}
        {(change.status === 'approved' || change.status === 'rejected' || change.approvedById) && (
          <div style={{ ...styles.card, gridColumn: '1 / -1' }}>
            <h2 style={styles.cardTitle}>Approval Decision</h2>
            <div style={styles.detailGrid}>
              <Detail label="Decision" value={change.status === 'rejected' ? 'Rejected' : 'Approved'} />
              <Detail label="Decided By" value={change.approvedBy?.name || (change.isEmergency ? 'Auto-approved (Emergency)' : '—')} />
              <Detail label="Date" value={change.approvalDate ? new Date(change.approvalDate).toLocaleString() : '—'} />
              {change.approvalComments && <Detail label="Comments" value={change.approvalComments} />}
              {change.rejectionReason && <Detail label="Rejection Reason" value={change.rejectionReason} />}
            </div>
            {change.cabReviewRequired && (
              <div style={{ marginTop: 16, padding: 12, background: '#fffff0', borderRadius: 6, border: '1px solid #f6e05e' }}>
                <span style={styles.detailLabel}>CAB Review</span>
                {change.cabReviewedAt ? (
                  <div style={{ marginTop: 4 }}>
                    <span style={{ fontSize: 14, color: '#22543d' }}>
                      Reviewed by {change.cabReviewedBy?.name} on {new Date(change.cabReviewedAt).toLocaleString()}
                    </span>
                    {change.cabReviewNotes && <p style={{ margin: '4px 0 0', fontSize: 14, color: '#4a5568' }}>{change.cabReviewNotes}</p>}
                  </div>
                ) : (
                  <span style={{ fontSize: 14, color: '#744210' }}>Pending CAB review</span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <span style={styles.detailLabel}>{label}</span>
      <span style={styles.detailValue}>{value}</span>
    </div>
  );
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
    flexWrap: 'wrap',
    gap: 16,
  },
  heading: { margin: '0 0 8px', color: '#1a365d' },
  meta: { display: 'flex', alignItems: 'center', gap: 12 },
  metaText: { fontSize: 14, color: '#718096' },
  actions: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  primaryBtn: {
    padding: '10px 20px',
    background: '#1a365d',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  secondaryBtn: {
    padding: '10px 20px',
    background: '#edf2f7',
    color: '#4a5568',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  dangerBtn: {
    padding: '10px 20px',
    background: '#fff',
    color: '#e53e3e',
    border: '1px solid #fc8181',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  errorBox: {
    background: '#fed7d7',
    color: '#742a2a',
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 16,
    fontSize: 14,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 24,
    alignItems: 'start',
  },
  card: {
    background: '#fff',
    padding: 24,
    borderRadius: 10,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  cardTitle: { margin: '0 0 16px', fontSize: 18, color: '#1a365d' },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
  },
  detailLabel: {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: '#718096',
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  detailValue: {
    display: 'block',
    fontSize: 14,
    color: '#2d3748',
  },
  systemTags: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  systemTag: {
    padding: '4px 10px',
    borderRadius: 6,
    fontSize: 12,
    background: '#f7fafc',
    border: '1px solid #a0aec0',
  },
  evalSection: { marginBottom: 16 },
  evalHeading: { margin: '0 0 8px', fontSize: 14, fontWeight: 600, color: '#4a5568' },
  evalText: { margin: 0, fontSize: 14, color: '#4a5568', lineHeight: 1.6 },
  evalList: { margin: '4px 0', paddingLeft: 20, fontSize: 14, color: '#4a5568', lineHeight: 1.8 },
  followUp: {
    marginTop: 20,
    padding: 16,
    background: '#fffff0',
    borderRadius: 8,
    border: '1px solid #f6e05e',
  },
  followUpQ: { marginBottom: 16 },
  label: { display: 'block', fontSize: 14, fontWeight: 500, color: '#4a5568', marginBottom: 6 },
  textarea: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 14,
    minHeight: 60,
    boxSizing: 'border-box',
  },
  tagBadge: {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    background: '#ebf4ff',
    color: '#2b6cb0',
    border: '1px solid #bee3f8',
  },
  qaQuestion: { margin: '0 0 4px', fontWeight: 600, fontSize: 13, color: '#4a5568' },
  qaAnswer: { margin: 0, fontSize: 14, color: '#2d3748', paddingLeft: 12, borderLeft: '2px solid #e2e8f0' },
  approveBtn: {
    padding: '10px 20px',
    background: '#38a169',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  rejectBtn: {
    padding: '10px 20px',
    background: '#fff',
    color: '#e53e3e',
    border: '1px solid #fc8181',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  rejectConfirmBtn: {
    padding: '10px 20px',
    background: '#e53e3e',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  approvalForm: {
    background: '#f0fff4',
    border: '1px solid #9ae6b4',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  rejectForm: {
    background: '#fff5f5',
    border: '1px solid #fc8181',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  emergencyBadge: {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    background: '#fed7d7',
    color: '#742a2a',
  },
  cabPendingBadge: {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 500,
    background: '#fefcbf',
    color: '#744210',
  },
  cabCompleteBadge: {
    padding: '3px 10px',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 500,
    background: '#c6f6d5',
    color: '#22543d',
  },
  cabReviewBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#fffff0',
    border: '1px solid #f6e05e',
    borderRadius: 8,
    padding: '12px 16px',
    marginBottom: 16,
    fontSize: 14,
    color: '#744210',
  },
};
