/**
 * Component Tests — StatusBadge
 *
 * Tests the color-coded status badge renders the correct label and styling.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import StatusBadge from '../../src/components/StatusBadge';

describe('StatusBadge', () => {
  const statuses = [
    { status: 'draft', label: 'Draft', bg: '#e2e8f0' },
    { status: 'under_evaluation', label: 'Under Evaluation', bg: '#bee3f8' },
    { status: 'evaluated', label: 'Evaluated', bg: '#c3dafe' },
    { status: 'pending_approval', label: 'Pending Approval', bg: '#fefcbf' },
    { status: 'approved', label: 'Approved', bg: '#c6f6d5' },
    { status: 'in_progress', label: 'In Progress', bg: '#bee3f8' },
    { status: 'completed', label: 'Completed', bg: '#c6f6d5' },
    { status: 'rolled_back', label: 'Rolled Back', bg: '#fed7d7' },
    { status: 'rejected', label: 'Rejected', bg: '#fed7d7' },
    { status: 'cancelled', label: 'Cancelled', bg: '#e2e8f0' },
  ];

  statuses.forEach(({ status, label, bg }) => {
    test(`renders "${label}" for status "${status}"`, () => {
      render(<StatusBadge status={status} />);
      const badge = screen.getByText(label);
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveStyle({ background: bg });
    });
  });

  test('falls back to raw status string for unknown status', () => {
    render(<StatusBadge status="custom_status" />);
    const badge = screen.getByText('custom_status');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ background: '#e2e8f0' });
  });
});
