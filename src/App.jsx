import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useCampus } from './context/CampusContext';
import Layout from './components/Layout';
import PageLoader from './components/PageLoader';

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CampusMap = lazy(() => import('./pages/CampusMap'));
const Timetable = lazy(() => import('./pages/Timetable'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Marks = lazy(() => import('./pages/Marks'));
const Assignments = lazy(() => import('./pages/Assignments'));
const Library = lazy(() => import('./pages/Library'));

function StudentOnly({ children }) {
  const { user } = useCampus();
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user } = useCampus();

  return (
    <Suspense fallback={<PageLoader label="Loading CampusOS Student Portal…" />}>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login />}
        />

        <Route
          element={
            <StudentOnly>
              <Layout />
            </StudentOnly>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/map" element={<CampusMap />} />
          <Route path="/timetable" element={<Timetable />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/marks" element={<Marks />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/library" element={<Library />} />
        </Route>

        <Route
          path="*"
          element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
        />
      </Routes>
    </Suspense>
  );
}
