/**
 * Tests — AuthContext
 *
 * Tests the authentication context provider: login, register, logout,
 * token persistence, and auto-restore on mount.
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';

// Mock the api client
vi.mock('../../src/api/client', () => ({
  api: {
    login: vi.fn(),
    register: vi.fn(),
    getMe: vi.fn(),
  },
}));

import { api } from '../../src/api/client';

// Helper component to expose auth context in tests
function TestConsumer() {
  const { user, loading, login, register, logout } = useAuth();

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <div data-testid="user">{user ? user.name : 'none'}</div>
      <button onClick={() => login('test@test.com', 'pass')}>Login</button>
      <button onClick={() => register({ name: 'New', email: 'new@test.com', password: 'pass', team: 'QA' })}>Register</button>
      <button onClick={logout}>Logout</button>
    </div>
  );
}

function renderWithAuth() {
  return render(
    <AuthProvider>
      <TestConsumer />
    </AuthProvider>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  test('starts with no user when no token stored', async () => {
    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });
  });

  test('restores user from token on mount', async () => {
    localStorage.setItem('token', 'existing-token');
    api.getMe.mockResolvedValue({ user: { id: '1', name: 'Restored User' } });

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Restored User');
    });
  });

  test('clears token if getMe fails on mount', async () => {
    localStorage.setItem('token', 'bad-token');
    api.getMe.mockRejectedValue(new Error('Invalid'));

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });
    expect(localStorage.getItem('token')).toBeNull();
  });

  test('login stores token and sets user', async () => {
    api.login.mockResolvedValue({ token: 'new-token', user: { id: '2', name: 'Alice' } });

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });

    const user = userEvent.setup();
    await user.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('Alice');
    });
    expect(localStorage.getItem('token')).toBe('new-token');
  });

  test('register stores token and sets user', async () => {
    api.register.mockResolvedValue({ token: 'reg-token', user: { id: '3', name: 'New' } });

    renderWithAuth();

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('none');
    });

    const user = userEvent.setup();
    await user.click(screen.getByText('Register'));

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('New');
    });
    expect(localStorage.getItem('token')).toBe('reg-token');
  });

  test('logout clears token and user', async () => {
    api.login.mockResolvedValue({ token: 'token', user: { id: '1', name: 'Alice' } });

    renderWithAuth();
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('none'));

    const user = userEvent.setup();
    await user.click(screen.getByText('Login'));
    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('Alice'));

    await user.click(screen.getByText('Logout'));
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
  });

  test('useAuth throws when used outside AuthProvider', () => {
    // Suppress console.error for this intentionally erroring test
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<TestConsumer />)).toThrow('useAuth must be used within AuthProvider');

    spy.mockRestore();
  });
});
