import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { PothShebaProvider } from './context/PothShebaContext';
import { AlertsPage } from './pages/AlertsPage';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { LiveMapPage } from './pages/LiveMapPage';
import { LiveVideoPage } from './pages/LiveVideoPage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminDatabasePage } from './pages/admin/AdminDatabasePage';
import { AdminPipelinePage } from './pages/admin/AdminPipelinePage';
import { AdminRoiPage } from './pages/admin/AdminRoiPage';
import { AdminThresholdsPage } from './pages/admin/AdminThresholdsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';

export function App() {
  return (
    <PothShebaProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/403" element={<ForbiddenPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/map" replace />} />
            <Route path="map" element={<LiveMapPage />} />
            <Route path="video" element={<LiveVideoPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="reports" element={<ReportsPage />} />

            {/* Strict Administrator-Only Routes (FR-014, UC-05) */}
            <Route
              path="admin/users"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/roi"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminRoiPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/thresholds"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminThresholdsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/audit"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/pipeline"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminPipelinePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/database"
              element={
                <ProtectedRoute allowedRoles={['Administrator']}>
                  <AdminDatabasePage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/map" replace />} />
        </Routes>
      </BrowserRouter>
    </PothShebaProvider>
  );
}

export default App;
