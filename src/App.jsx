import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass, Loader2, Lock } from 'lucide-react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { ToastProvider } from './components/Toast';
import { SiteAuthProvider, useSiteAuth } from './context/SiteAuthContext';
import Landing from './pages/Landing';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import ClientDashboard from './pages/ClientDashboard';
import AdminDashboard from './pages/AdminDashboard';

function PublicLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="public-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function DashboardLayout() {
  return (
    <main className="dashboard-main">
      <Outlet />
    </main>
  );
}

function ProtectedRoute({ admin = false }) {
  const { client, loading, isAdmin } = useSiteAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="route-state">
        <Loader2 className="spin" size={28} />
        <p>Loading your account…</p>
      </div>
    );
  }

  if (!client) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (admin && !isAdmin) {
    return (
      <div className="route-state">
        <div className="route-state-icon">
          <Lock size={26} />
        </div>
        <h2>Admin access only</h2>
        <p>This area is restricted to ElytePOS administrators.</p>
        <Link to="/dashboard" className="btn btn-primary btn-sm">
          Go to my dashboard
        </Link>
      </div>
    );
  }

  return <Outlet />;
}

function NotFound() {
  return (
    <div className="route-state">
      <div className="route-state-icon">
        <Compass size={28} />
      </div>
      <h2>Page not found</h2>
      <p>That page doesn’t exist. Let’s get you back to selling.</p>
      <Link to="/" className="btn btn-primary btn-sm">
        <ArrowLeft size={16} /> Back to home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SiteAuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Landing />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route element={<DashboardLayout />}>
              <Route element={<ProtectedRoute />}>
                <Route path="dashboard" element={<ClientDashboard />} />
              </Route>
              <Route element={<ProtectedRoute admin />}>
                <Route path="admin" element={<AdminDashboard />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </SiteAuthProvider>
    </ToastProvider>
  );
}
