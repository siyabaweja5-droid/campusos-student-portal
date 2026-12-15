import { useState, useMemo } from 'react';
import { useCampus } from '../context/CampusContext';
import { DAYS_OF_WEEK } from '../utils/academicUtils';

const EMPTY_NEW_CLASS = {
  day: 'Monday',
  startTime: '09:00',
  endTime: '10:00',
  subject: '',
  classroom: '',
};

export default function Timetable() {
  const { data, loading, apiError, create, update, remove } = useCampus();
  const [selectedDay, setSelectedDay] = useState('All');
  const [isEditing, setIsEditing] = useState(false);
  const [draftRows, setDraftRows] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);
  const [newClass, setNewClass] = useState(EMPTY_NEW_CLASS);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const timetable = data.timetable || [];

  const groupedByDay = useMemo(() => {
    const days = selectedDay === 'All' ? DAYS_OF_WEEK : [selectedDay];
    return days
      .map((day) => ({
        day,
        classes: timetable
          .filter((item) => item.day === day)
          .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || ''))),
      }))
      .filter((group) => selectedDay !== 'All' || group.classes.length > 0);
  }, [timetable, selectedDay]);

  const startEditing = () => {
    setDraftRows(timetable.map((item) => ({ ...item })));
    setRemovedIds([]);
    setNewClass(EMPTY_NEW_CLASS);
    setFormError('');
    setFeedback('');
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setDraftRows([]);
    setRemovedIds([]);
    setFormError('');
  };

  const handleRowChange = (id, field, value) => {
    setFormError('');
    setDraftRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveDraftRow = (row) => {
    setDraftRows((prev) => prev.filter((item) => item.id !== row.id));
    if (!row._isNew) {
      setRemovedIds((prev) => [...prev, row.id]);
    }
  };

  const handleAddDraftClass = (e) => {
    e.preventDefault();
    setFormError('');
    const subject = newClass.subject.trim();
    const classroom = newClass.classroom.trim();

    if (!subject) {
      setFormError('Please enter a subject name before adding a class.');
      return;
    }
    if (!classroom) {
      setFormError('Please enter a classroom or lab location.');
      return;
    }
    if (!newClass.startTime || !newClass.endTime || newClass.endTime <= newClass.startTime) {
      setFormError('End time must be later than start time.');
      return;
    }

    const tempRow = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      day: newClass.day,
      startTime: newClass.startTime,
      endTime: newClass.endTime,
      subject,
      classroom,
      _isNew: true,
    };

    setDraftRows((prev) => [...prev, tempRow]);
    setNewClass((prev) => ({ ...EMPTY_NEW_CLASS, day: prev.day }));
  };

  const handleSave = async () => {
    setFormError('');
    for (const row of draftRows) {
      if (!String(row.subject || '').trim() || !String(row.classroom || '').trim()) {
        setFormError('Every class must have a subject name and classroom.');
        return;
      }
      if (!row.startTime || !row.endTime || row.endTime <= row.startTime) {
        setFormError(`Invalid time range for ${row.subject || 'a class'} (${row.day}).`);
        return;
      }
    }

    setSaving(true);
    try {
      for (const id of removedIds) {
        const res = await remove('timetable', id);
        if (!res.ok) throw new Error(res.error || 'Delete failed');
      }

      const originalMap = new Map(timetable.map((item) => [item.id, item]));
      for (const row of draftRows) {
        const payload = {
          day: row.day,
          startTime: row.startTime,
          endTime: row.endTime,
          subject: row.subject.trim(),
          classroom: row.classroom.trim(),
        };

        if (row._isNew) {
          const res = await create('timetable', payload);
          if (!res.ok) throw new Error(res.error || 'Create failed');
        } else {
          const orig = originalMap.get(row.id);
          const changed =
            !orig ||
            orig.day !== payload.day ||
            orig.startTime !== payload.startTime ||
            orig.endTime !== payload.endTime ||
            orig.subject !== payload.subject ||
            orig.classroom !== payload.classroom;

          if (changed) {
            const res = await update('timetable', row.id, payload);
            if (!res.ok) throw new Error(res.error || 'Update failed');
          }
        }
      }

      setIsEditing(false);
      setDraftRows([]);
      setRemovedIds([]);
      setFeedback('Timetable changes saved.');
    } catch (err) {
      setFormError(err.message || 'Could not save timetable changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">ACADEMIC SCHEDULE</span>
          <h1>Timetable</h1>
          <p className="muted">Manage your weekly subjects, time slots, and classrooms.</p>
        </div>
        <div className="action-row">
          {!isEditing ? (
            <button type="button" className="primary" onClick={startEditing} disabled={loading}>
              ✎ Edit Timetable
            </button>
          ) : (
            <>
              <button type="button" className="outline" onClick={handleCancel} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : 'Save Timetable'}
              </button>
            </>
          )}
        </div>
      </div>

      {apiError && <div className="api-warning"><span>⚠ {apiError}</span></div>}
      {feedback && !isEditing && (
        <div className="osm-status-banner">
          <span>✓ {feedback}</span>
          <button type="button" onClick={() => setFeedback('')}>Dismiss</button>
        </div>
      )}

      {isEditing ? (
        <div className="stack-gap">
          <form className="panel" onSubmit={handleAddDraftClass}>
            <div className="panel-head">
              <div>
                <span className="eyebrow">NEW ENTRY</span>
                <h3>Add new class or subject</h3>
              </div>
            </div>

            <div className="form-grid-5">
              <label className="form-field">
                Day
                <select
                  value={newClass.day}
                  onChange={(e) => setNewClass({ ...newClass, day: e.target.value })}
                >
                  {DAYS_OF_WEEK.map((day) => (
                    <option key={day} value={day}>{day}</option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                Start time
                <input
                  type="time"
                  value={newClass.startTime}
                  onChange={(e) => setNewClass({ ...newClass, startTime: e.target.value })}
                  required
                />
              </label>

              <label className="form-field">
                End time
                <input
                  type="time"
                  value={newClass.endTime}
                  onChange={(e) => setNewClass({ ...newClass, endTime: e.target.value })}
                  required
                />
              </label>

              <label className="form-field">
                Subject
                <input
                  type="text"
                  placeholder="e.g. Operating Systems"
                  value={newClass.subject}
                  onChange={(e) => setNewClass({ ...newClass, subject: e.target.value })}
                />
              </label>

              <label className="form-field">
                Classroom
                <input
                  type="text"
                  placeholder="e.g. Turing Block · 205"
                  value={newClass.classroom}
                  onChange={(e) => setNewClass({ ...newClass, classroom: e.target.value })}
                />
              </label>
            </div>

            <div className="form-footer-row">
              {formError ? <p className="error" role="alert">{formError}</p> : <span className="muted text-xs">Add as many classes as needed, then click Save Timetable.</span>}
              <button type="submit" className="small-action">
                ＋ Add class
              </button>
            </div>
          </form>

          <div className="panel">
            <div className="panel-head">
              <div>
                <span className="eyebrow">EDIT SCHEDULE</span>
                <h3>Scheduled classes ({draftRows.length})</h3>
              </div>
            </div>

            {draftRows.length === 0 ? (
              <div className="empty">No classes in draft. Add a class above or click Cancel.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>DAY</th>
                      <th>START</th>
                      <th>END</th>
                      <th>SUBJECT</th>
                      <th>CLASSROOM</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftRows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <select
                            className="table-input"
                            aria-label="Day"
                            value={row.day}
                            onChange={(e) => handleRowChange(row.id, 'day', e.target.value)}
                          >
                            {DAYS_OF_WEEK.map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            className="table-input"
                            type="time"
                            aria-label="Start time"
                            value={row.startTime}
                            onChange={(e) => handleRowChange(row.id, 'startTime', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="table-input"
                            type="time"
                            aria-label="End time"
                            value={row.endTime}
                            onChange={(e) => handleRowChange(row.id, 'endTime', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="table-input"
                            type="text"
                            aria-label="Subject"
                            value={row.subject}
                            onChange={(e) => handleRowChange(row.id, 'subject', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="table-input"
                            type="text"
                            aria-label="Classroom"
                            value={row.classroom}
                            onChange={(e) => handleRowChange(row.id, 'classroom', e.target.value)}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="danger-pill-btn"
                            onClick={() => handleRemoveDraftRow(row)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="filter-tabs">
            {['All', ...DAYS_OF_WEEK].map((day) => (
              <button
                key={day}
                type="button"
                className={selectedDay === day ? 'selected' : ''}
                onClick={() => setSelectedDay(day)}
              >
                {day}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="panel empty">Loading timetable…</div>
          ) : groupedByDay.length === 0 ? (
            <div className="panel empty">
              No classes scheduled{selectedDay !== 'All' ? ` for ${selectedDay}` : ''}. Click <b>Edit Timetable</b> to add classes.
            </div>
          ) : (
            <div className="timetable-grid">
              {groupedByDay.map((group) => (
                <section className="panel" key={group.day}>
                  <div className="panel-head">
                    <div>
                      <span className="eyebrow">{group.day.toUpperCase()}</span>
                      <h3>{group.classes.length} {group.classes.length === 1 ? 'class' : 'classes'}</h3>
                    </div>
                  </div>
                  {group.classes.length === 0 ? (
                    <p className="muted text-xs">No classes on {group.day}.</p>
                  ) : (
                    <div className="slot-list">
                      {group.classes.map((slot) => (
                        <div className="slot-card" key={slot.id}>
                          <div className="slot-time">
                            {slot.startTime} – {slot.endTime}
                          </div>
                          <div className="slot-subject">{slot.subject}</div>
                          <div className="slot-room">⌖ {slot.classroom}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
