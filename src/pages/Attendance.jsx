import { useState, useRef } from 'react';
import { useCampus } from '../context/CampusContext';
import ConfirmModal from '../components/ConfirmModal';

export default function Attendance() {
  const { data, attendanceStats, loading, apiError, create, update, remove } = useCampus();
  const [busyId, setBusyId] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSubject, setNewSubject] = useState({ subject: '', code: '', present: '0', total: '0' });
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const cooldownRef = useRef({});

  const records = data.attendance || [];

  const markAttendance = async (item, type) => {
    const now = Date.now();
    if (busyId === item.id || (cooldownRef.current[item.id] && now - cooldownRef.current[item.id] < 900)) {
      return;
    }

    cooldownRef.current[item.id] = now;
    setBusyId(item.id);

    const prevPresent = Math.max(0, Number(item.present) || 0);
    const prevTotal = Math.max(prevPresent, Number(item.total) || 0);

    const nextPresent = type === 'present' ? prevPresent + 1 : prevPresent;
    const nextTotal = prevTotal + 1;

    const res = await update('attendance', item.id, {
      present: nextPresent,
      total: nextTotal,
    });

    setBusyId(null);

    if (res.ok) {
      setLastAction({
        id: item.id,
        subject: item.subject,
        type,
        prevPresent,
        prevTotal,
        nextPresent,
        nextTotal,
      });
    }
  };

  const handleUndo = async () => {
    if (!lastAction || busyId) return;
    setBusyId(lastAction.id);
    const res = await update('attendance', lastAction.id, {
      present: lastAction.prevPresent,
      total: lastAction.prevTotal,
    });
    setBusyId(null);
    if (res.ok) {
      setLastAction(null);
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    setFormError('');
    const subjectName = newSubject.subject.trim();
    const presentNum = Number(newSubject.present);
    const totalNum = Number(newSubject.total);

    if (!subjectName) {
      setFormError('Please enter a subject name.');
      return;
    }
    if (records.some((r) => r.subject.toLowerCase() === subjectName.toLowerCase())) {
      setFormError('This subject is already being tracked in Attendance.');
      return;
    }
    if (Number.isNaN(presentNum) || Number.isNaN(totalNum) || presentNum < 0 || totalNum < 0) {
      setFormError('Class counts must be zero or positive numbers.');
      return;
    }
    if (presentNum > totalNum) {
      setFormError('Present classes cannot exceed total classes held.');
      return;
    }

    const res = await create('attendance', {
      subject: subjectName,
      code: newSubject.code.trim().toUpperCase(),
      present: presentNum,
      total: totalNum,
    });

    if (res.ok) {
      setNewSubject({ subject: '', code: '', present: '0', total: '0' });
      setShowAddForm(false);
    } else {
      setFormError(res.error || 'Could not add subject.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    await remove('attendance', deleteTarget.id);
    if (lastAction?.id === deleteTarget.id) {
      setLastAction(null);
    }
    setBusyId(null);
    setDeleteTarget(null);
  };

  return (
    <div>
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">DYNAMIC ATTENDANCE TRACKER</span>
          <h1>Attendance</h1>
          <p className="muted">
            Mark Present or Absent per subject. Percentages and overall attendance recalculate instantly.
          </p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setFormError('');
            setShowAddForm((prev) => !prev);
          }}
        >
          {showAddForm ? 'Close form' : '＋ Add Subject'}
        </button>
      </div>

      {apiError && <div className="api-warning"><span>⚠ {apiError}</span></div>}

      {/* Top dynamic statistics */}
      <div className="stats">
        <div className="stat">
          <div className="stat-label">Overall attendance <span>◷</span></div>
          <strong>{attendanceStats.overallPercentage.toFixed(1)}%</strong>
          <small>{attendanceStats.totalSubjects} tracked subjects</small>
        </div>
        <div className="stat">
          <div className="stat-label">Total present classes <span>✓</span></div>
          <strong>{attendanceStats.totalPresent}</strong>
          <small>Attended lectures</small>
        </div>
        <div className="stat">
          <div className="stat-label">Total absent classes <span>×</span></div>
          <strong>{attendanceStats.totalAbsent}</strong>
          <small>Missed lectures</small>
        </div>
        <div className="stat">
          <div className="stat-label">Total classes held <span>▤</span></div>
          <strong>{attendanceStats.totalClasses}</strong>
          <small>Combined sessions</small>
        </div>
      </div>

      {/* Confirmation + Undo Banner */}
      {lastAction && (
        <div className="attendance-undo-bar" role="status">
          <div>
            <strong>
              Marked {lastAction.type === 'present' ? 'PRESENT' : 'ABSENT'}
            </strong>{' '}
            for <b>{lastAction.subject}</b> ({lastAction.nextPresent}/{lastAction.nextTotal} classes).
          </div>
          <div className="action-row">
            <button
              type="button"
              className="small-action"
              onClick={handleUndo}
              disabled={busyId === lastAction.id}
            >
              ↶ Undo update
            </button>
            <button
              type="button"
              className="outline"
              onClick={() => setLastAction(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Add Subject Form */}
      {showAddForm && (
        <form className="panel mb-panel" onSubmit={handleAddSubject}>
          <div className="panel-head">
            <div>
              <span className="eyebrow">NEW SUBJECT</span>
              <h3>Track subject attendance</h3>
            </div>
          </div>
          <div className="form-grid-4">
            <label className="form-field">
              Subject Name
              <input
                type="text"
                placeholder="e.g. Operating Systems"
                value={newSubject.subject}
                onChange={(e) => setNewSubject({ ...newSubject, subject: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              Course Code (optional)
              <input
                type="text"
                placeholder="e.g. CS304"
                value={newSubject.code}
                onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
              />
            </label>
            <label className="form-field">
              Present Classes
              <input
                type="number"
                min="0"
                value={newSubject.present}
                onChange={(e) => setNewSubject({ ...newSubject, present: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              Total Classes Held
              <input
                type="number"
                min="0"
                value={newSubject.total}
                onChange={(e) => setNewSubject({ ...newSubject, total: e.target.value })}
                required
              />
            </label>
          </div>
          <div className="form-footer-row">
            {formError ? <p className="error" role="alert">{formError}</p> : <span />}
            <button type="submit" className="primary">Save Subject</button>
          </div>
        </form>
      )}

      {/* Subject Attendance Table / Cards */}
      <div className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">SUBJECT BREAKDOWN</span>
            <h3>Subject-wise attendance</h3>
          </div>
          <span className="pill">Target ≥ 75%</span>
        </div>

        {loading ? (
          <div className="empty">Loading attendance records…</div>
        ) : records.length === 0 ? (
          <div className="empty">No subjects added yet. Click “＋ Add Subject” to start tracking attendance.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SUBJECT</th>
                  <th>PRESENT</th>
                  <th>ABSENT</th>
                  <th>TOTAL</th>
                  <th>ATTENDANCE %</th>
                  <th>MARK ATTENDANCE</th>
                </tr>
              </thead>
              <tbody>
                {records.map((item) => {
                  const present = Math.max(0, Number(item.present) || 0);
                  const total = Math.max(present, Number(item.total) || 0);
                  const absent = Math.max(0, total - present);
                  const pct = total > 0 ? (present / total) * 100 : 0;
                  const isLow = total > 0 && pct < 75;
                  const isBusy = busyId === item.id;

                  return (
                    <tr key={item.id}>
                      <td>
                        <b>{item.subject}</b>
                        {item.code && <div className="muted text-xs">{item.code}</div>}
                      </td>
                      <td>{present}</td>
                      <td>{absent}</td>
                      <td>{total}</td>
                      <td>
                        <div className="att-pct-cell">
                          <span className={`status-pill ${isLow ? 'warn' : ''}`}>
                            {pct.toFixed(1)}%
                          </span>
                          <div className="att-mini-bar">
                            <div
                              className="att-mini-fill"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                background: isLow ? '#d97706' : '#16a34a',
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn-present"
                            disabled={isBusy}
                            onClick={() => markAttendance(item, 'present')}
                          >
                            {isBusy ? '…' : '✓ Present'}
                          </button>
                          <button
                            type="button"
                            className="btn-absent"
                            disabled={isBusy}
                            onClick={() => markAttendance(item, 'absent')}
                          >
                            {isBusy ? '…' : '× Absent'}
                          </button>
                          <button
                            type="button"
                            className="danger-pill-btn"
                            title={`Remove ${item.subject}`}
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete subject attendance"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.subject}" and all of its attendance counts?`
            : ''
        }
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
