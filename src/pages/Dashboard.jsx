import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCampus } from '../context/CampusContext';
import { getUpcomingClasses } from '../utils/academicUtils';
import QuoteCard from '../components/QuoteCard';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const {
    user,
    data,
    attendanceStats,
    academicStats,
    apiError,
    loading,
    reload,
  } = useCampus();

  const timetable = data.timetable || [];
  const assignments = data.assignments || [];

  const pendingAssignments = useMemo(
    () =>
      assignments
        .filter((a) => a.status !== 'Submitted')
        .sort((a, b) => String(a.due || '').localeCompare(String(b.due || ''))),
    [assignments]
  );

  const upcomingClasses = useMemo(
    () => getUpcomingClasses(timetable, 4),
    [timetable]
  );

  const totalUniqueSubjects = useMemo(() => {
    const names = new Set([
      ...(data.attendance || []).map((a) => String(a.subject || '').trim().toLowerCase()),
      ...(academicStats.subjectSummaries || []).map((s) => String(s.name || '').trim().toLowerCase()),
    ].filter(Boolean));
    return names.size;
  }, [data.attendance, academicStats.subjectSummaries]);

  const kpiCards = [
    {
      label: 'Overall Attendance',
      icon: '◷',
      value: `${attendanceStats.overallPercentage.toFixed(1)}%`,
      detail: `${attendanceStats.totalPresent}/${attendanceStats.totalClasses} classes attended`,
      to: '/attendance',
    },
    {
      label: 'Total Subjects',
      icon: '▤',
      value: totalUniqueSubjects,
      detail: `${academicStats.totalGradedCredits} graded credits`,
      to: '/marks',
    },
    {
      label: 'Total Classes',
      icon: '▦',
      value: timetable.length,
      detail: `${attendanceStats.totalClasses} sessions held`,
      to: '/timetable',
    },
    {
      label: 'GPA / SGPA',
      icon: '✦',
      value: academicStats.hasSufficientData ? academicStats.gpa.toFixed(2) : '—',
      detail: academicStats.hasSufficientData
        ? `${academicStats.totalAssessments} graded assessments`
        : 'Insufficient data',
      to: '/marks',
    },
    {
      label: 'Pending Assignments',
      icon: '✎',
      value: pendingAssignments.length,
      detail: `${assignments.length} total coursework items`,
      to: '/assignments',
    },
    {
      label: 'Upcoming Classes',
      icon: '⌖',
      value: upcomingClasses.length,
      detail: upcomingClasses[0]
        ? `Next: ${upcomingClasses[0].subject}`
        : 'No classes scheduled',
      to: '/timetable',
    },
  ];

  return (
    <div>
      <div className="welcome">
        <div>
          <span className="eyebrow">STUDENT OVERVIEW</span>
          <h1>
            {getGreeting()}, {user?.name?.split(' ')[0]} <span className="wave">✦</span>
          </h1>
          <p className="muted">
            Live academic summary synced across your timetable, attendance, marks, and coursework.
          </p>
        </div>
        <span className="role-badge">STUDENT PORTAL</span>
      </div>

      {apiError && (
        <div className="api-warning">
          <span>⚠ {apiError}</span>
          <button type="button" onClick={reload}>Retry</button>
        </div>
      )}

      {/* Dynamic Overview Cards */}
      <div className="stats overview-stats-grid">
        {kpiCards.map((card) => (
          <Link className="stat stat-link" to={card.to} key={card.label}>
            <div className="stat-label">
              {card.label} <span>{card.icon}</span>
            </div>
            <strong>{card.value}</strong>
            <small>{card.detail}</small>
          </Link>
        ))}
      </div>

      {/* Motivational Quote API Card */}
      <div style={{ marginBottom: 20 }}>
        <QuoteCard />
      </div>

      {/* Live Timetable & Pending Assignments */}
      <div className="bottom-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">TIMETABLE SYNC</span>
              <h3>Upcoming classes</h3>
            </div>
            <Link to="/timetable">Manage timetable ↗</Link>
          </div>

          {upcomingClasses.length === 0 ? (
            <p className="muted text-xs">
              No classes scheduled yet. Add classes in the Timetable section to see them here.
            </p>
          ) : (
            upcomingClasses.map((slot) => (
              <div className="bulletin upcoming-row" key={slot.id}>
                <span className="upcoming-when">{slot.whenLabel}</span>
                <div style={{ flex: 1 }}>
                  <b>{slot.subject}</b>
                  <p>
                    {slot.startTime} – {slot.endTime} · {slot.classroom}
                  </p>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">COURSEWORK SYNC</span>
              <h3>Pending assignments</h3>
            </div>
            <Link to="/assignments">View all ↗</Link>
          </div>

          {pendingAssignments.length === 0 ? (
            <p className="muted text-xs">All assignments are submitted.</p>
          ) : (
            pendingAssignments.slice(0, 4).map((item) => (
              <div className="bulletin upcoming-row" key={item.id}>
                <span className="bulletin-dot" />
                <div style={{ flex: 1 }}>
                  <b>{item.title}</b>
                  <p>
                    {item.course} · Due {item.due}
                  </p>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      {loading && <p className="muted text-xs" style={{ marginTop: 14 }}>Syncing campus data…</p>}
    </div>
  );
}
