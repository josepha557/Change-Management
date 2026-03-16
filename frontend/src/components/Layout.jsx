import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/', label: 'Dashboard' },
    { path: '/changes/new', label: 'New Change' },
    { path: '/manage', label: 'Manage Changes' },
    ...(['approver', 'cab_member', 'admin'].includes(user?.role) ? [{ path: '/approvals', label: 'Approvals' }] : []),
    ...(user?.role === 'admin' ? [{ path: '/systems', label: 'Systems Registry' }] : []),
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#f4f6f9' }}>
      <nav style={styles.nav}>
        <div style={styles.navInner}>
          <Link to="/" style={styles.logo}>Change Management</Link>
          <div style={styles.navLinks}>
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  ...styles.navLink,
                  ...(location.pathname === item.path ? styles.navLinkActive : {}),
                }}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div style={styles.userSection}>
            <span style={styles.userName}>{user?.name}</span>
            <span style={styles.userRole}>{user?.role}</span>
            <button onClick={handleLogout} style={styles.logoutBtn}>Logout</button>
          </div>
        </div>
      </nav>
      <main style={styles.main}>{children}</main>
    </div>
  );
}

const styles = {
  nav: {
    background: '#1a365d',
    padding: '0 24px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  navInner: {
    maxWidth: 1200,
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    height: 56,
    gap: 32,
  },
  logo: {
    color: '#fff',
    fontWeight: 700,
    fontSize: 18,
    textDecoration: 'none',
  },
  navLinks: {
    display: 'flex',
    gap: 8,
    flex: 1,
  },
  navLink: {
    color: '#cbd5e0',
    textDecoration: 'none',
    padding: '6px 14px',
    borderRadius: 6,
    fontSize: 14,
    transition: 'all 0.15s',
  },
  navLinkActive: {
    color: '#fff',
    background: 'rgba(255,255,255,0.15)',
  },
  userSection: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  userName: {
    color: '#fff',
    fontSize: 14,
  },
  userRole: {
    color: '#90cdf4',
    fontSize: 12,
    background: 'rgba(255,255,255,0.1)',
    padding: '2px 8px',
    borderRadius: 4,
  },
  logoutBtn: {
    background: 'rgba(255,255,255,0.1)',
    color: '#fff',
    border: 'none',
    padding: '6px 14px',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 13,
  },
  main: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '24px',
  },
};
