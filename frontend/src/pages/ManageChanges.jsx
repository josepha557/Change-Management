import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RiskBadge from '../components/RiskBadge';
import StatusBadge from '../components/StatusBadge';

export default function ManageChanges() {
  const { user } = useAuth();
  const [changes, setChanges] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [filterTag, setFilterTag] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [purgeDays, setPurgeDays] = useState(90);

  const fetchData = async () => {
    try {
      const [changesData, tagsData] = await Promise.all([
        api.getChanges(),
        api.getTags().catch(() => []),
      ]);
      setChanges(changesData);
      setTags(tagsData);
      setSelected(new Set());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = changes.filter((c) => {
    if (filterStatus && c.status !== filterStatus) return false;
    if (filterTag && !(c.tags || []).includes(filterTag)) return false;
    return true;
  });

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((c) => c.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`Permanently delete ${selected.size} change(s)? This cannot be undone.`)) return;
    setError('');
    setSuccess('');
    try {
      const result = await api.bulkDeleteChanges([...selected]);
      setSuccess(result.message);
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePurge = async () => {
    if (!window.confirm(`Purge all completed/cancelled/rejected/rolled-back changes older than ${purgeDays} days?`)) return;
    setError('');
    setSuccess('');
    try {
      const result = await api.purgeChanges(purgeDays);
      setSuccess(result.message);
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <p>Loading...</p>;

  const allStatuses = [...new Set(changes.map((c) => c.status))].sort();

  return (
    <div>
      <h1 style={styles.heading}>Manage Changes</h1>

      {error && <div style={styles.errorBox}>{error}</div>}
      {success && <div style={styles.successBox}>{success}</div>}

      {/* Filters & Actions Bar */}
      <div style={styles.toolbar}>
        <div style={styles.filters}>
          <select style={styles.select} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {allStatuses.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <select style={styles.select} value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
            <option value="">All Tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <span style={styles.count}>{filtered.length} change(s) shown</span>
        </div>
        <div style={styles.actions}>
          {selected.size > 0 && (
            <button onClick={handleBulkDelete} style={styles.dangerBtn}>
              Delete Selected ({selected.size})
            </button>
          )}
          {user?.role === 'admin' && (
            <div style={styles.purgeGroup}>
              <span style={styles.purgeLabel}>Purge older than</span>
              <input
                type="number"
                min="1"
                value={purgeDays}
                onChange={(e) => setPurgeDays(parseInt(e.target.value, 10) || 90)}
                style={styles.purgeInput}
              />
              <span style={styles.purgeLabel}>days</span>
              <button onClick={handlePurge} style={styles.dangerBtn}>Purge</button>
            </div>
          )}
        </div>
      </div>

      {/* Changes Table */}
      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && selected.size === filtered.length}
                  onChange={toggleAll}
                />
              </th>
              <th style={styles.th}>Title</th>
              <th style={styles.th}>Requester</th>
              <th style={styles.th}>Risk</th>
              <th style={styles.th}>Status</th>
              <th style={styles.th}>Tags</th>
              <th style={styles.th}>Created</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ ...styles.td, textAlign: 'center', color: '#718096' }}>
                  No changes match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} style={styles.tr}>
                  <td style={styles.td}>
                    <input
                      type="checkbox"
                      checked={selected.has(c.id)}
                      onChange={() => toggleSelect(c.id)}
                    />
                  </td>
                  <td style={styles.td}>
                    <Link to={`/changes/${c.id}`} style={styles.link}>{c.title}</Link>
                  </td>
                  <td style={styles.td}>{c.requester?.name}</td>
                  <td style={styles.td}>
                    <RiskBadge level={c.evaluations?.[0]?.riskRating} />
                  </td>
                  <td style={styles.td}><StatusBadge status={c.status} /></td>
                  <td style={styles.td}>
                    <div style={styles.tagList}>
                      {(c.tags || []).map((tag) => (
                        <span key={tag} style={styles.tagBadge}>{tag}</span>
                      ))}
                    </div>
                  </td>
                  <td style={styles.td}>{new Date(c.createdAt).toLocaleDateString()}</td>
                  <td style={styles.td}>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete "${c.title}"?`)) return;
                        try {
                          await api.deleteChange(c.id);
                          setSuccess('Change deleted');
                          await fetchData();
                        } catch (err) {
                          setError(err.message);
                        }
                      }}
                      style={styles.smallDangerBtn}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles = {
  heading: { margin: '0 0 24px', color: '#1a365d' },
  toolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 20,
    background: '#fff',
    padding: 16,
    borderRadius: 10,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  filters: { display: 'flex', alignItems: 'center', gap: 12 },
  actions: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  select: {
    padding: '8px 12px',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 14,
    background: '#fff',
  },
  count: { fontSize: 13, color: '#718096' },
  purgeGroup: { display: 'flex', alignItems: 'center', gap: 8 },
  purgeLabel: { fontSize: 13, color: '#4a5568' },
  purgeInput: {
    width: 60,
    padding: '6px 8px',
    border: '1px solid #e2e8f0',
    borderRadius: 6,
    fontSize: 14,
    textAlign: 'center',
  },
  tableWrap: {
    background: '#fff',
    borderRadius: 10,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    overflow: 'auto',
  },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left',
    padding: '10px 12px',
    borderBottom: '2px solid #e2e8f0',
    fontSize: 13,
    color: '#718096',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid #f0f0f0' },
  td: { padding: '10px 12px', fontSize: 14 },
  link: { color: '#2b6cb0', textDecoration: 'none', fontWeight: 500 },
  tagList: { display: 'flex', flexWrap: 'wrap', gap: 4 },
  tagBadge: {
    padding: '2px 8px',
    borderRadius: 12,
    fontSize: 11,
    background: '#ebf4ff',
    color: '#2b6cb0',
    border: '1px solid #bee3f8',
    whiteSpace: 'nowrap',
  },
  dangerBtn: {
    padding: '8px 16px',
    background: '#fff',
    color: '#e53e3e',
    border: '1px solid #fc8181',
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  smallDangerBtn: {
    padding: '4px 10px',
    background: 'transparent',
    color: '#e53e3e',
    border: '1px solid #fc8181',
    borderRadius: 4,
    fontSize: 12,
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
  successBox: {
    background: '#c6f6d5',
    color: '#22543d',
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 16,
    fontSize: 14,
  },
};
