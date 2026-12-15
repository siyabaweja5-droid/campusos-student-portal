import { Suspense } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useCampus } from '../context/CampusContext';
import PageLoader from './PageLoader';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: '⌂' },
  { to: '/map', label: 'Campus map', icon: '⌖' },
  { to: '/timetable', label: 'Timetable', icon: '▦' },
  { to: '/attendance', label: 'Attendance', icon: '◷' },
  { to: '/marks', label: 'Marks & results', icon: '▤' },
  { to: '/assignments', label: 'Assignments', icon: '✎' },
  { to: '/library', label: 'Library', icon: '▣' },
];

export default function Layout() {
  const { user, logout, apiOnline } = useCampus();
  const navigate = useNavigate();
  const location = useLocation();
  const initial = user?.name?.[0]?.toUpperCase() || 'S';

  const currentNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">C</span>
          <span>
            Campus<span className="brand-light">OS</span>
            <small>STUDENT PORTAL</small>
          </span>
        </div>

        <div className="nav-caption">STUDENT WORKSPACE</div>
        <nav aria-label="Student portal navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="avatar">{initial}</div>
          <div className="user-meta">
            <b>{user?.name}</b>
            <small>Student account</small>
          </div>
          <button
            type="button"
            className="logout"
            title="Log out"
            aria-label="Log out"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            ↗
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="muted">CampusOS</span>
            <span className="slash">/</span>
            <b>{currentNav ? currentNav.label : 'Student workspace'}</b>
          </div>
          <div className="top-right">
            <span className={`live-dot ${apiOnline ? '' : 'offline'}`} aria-hidden="true" />
            <span>{apiOnline ? 'API connected' : 'Offline demo'}</span>
            <span className="top-avatar" title={user?.email}>
              {initial}
            </span>
          </div>
        </header>

        <div className="page">
          <Suspense fallback={<PageLoader label="Loading section…" />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
