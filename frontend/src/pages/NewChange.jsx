import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function NewChange() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [systems, setSystems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    changeType: 'infrastructure',
    systemsAffected: [],
    customSystems: '',
    justification: '',
    scheduledStart: '',
    scheduledEnd: '',
    estimatedImpactedUsers: '',
    hasRollbackPlan: false,
    rollbackDescription: '',
    tags: '',
  });

  useEffect(() => {
    api.getSystems().then(setSystems).catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSystemSelect = (e) => {
    const selected = Array.from(e.target.selectedOptions, (o) => o.value);
    setForm((prev) => ({ ...prev, systemsAffected: selected }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        ...form,
        estimatedImpactedUsers: parseInt(form.estimatedImpactedUsers, 10) || 0,
        customSystems: form.customSystems ? form.customSystems.split(',').map((s) => s.trim()).filter(Boolean) : [],
        tags: form.tags ? form.tags.split(',').map((s) => s.trim()).filter(Boolean) : [],
        team: user.team,
      };
      const change = await api.createChange(payload);
      navigate(`/changes/${change.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-fill user impact when systems are selected
  useEffect(() => {
    if (form.systemsAffected.length > 0) {
      const selectedSystems = systems.filter((s) => form.systemsAffected.includes(s.id));
      const maxUsers = Math.max(...selectedSystems.map((s) => s.userCount || 0), 0);
      if (maxUsers > 0 && !form.estimatedImpactedUsers) {
        setForm((prev) => ({ ...prev, estimatedImpactedUsers: String(maxUsers) }));
      }
    }
  }, [form.systemsAffected, systems]);

  return (
    <div>
      <h1 style={styles.heading}>New Change Request</h1>
      <div style={styles.card}>
        {error && <div style={styles.error}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label}>Requester</label>
              <input style={styles.input} value={user?.name || ''} disabled />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Team</label>
              <input style={styles.input} value={user?.team || ''} disabled />
            </div>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Change Title *</label>
            <input
              style={styles.input}
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="Brief description of the change"
              required
            />
          </div>

          <div style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label}>Change Type *</label>
              <select style={styles.input} name="changeType" value={form.changeType} onChange={handleChange}>
                <option value="infrastructure">Infrastructure</option>
                <option value="software">Software Deployment</option>
                <option value="security_testing">Security Testing</option>
              </select>
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Estimated Users Impacted *</label>
              <input
                style={styles.input}
                name="estimatedImpactedUsers"
                type="number"
                min="0"
                value={form.estimatedImpactedUsers}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Systems / Services Affected *</label>
            <select
              style={{ ...styles.input, height: 120 }}
              multiple
              value={form.systemsAffected}
              onChange={handleSystemSelect}
            >
              {systems.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.criticality}) — {s.userCount} users
                </option>
              ))}
            </select>
            <small style={styles.hint}>Hold Ctrl/Cmd to select multiple. Selected: {form.systemsAffected.length}</small>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Additional Systems (comma-separated)</label>
            <input
              style={styles.input}
              name="customSystems"
              value={form.customSystems}
              onChange={handleChange}
              placeholder="e.g. Custom App, Test Server"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Business Justification *</label>
            <textarea
              style={{ ...styles.input, minHeight: 80 }}
              name="justification"
              value={form.justification}
              onChange={handleChange}
              placeholder="Why is this change needed?"
              required
            />
          </div>

          <div style={styles.row}>
            <div style={styles.field}>
              <label style={styles.label}>Scheduled Start *</label>
              <input
                style={styles.input}
                type="datetime-local"
                name="scheduledStart"
                value={form.scheduledStart}
                onChange={handleChange}
                required
              />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Scheduled End *</label>
              <input
                style={styles.input}
                type="datetime-local"
                name="scheduledEnd"
                value={form.scheduledEnd}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Tags (comma-separated)</label>
            <input
              style={styles.input}
              name="tags"
              value={form.tags}
              onChange={handleChange}
              placeholder="e.g. database, urgent, Q1-release"
            />
            <small style={styles.hint}>Optional. Add tags to group and filter changes.</small>
          </div>

          <div style={styles.field}>
            <label style={styles.checkLabel}>
              <input
                type="checkbox"
                name="hasRollbackPlan"
                checked={form.hasRollbackPlan}
                onChange={handleChange}
              />
              <span style={{ marginLeft: 8 }}>I have a rollback plan</span>
            </label>
          </div>

          {form.hasRollbackPlan && (
            <div style={styles.field}>
              <label style={styles.label}>Rollback Plan Description *</label>
              <textarea
                style={{ ...styles.input, minHeight: 80 }}
                name="rollbackDescription"
                value={form.rollbackDescription}
                onChange={handleChange}
                placeholder="Describe how you would roll back this change if something goes wrong"
                required={form.hasRollbackPlan}
              />
            </div>
          )}

          <button type="submit" disabled={loading} style={styles.submitBtn}>
            {loading ? 'Creating...' : 'Create Change Request'}
          </button>
        </form>
      </div>
    </div>
  );
}

const styles = {
  heading: { margin: '0 0 24px', color: '#1a365d' },
  card: {
    background: '#fff',
    padding: 32,
    borderRadius: 10,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  error: {
    background: '#fed7d7',
    color: '#742a2a',
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 16,
    fontSize: 14,
  },
  row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  field: { marginBottom: 20 },
  label: {
    display: 'block',
    marginBottom: 6,
    fontSize: 14,
    fontWeight: 500,
    color: '#4a5568',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 14,
    boxSizing: 'border-box',
  },
  hint: { fontSize: 12, color: '#a0aec0', marginTop: 4, display: 'block' },
  checkLabel: {
    display: 'flex',
    alignItems: 'center',
    fontSize: 14,
    fontWeight: 500,
    color: '#4a5568',
    cursor: 'pointer',
  },
  submitBtn: {
    padding: '12px 32px',
    background: '#1a365d',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: 8,
  },
};
