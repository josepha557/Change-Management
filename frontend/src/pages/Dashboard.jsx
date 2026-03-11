import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import RiskBadge from '../components/RiskBadge';
import StatusBadge from '../components/StatusBadge';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDashboard()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading dashboard...</p>;
  if (error) return <p style={{ color: 'red' }}>{error}</p>;

  const { activeChanges, recentHistory, stats } = data;

  return (
    <div>
      <h1 style={styles.heading}>Dashboard</h1>

      {/* Stats */}
      <div style={styles.statsRow}>
        <StatCard label="Changes This Month" value={stats.totalThisMonth} />
        <StatCard label="Low Risk" value={stats.riskBreakdown.low} color="#38a169" />
        <StatCard label="Medium Risk" value={stats.riskBreakdown.medium} color="#d69e2e" />
        <StatCard label="High Risk" value={stats.riskBreakdown.high} color="#e53e3e" />
        <StatCard label="Rollback Rate" value={`${stats.rollbackRate}%`} />
      </div>

      {/* Active Changes */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Active Changes</h2>
        {activeChanges.length === 0 ? (
          <p style={styles.empty}>No active changes. <Link to="/changes/new">Create one</Link></p>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Title</th>
                <th style={styles.th}>Requester</th>
                <th style={styles.th}>Risk</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Scheduled</th>
              </tr>
            </thead>
            <tbody>
              {activeChanges.map((c) => (
                <tr key={c.id} style={styles.tr}>
                  <td style={styles.td}>
                    <Link to={`/changes/${c.id}`} style={styles.link}>{c.title}</Link>
                  </td>
                  <td style={styles.td}>{c.requester?.name}</td>
                  <td style={styles.td}>
                    <RiskBadge level={c.evaluations?.[0]?.riskRating} />
                  </td>
                  <td style={styles.td}><StatusBadge status={c.status} /></td>
                  <td style={styles.td}>
                    {c.scheduledStart ? new Date(c.scheduledStart).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Recent History */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Recent History (30 days)</h2>
        {recentHistory.length === 0 ? (
          <p style={styles.empty}>No completed changes yet.</p>
        ) : (
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Title</th>
                <th style={styles.th}>Requester</th>
                <th style={styles.th}>Risk</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Completed</th>
              </tr>
            </thead>
            <tbody>
              {recentHistory.map((c) => (
                <tr key={c.id} style={styles.tr}>
                  <td style={styles.td}>
                    <Link to={`/changes/${c.id}`} style={styles.link}>{c.title}</Link>
                  </td>
                  <td style={styles.td}>{c.requester?.name}</td>
                  <td style={styles.td}>
                    <RiskBadge level={c.evaluations?.[0]?.riskRating} />
                  </td>
                  <td style={styles.td}><StatusBadge status={c.status} /></td>
                  <td style={styles.td}>{new Date(c.updatedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={styles.statCard}>
      <div style={{ ...styles.statValue, ...(color ? { color } : {}) }}>{value}</div>
      <div style={styles.statLabel}>{label}</div>
    </div>
  );
}

const styles = {
  heading: { margin: '0 0 24px', color: '#1a365d' },
  statsRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 16,
    marginBottom: 32,
  },
  statCard: {
    background: '#fff',
    padding: 20,
    borderRadius: 10,
    textAlign: 'center',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  statValue: { fontSize: 28, fontWeight: 700, color: '#1a365d' },
  statLabel: { fontSize: 13, color: '#718096', marginTop: 4 },
  section: {
    background: '#fff',
    borderRadius: 10,
    padding: 24,
    marginBottom: 24,
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
  },
  sectionTitle: { margin: '0 0 16px', fontSize: 18, color: '#1a365d' },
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
  td: { padding: '12px', fontSize: 14 },
  link: { color: '#2b6cb0', textDecoration: 'none', fontWeight: 500 },
  empty: { color: '#718096', fontSize: 14 },
};
