import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import NewChange from './pages/NewChange';
import ChangeDetail from './pages/ChangeDetail';
import SystemRegistryPage from './pages/SystemRegistryPage';
import ManageChanges from './pages/ManageChanges';
import ApprovalQueue from './pages/ApprovalQueue';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p style={{ padding: 40, textAlign: 'center' }}>Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/changes/new" element={<ProtectedRoute><NewChange /></ProtectedRoute>} />
          <Route path="/changes/:id" element={<ProtectedRoute><ChangeDetail /></ProtectedRoute>} />
          <Route path="/manage" element={<ProtectedRoute><ManageChanges /></ProtectedRoute>} />
          <Route path="/approvals" element={<ProtectedRoute><ApprovalQueue /></ProtectedRoute>} />
          <Route path="/systems" element={<ProtectedRoute><SystemRegistryPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
