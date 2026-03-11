import React from 'react';

const statusConfig = {
  draft: { bg: '#e2e8f0', text: '#4a5568', label: 'Draft' },
  under_evaluation: { bg: '#bee3f8', text: '#2a4365', label: 'Under Evaluation' },
  evaluated: { bg: '#c3dafe', text: '#3c366b', label: 'Evaluated' },
  pending_approval: { bg: '#fefcbf', text: '#744210', label: 'Pending Approval' },
  approved: { bg: '#c6f6d5', text: '#22543d', label: 'Approved' },
  in_progress: { bg: '#bee3f8', text: '#2a4365', label: 'In Progress' },
  completed: { bg: '#c6f6d5', text: '#22543d', label: 'Completed' },
  rolled_back: { bg: '#fed7d7', text: '#742a2a', label: 'Rolled Back' },
  rejected: { bg: '#fed7d7', text: '#742a2a', label: 'Rejected' },
  cancelled: { bg: '#e2e8f0', text: '#4a5568', label: 'Cancelled' },
};

export default function StatusBadge({ status }) {
  const config = statusConfig[status] || { bg: '#e2e8f0', text: '#4a5568', label: status };
  return (
    <span style={{
      display: 'inline-block',
      padding: '3px 12px',
      borderRadius: 12,
      fontSize: 12,
      fontWeight: 600,
      background: config.bg,
      color: config.text,
    }}>
      {config.label}
    </span>
  );
}
