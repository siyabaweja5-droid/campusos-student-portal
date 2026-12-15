import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  DEFAULT_GRADE_SCALE,
  calculateAcademicPerformance,
  calculateAttendanceStats,
} from '../utils/academicUtils';

const CampusContext = createContext(null);
const API = 'http://localhost:3001';
const RESOURCES = ['timetable', 'attendance', 'subjects', 'marks', 'assignments', 'library'];

const EMPTY_DATA = {
  timetable: [],
  attendance: [],
  subjects: [],
  marks: [],
  assignments: [],
  library: [],
};

const OFFLINE_FALLBACK = {
  timetable: [
    { id: 'tt1', day: 'Monday', startTime: '09:00', endTime: '10:00', subject: 'Front End Engineering-II', classroom: 'Turing Block · 204' },
    { id: 'tt2', day: 'Monday', startTime: '10:15', endTime: '11:15', subject: 'Database Management Systems', classroom: 'Newton Block · 108' },
    { id: 'tt3', day: 'Tuesday', startTime: '09:00', endTime: '10:00', subject: 'Discrete Mathematics', classroom: 'Newton Block · 201' },
    { id: 'tt4', day: 'Wednesday', startTime: '11:00', endTime: '12:00', subject: 'Java Programming', classroom: 'Turing Block · 206' },
  ],
  attendance: [
    { id: 'a1', subject: 'Front End Engineering-II', code: 'CS301', present: 18, total: 20 },
    { id: 'a2', subject: 'Database Management Systems', code: 'CS302', present: 14, total: 18 },
    { id: 'a3', subject: 'Java Programming', code: 'CS303', present: 16, total: 19 },
  ],
  subjects: [
    { id: 'sub1', name: 'Front End Engineering-II', credits: 4, isSample: true },
    { id: 'sub2', name: 'Database Management Systems', credits: 4, isSample: true },
    { id: 'sub3', name: 'Java Programming', credits: 3, isSample: true },
  ],
  marks: [
    { id: 'm1', subject: 'Front End Engineering-II', assessment: 'Mid Semester', maximum: 40, obtained: 35, credits: 4, isSample: true },
    { id: 'm2', subject: 'Database Management Systems', assessment: 'Mid Semester', maximum: 30, obtained: 25, credits: 4, isSample: true },
    { id: 'm3', subject: 'Java Programming', assessment: 'Practical Assessment', maximum: 25, obtained: 21, credits: 3, isSample: true },
  ],
  assignments: [
    { id: 'as1', title: 'React Lazy Loading & Hooks Lab', course: 'Front End Engineering-II', due: '2026-12-18', status: 'Pending', description: 'Implement route-level code splitting with React.lazy and Suspense.' },
    { id: 'as2', title: 'SQL Joins & Normalization Worksheet', course: 'Database Management Systems', due: '2026-12-20', status: 'Pending', description: 'Solve 3NF normalization and multi-table join queries.' },
  ],
  library: [
    {
      id: 'b1',
      title: 'Eloquent JavaScript (4th Edition)',
      author: 'Marijn Haverbeke',
      isbn: '978-1718504103',
      category: 'Web Development',
      branch: 'Central Library (Turing Plaza)',
      shelf: 'Rack CS-14 · Row 2',
      totalCopies: 8,
      availableCopies: 3,
      description: 'A modern introduction to JavaScript, DOM programming, and asynchronous workflows.',
      isSample: true,
    },
    {
      id: 'b2',
      title: 'Database System Concepts (7th Edition)',
      author: 'Abraham Silberschatz, Henry F. Korth',
      isbn: '978-0078022159',
      category: 'Databases',
      branch: 'Engineering Reference Wing',
      shelf: 'Rack DB-09 · Row 3',
      totalCopies: 10,
      availableCopies: 0,
      description: 'Comprehensive reference covering relational algebra, SQL, and transaction management.',
      isSample: true,
    },
  ],
};

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function CampusProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = readStoredJson('campusUser', null);
    return saved?.email && saved?.name ? saved : null;
  });

  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);
  const [apiError, setApiError] = useState('');

  const [gradeScale, setGradeScale] = useState(() => {
    const saved = readStoredJson('campusGradeScale', null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_GRADE_SCALE;
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem('campusUser', JSON.stringify(user));
    } else {
      localStorage.removeItem('campusUser');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('campusGradeScale', JSON.stringify(gradeScale));
  }, [gradeScale]);

  const reload = useCallback(async () => {
    setLoading(true);
    setApiError('');
    try {
      const pairs = await Promise.all(
        RESOURCES.map(async (key) => {
          const res = await fetch(`${API}/${key}`);
          if (!res.ok) throw new Error(`Failed to fetch ${key}`);
          return [key, await res.json()];
        })
      );
      setData(Object.fromEntries(pairs));
      setApiOnline(true);
    } catch {
      const cached = readStoredJson('campusOfflineData', null);
      setData(cached || OFFLINE_FALLBACK);
      setApiOnline(false);
      setApiError(
        'JSON Server is offline. Start it with "npm run api" to persist changes to db.json. Offline demo storage is active.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const syncOfflineCache = useCallback((nextData) => {
    localStorage.setItem('campusOfflineData', JSON.stringify(nextData));
  }, []);

  const login = useCallback((name, email) => {
    setUser({ name: name.trim(), email: email.trim().toLowerCase() });
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  const create = useCallback(
    async (resource, item) => {
      const row = {
        id: `${resource.slice(0, 3)}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...item,
      };

      if (apiOnline) {
        try {
          const res = await fetch(`${API}/${resource}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(row),
          });
          if (!res.ok) throw new Error('API create failed');
          const saved = await res.json();
          setData((prev) => ({
            ...prev,
            [resource]: [...(prev[resource] || []), saved],
          }));
          return { ok: true, data: saved };
        } catch (err) {
          setApiError(`Failed to save to JSON Server (${resource}).`);
          return { ok: false, error: err.message };
        }
      }

      setData((prev) => {
        const next = { ...prev, [resource]: [...(prev[resource] || []), row] };
        syncOfflineCache(next);
        return next;
      });
      return { ok: true, data: row };
    },
    [apiOnline, syncOfflineCache]
  );

  const update = useCallback(
    async (resource, id, patch) => {
      if (apiOnline) {
        try {
          const res = await fetch(`${API}/${resource}/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
          });
          if (!res.ok) throw new Error('API update failed');
          const updated = await res.json();
          setData((prev) => ({
            ...prev,
            [resource]: (prev[resource] || []).map((x) =>
              String(x.id) === String(id) ? updated : x
            ),
          }));
          return { ok: true, data: updated };
        } catch (err) {
          setApiError(`Failed to update ${resource} on JSON Server.`);
          return { ok: false, error: err.message };
        }
      }

      setData((prev) => {
        const next = {
          ...prev,
          [resource]: (prev[resource] || []).map((x) =>
            String(x.id) === String(id) ? { ...x, ...patch } : x
          ),
        };
        syncOfflineCache(next);
        return next;
      });
      return { ok: true };
    },
    [apiOnline, syncOfflineCache]
  );

  const remove = useCallback(
    async (resource, id) => {
      if (apiOnline) {
        try {
          const res = await fetch(`${API}/${resource}/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error('API delete failed');
          setData((prev) => ({
            ...prev,
            [resource]: (prev[resource] || []).filter((x) => String(x.id) !== String(id)),
          }));
          return { ok: true };
        } catch (err) {
          setApiError(`Failed to delete from ${resource} on JSON Server.`);
          return { ok: false, error: err.message };
        }
      }

      setData((prev) => {
        const next = {
          ...prev,
          [resource]: (prev[resource] || []).filter((x) => String(x.id) !== String(id)),
        };
        syncOfflineCache(next);
        return next;
      });
      return { ok: true };
    },
    [apiOnline, syncOfflineCache]
  );

  const resetGradeScale = useCallback(() => {
    setGradeScale(DEFAULT_GRADE_SCALE);
  }, []);

  const attendanceStats = useMemo(
    () => calculateAttendanceStats(data.attendance),
    [data.attendance]
  );

  const academicStats = useMemo(
    () => calculateAcademicPerformance(data.subjects, data.marks, gradeScale),
    [data.subjects, data.marks, gradeScale]
  );

  const value = useMemo(
    () => ({
      user,
      login,
      logout,
      data,
      loading,
      apiOnline,
      apiError,
      reload,
      create,
      update,
      remove,
      gradeScale,
      setGradeScale,
      resetGradeScale,
      attendanceStats,
      academicStats,
    }),
    [
      user,
      login,
      logout,
      data,
      loading,
      apiOnline,
      apiError,
      reload,
      create,
      update,
      remove,
      gradeScale,
      resetGradeScale,
      attendanceStats,
      academicStats,
    ]
  );

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

export function useCampus() {
  return useContext(CampusContext);
}
