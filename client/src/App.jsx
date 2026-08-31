import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Spinner from './components/Spinner';
import ToastStack from './components/ToastStack';

import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';
import ComplaintDetail from './pages/ComplaintDetail';
import Profile from './pages/Profile';

import UserDashboard from './pages/user/Dashboard';
import CreateComplaint from './pages/user/CreateComplaint';
import MyComplaints from './pages/user/MyComplaints';

import AdminDashboard from './pages/admin/AdminDashboard';
import AllComplaints from './pages/admin/AllComplaints';
import ManageUsers from './pages/admin/ManageUsers';
import ManageCategories from './pages/admin/ManageCategories';
import ManageAuditLogs from './pages/admin/ManageAuditLogs';
import Analytics from './pages/admin/Analytics';
import SecurityDashboard from './pages/admin/SecurityDashboard';

import StaffDashboard from './pages/staff/StaffDashboard';

/** Sends "/" to the right dashboard once we know the role. */
function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner full label="Restoring your session" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'staff') return <Navigate to="/staff" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<Layout />}>
            <Route path="/" element={<RootRedirect />} />

            {/* Resident */}
            <Route element={<ProtectedRoute allowedRoles={['user']} />}>
              <Route path="/dashboard" element={<UserDashboard />} />
              <Route path="/complaints/new" element={<CreateComplaint />} />
              <Route path="/my-complaints" element={<MyComplaints />} />
            </Route>

            {/* Admin */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/complaints" element={<AllComplaints />} />
              <Route path="/admin/users" element={<ManageUsers />} />
              <Route path="/admin/categories" element={<ManageCategories />} />
              <Route path="/admin/audit-logs" element={<ManageAuditLogs />} />
              <Route path="/admin/security" element={<SecurityDashboard />} />
              <Route path="/admin/analytics" element={<Analytics />} />
            </Route>

            {/* Staff */}
            <Route element={<ProtectedRoute allowedRoles={['staff']} />}>
              <Route path="/staff" element={<StaffDashboard />} />
            </Route>

            {/* Shared — the page itself is role-aware, and the server enforces
                who may actually see each complaint. */}
            <Route element={<ProtectedRoute />}>
              <Route path="/complaints/:id" element={<ComplaintDetail />} />
              <Route path="/profile" element={<Profile />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>

        <ToastStack />
      </SocketProvider>
    </AuthProvider>
  );
}
