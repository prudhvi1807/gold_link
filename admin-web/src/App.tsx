import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { RetailerRequestsPage } from './pages/RetailerRequestsPage';
import { RetailersPage } from './pages/RetailersPage';
import { RetailerDetailPage } from './pages/RetailerDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductFormPage } from './pages/ProductFormPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { StaffPage } from './pages/StaffPage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import {
  RetailerHomeOrGatePage,
  RetailerOrdersPage,
  RetailerProfilePage,
} from './pages/RetailerPortalPages';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0D] text-[#D4AF37]">
        Loading GoldLink Demo Session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RoleAwareIndex: React.FC = () => {
  const { user } = useAuth();
  if (user?.roleType === 'RETAILER') {
    return <Navigate to="/retailer" replace />;
  }
  return <DashboardPage />;
};

export const App: React.FC = () => (
  <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<RoleAwareIndex />} />
          <Route path="retailers/requests" element={<RetailerRequestsPage />} />
          <Route path="retailers" element={<RetailersPage />} />
          <Route path="retailers/:id" element={<RetailerDetailPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="staff" element={<StaffPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* Retailer Portal Routes */}
          <Route path="retailer" element={<RetailerHomeOrGatePage />} />
          <Route path="retailer/orders" element={<RetailerOrdersPage />} />
          <Route path="retailer/notifications" element={<NotificationsPage />} />
          <Route path="retailer/profile" element={<RetailerProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);

export default App;
