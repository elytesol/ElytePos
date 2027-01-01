import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate
} from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  ScrollText,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingCart,
  Clock,
  CreditCard,
  Globe,
  ImagePlus,
  TrendingUp,
  Truck,
  UserCog,
  UsersRound,
  X
} from 'lucide-react';
import { api } from './api';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { BranchProvider, useBranch } from './context/BranchContext';
import { ToastProvider } from './components/Toast';
import Spinner from './components/Spinner';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Products from './pages/Products';
import ProductImages from './pages/ProductImages';
import Stock from './pages/Stock';
import Suppliers from './pages/Suppliers';
import Customers from './pages/Customers';
import Sales from './pages/Sales';
import Reports from './pages/Reports';
import Shifts from './pages/Shifts';
import CreditReport from './pages/CreditReport';
import StoreOrders from './pages/StoreOrders';
import BranchComparison from './pages/BranchComparison';
import Branches from './pages/Branches';
import AuditLogs from './pages/AuditLogs';
import Users from './pages/Users';
import SettingsPage from './pages/Settings';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pos', label: 'Point of Sale', icon: ShoppingCart, permission: 'pos.create' },
  { to: '/products', label: 'Products', icon: Package, permission: 'products.read' },
  { to: '/product-images', label: 'Bulk product photos', icon: ImagePlus, permission: 'products.write' },
  { to: '/stock', label: 'Stock', icon: Boxes, permission: 'stock.read' },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.read' },
  { to: '/customers', label: 'Customers', icon: UsersRound, permission: 'customers.read' },
  { to: '/sales', label: 'Sales', icon: ReceiptText, permission: 'sales.read' },
  { to: '/shifts', label: 'Shifts & expenses', icon: Clock, permission: 'shifts.read' },
  { to: '/credit-report', label: 'Credit report', icon: CreditCard, permission: 'reports.read' },
  { to: '/store-orders', label: 'Online store', icon: Globe, permission: 'sales.read' },
  { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.read' },
  { to: '/branch-comparison', label: 'Branch comparison', icon: TrendingUp, permission: 'reports.read' },
  { to: '/branches', label: 'Branches', icon: Building2, permission: 'branches.read' },
  { to: '/audit', label: 'Audit logs', icon: ScrollText, permission: 'audit.read' },
  { to: '/users', label: 'Users & Roles', icon: UserCog, permission: 'users.read' },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, permission: 'settings.read' }
];

function AccessDenied() {
  return (
    <div className="card access-denied">
      <ShieldCheck size={40} />
      <h2>Access denied</h2>
      <p>You do not have permission to open this section. Ask an administrator if you need access.</p>
      <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
    </div>
  );
}

function ProtectedRoute({ children, permission }) {
  const { user, loading, has } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="page-loading"><Spinner label="Checking your session…" /></div>;
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (permission && !has(permission)) {
    return <AccessDenied />;
  }
  return children;
}

function Shell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, has } = useAuth();
  const { settings } = useSettings();
  const { branches, branchId, setBranchId, canViewAll, selectedBranchName, loading: branchesLoading } = useBranch();
  const [license, setLicense] = useState(null);

  useEffect(() => {
    let active = true;
    const loadLicense = () => api.get('/license/status')
      .then((res) => { if (active) setLicense(res.data || null); })
      .catch(() => {});
    loadLicense();
    const timer = setInterval(loadLicense, 5 * 60 * 1000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const visibleItems = NAV_ITEMS.filter((item) => !item.permission || has(item.permission));

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-overlay" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark"><ShieldCheck size={21} /></span>
          <div>
            <strong>ElytePOS</strong>
            <small>Kenya point of sale</small>
          </div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="sidebar-nav">
          <span className="nav-heading">Workspace</span>
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <span className="sidebar-footer-dot" />
          All systems operational
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button hamburger" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div className="topbar-title">
              <strong>{settings?.businessName || 'ElytePOS'}</strong>
              <span>Point of Sale</span>
            </div>
          </div>
          <div className="topbar-right">
            {canViewAll ? (
              <label className="topbar-branch-select">
                <Building2 size={15} />
                <select value={String(branchId)} onChange={(event) => setBranchId(event.target.value)} aria-label="Select branch">
                  <option value="all">All branches</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </select>
                {branchesLoading && <span className="muted small">…</span>}
              </label>
            ) : (
              <span className="branch-badge" title="Your branch"><Building2 size={14} /> {selectedBranchName}</span>
            )}
            {license && (
              <span
                className={`license-badge license-${license.valid ? 'ok' : (license.status === 'suspended' || license.status === 'expired' ? 'bad' : 'warn')}`}
                title={license.message}
              >
                <ShieldCheck size={14} />
                {license.valid ? (license.status === 'grace' ? 'Grace period' : 'Licensed') : (license.status === 'unlicensed' ? 'No licence' : 'Suspended')}
              </span>
            )}
            <div className="topbar-clock">{now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
            <div className="topbar-user">
              <span className="avatar">{(user?.fullName || user?.username || 'U').charAt(0).toUpperCase()}</span>
              <div>
                <strong>{user?.fullName || user?.username}</strong>
                <span>{user?.role || 'User'}</span>
              </div>
            </div>
            <button className="btn btn-ghost btn-sm logout-button" onClick={doLogout} title="Log out">
              <LogOut size={17} /> <span>Logout</span>
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SettingsProvider>
          <BranchProvider>
            <ToastProvider>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route element={<ProtectedRoute><Shell /></ProtectedRoute>}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/pos" element={<ProtectedRoute permission="pos.create"><POS /></ProtectedRoute>} />
                  <Route path="/products" element={<ProtectedRoute permission="products.read"><Products /></ProtectedRoute>} />
                  <Route path="/product-images" element={<ProtectedRoute permission="products.write"><ProductImages /></ProtectedRoute>} />
                  <Route path="/stock" element={<ProtectedRoute permission="stock.read"><Stock /></ProtectedRoute>} />
                  <Route path="/suppliers" element={<ProtectedRoute permission="suppliers.read"><Suppliers /></ProtectedRoute>} />
                  <Route path="/customers" element={<ProtectedRoute permission="customers.read"><Customers /></ProtectedRoute>} />
                  <Route path="/sales" element={<ProtectedRoute permission="sales.read"><Sales /></ProtectedRoute>} />
                  <Route path="/shifts" element={<ProtectedRoute permission="shifts.read"><Shifts /></ProtectedRoute>} />
                  <Route path="/credit-report" element={<ProtectedRoute permission="reports.read"><CreditReport /></ProtectedRoute>} />
                  <Route path="/store-orders" element={<ProtectedRoute permission="sales.read"><StoreOrders /></ProtectedRoute>} />
                  <Route path="/reports" element={<ProtectedRoute permission="reports.read"><Reports /></ProtectedRoute>} />
                  <Route path="/branch-comparison" element={<ProtectedRoute permission="reports.read"><BranchComparison /></ProtectedRoute>} />
                  <Route path="/branches" element={<ProtectedRoute permission="branches.read"><Branches /></ProtectedRoute>} />
                  <Route path="/audit" element={<ProtectedRoute permission="audit.read"><AuditLogs /></ProtectedRoute>} />
                  <Route path="/users" element={<ProtectedRoute permission="users.read"><Users /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute permission="settings.read"><SettingsPage /></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </ToastProvider>
          </BranchProvider>
        </SettingsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
