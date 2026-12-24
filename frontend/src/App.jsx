import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { MDLayout } from './layouts/MDLayout';
import { EmployeeLayout } from './layouts/EmployeeLayout';

import { LoginPage } from './pages/auth/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';

// MD Admin Pages
import { MDDashboardPage } from './pages/md/MDDashboardPage';
import { EmployeesPage } from './pages/md/EmployeesPage';
import { EmployeeProfilePage } from './pages/md/EmployeeProfilePage';
import { MDAttendancePage } from './pages/md/MDAttendancePage';
import { MDTasksPage } from './pages/md/MDTasksPage';
import { ReportsPage } from './pages/md/ReportsPage';
import { ShopLocationsPage } from './pages/md/ShopLocationsPage';
import { MDRequestsPage } from './pages/md/MDRequestsPage';
import { SettingsPage } from './pages/md/SettingsPage';

// Employee Pages
import { EmployeeDashboardPage } from './pages/employee/EmployeeDashboardPage';
import { DailyReportPage } from './pages/employee/DailyReportPage';
import { EmployeeAttendancePage } from './pages/employee/EmployeeAttendancePage';
import { EmployeeTasksPage } from './pages/employee/EmployeeTasksPage';
import { WorkHistoryPage } from './pages/employee/WorkHistoryPage';
import { EmployeeRequestsPage } from './pages/employee/EmployeeRequestsPage';
import { EmployeeSelfProfilePage } from './pages/employee/EmployeeSelfProfilePage';

function RootRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user?.role === 'md' || user?.role === 'admin' ? '/md/dashboard' : '/employee/dashboard'}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '10px',
              background: '#0f2958',
              color: '#fff',
              fontSize: '13px',
              fontWeight: 500,
            },
          }}
        />
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          {/* MD & Shop Admin Routes */}
          <Route
            path="/md"
            element={
              <ProtectedRoute allowedRoles={['md', 'admin']}>
                <MDLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<MDDashboardPage />} />
            <Route path="shops" element={<ShopLocationsPage />} />
            <Route path="employees" element={<EmployeesPage />} />
            <Route path="employees/:id" element={<EmployeeProfilePage />} />
            <Route path="attendance" element={<MDAttendancePage />} />
            <Route path="tasks" element={<MDTasksPage />} />
            <Route path="requests" element={<MDRequestsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Employee Routes */}
          <Route
            path="/employee"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<EmployeeDashboardPage />} />
            <Route path="daily-report" element={<DailyReportPage />} />
            <Route path="attendance" element={<EmployeeAttendancePage />} />
            <Route path="tasks" element={<EmployeeTasksPage />} />
            <Route path="history" element={<WorkHistoryPage />} />
            <Route path="requests" element={<EmployeeRequestsPage />} />
            <Route path="profile" element={<EmployeeSelfProfilePage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
