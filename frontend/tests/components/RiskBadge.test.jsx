/**
 * Component Tests — RiskBadge
 *
 * Tests the color-coded risk level badge renders correctly for each level.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import RiskBadge from '../../src/components/RiskBadge';

describe('RiskBadge', () => {
  test('renders LOW risk with green styling', () => {
    render(<RiskBadge level="low" />);
    const badge = screen.getByText('low');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ background: '#c6f6d5' });
    expect(badge).toHaveStyle({ color: '#22543d' });
  });

  test('renders MEDIUM risk with yellow styling', () => {
    render(<RiskBadge level="medium" />);
    const badge = screen.getByText('medium');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ background: '#fefcbf' });
    expect(badge).toHaveStyle({ color: '#744210' });
  });

  test('renders HIGH risk with red styling', () => {
    render(<RiskBadge level="high" />);
    const badge = screen.getByText('high');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveStyle({ background: '#fed7d7' });
    expect(badge).toHaveStyle({ color: '#742a2a' });
  });

  test('renders nothing when level is null', () => {
    const { container } = render(<RiskBadge level={null} />);
    expect(container.innerHTML).toBe('');
  });

  test('renders nothing when level is undefined', () => {
    const { container } = render(<RiskBadge />);
    expect(container.innerHTML).toBe('');
  });

  test('falls back to medium styling for unknown level', () => {
    render(<RiskBadge level="unknown" />);
    const badge = screen.getByText('unknown');
    expect(badge).toHaveStyle({ background: '#fefcbf' });
  });

  test('displays text as uppercase via CSS', () => {
    render(<RiskBadge level="low" />);
    const badge = screen.getByText('low');
    expect(badge).toHaveStyle({ textTransform: 'uppercase' });
  });
});
