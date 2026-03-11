import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function SystemRegistryPage() {
  const [systems, setSystems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const emptyForm = {
    name: '', description: '', criticality: 'standard', userCount: 0,
    dependencies: '', category: 'infrastructure',
  };
  const [form, setForm] = useState(emptyForm);

  const fetchSystems = async () => {
    try {
      const data = await api.getSystems();
      setSystems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSystems(); }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        ...form,
        userCount: parseInt(form.userCount, 10) || 0,
        dependencies: form.dependencies ? form.dependencies.split(',').map((s) => s.trim()).filter(Boolean) : [],
      };
      if (editingId) {
        await api.updateSystem(editingId, payload);
      } else {
        await api.createSystem(payload);
      }
      setForm(emptyForm);
      setShowForm(false);
      setEditingId(null);
      fetchSystems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEdit = (system) => {
    setForm({
      name: system.name,
      description: system.description || '',
      criticality: system.criticality,
      userCount: system.userCount,
      dependencies: system.dependencies?.join(', ') || '',
      category: system.category,
    });
    setEditingId(system.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this system?')) return;
    try {
      await api.deleteSystem(id);
      fetchSystems();
    } catch (err) {
      setError(err.message);
    }
  };

  const critColors = { critical: '#e53e3e', high: '#d69e2e', standard: '#718096' };

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.heading}>Systems Registry</h1>
        <button onClick={() => { setShowForm(!showForm); setEditingId(null); setForm(emptyForm); }} style={styles.primaryBtn}>
          {showForm ? 'Cancel' : 'Add System'}
        </button>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {showForm && (
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>{editingId ? 'Edit System' : 'Add New System'}</h2>
          <form onSubmit={handleSubmit}>
            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Name *</label>
                <input style={styles.input} name="name" value={form.name} onChange={handleChange} required />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Category *</label>
                <select style={styles.input} name="category" value={form.category} onChange={handleChange}>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="software">Software</option>
                  <option value="security_testing">Security Testing</option>
                </select>
              </div>
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Description</label>
              <textarea style={{ ...styles.input, minHeight: 60 }} name="description" value={form.description} onChange={handleChange} />
            </div>
            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label}>Criticality *</label>
                <select style={styles.input} name="criticality" value={form.criticality} onChange={handleChange}>
                  <option value="standard">Standard</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Approximate User Count</label>
                <input style={styles.input} name="userCount" type="number" min="0" value={form.userCount} onChange={handleChange} />
              </div>
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Dependencies (comma-separated)</label>
              <input style={styles.input} name="dependencies" value={form.dependencies} onChange={handleChange} placeholder="e.g. DNS, Active Directory" />
            </div>
            <button type="submit" style={styles.primaryBtn}>{editingId ? 'Update' : 'Create'} System</button>
          </form>
        </div>
      )}

      <div style={styles.card}>
        {loading ? (
          <p>Loading systems...</p>
        ) : systems.length === 0 ? (
          <p style={{ color: '#718096' }}>No systems registered yet.</p>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Category</th>
                <th style={styles.th}>Criticality</th>
                <th style={styles.th}>Users</th>
                <th style={styles.th}>Dependencies</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {systems.map((s) => (
                <tr key={s.id} style={styles.tr}>
                  <td style={styles.td}>
                    <strong>{s.name}</strong>
                    {s.description && <div style={{ fontSize: 12, color: '#718096' }}>{s.description}</div>}
                  </td>
                  <td style={styles.td}>{s.category}</td>
                  <td style={styles.td}>
                    <span style={{ color: critColors[s.criticality], fontWeight: 600, textTransform: 'uppercase', fontSize: 12 }}>
                      {s.criticality}
                    </span>
                  </td>
                  <td style={styles.td}>{s.userCount}</td>
                  <td style={styles.td}>{s.dependencies?.join(', ') || '—'}</td>
                  <td style={styles.td}>
                    <button onClick={() => handleEdit(s)} style={styles.smallBtn}>Edit</button>
                    <button onClick={() => handleDelete(s.id)} style={{ ...styles.smallBtn, color: '#e53e3e' }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const styles = {
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  heading: { margin: 0, color: '#1a365d' },
  card: {
    background: '#fff', padding: 24, borderRadius: 10, marginBottom: 24,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  cardTitle: { margin: '0 0 16px', fontSize: 18, color: '#1a365d' },
  error: { background: '#fed7d7', color: '#742a2a', padding: '10px 14px', borderRadius: 6, marginBottom: 16, fontSize: 14 },
  row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  field: { marginBottom: 16 },
  label: { display: 'block', marginBottom: 4, fontSize: 14, fontWeight: 500, color: '#4a5568' },
  input: { width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' },
  primaryBtn: { padding: '10px 20px', background: '#1a365d', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { textAlign: 'left', padding: '10px 12px', borderBottom: '2px solid #e2e8f0', fontSize: 13, color: '#718096', fontWeight: 600 },
  tr: { borderBottom: '1px solid #f0f0f0' },
  td: { padding: '12px', fontSize: 14 },
  smallBtn: { background: 'none', border: 'none', color: '#2b6cb0', cursor: 'pointer', fontSize: 13, marginRight: 8 },
};
