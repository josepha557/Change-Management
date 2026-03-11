import React from 'react';

const colors = {
  low: { bg: '#c6f6d5', text: '#22543d', border: '#9ae6b4' },
  medium: { bg: '#fefcbf', text: '#744210', border: '#f6e05e' },
  high: { bg: '#fed7d7', text: '#742a2a', border: '#fc8181' },
};

export default function RiskBadge({ level }) {
  if (!level) return null;
  const c = colors[level] || colors.medium;
  return (
    <span style={{
      display: 'inline-block',
      padding: '3px 12px',
      borderRadius: 12,
      fontSize: 12,
      fontWeight: 600,
      textTransform: 'uppercase',
      background: c.bg,
      color: c.text,
      border: `1px solid ${c.border}`,
    }}>
      {level}
    </span>
  );
}
