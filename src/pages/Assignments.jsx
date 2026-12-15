import { useState, useMemo } from 'react';
import { useCampus } from '../context/CampusContext';
import ConfirmModal from '../components/ConfirmModal';

const STATUS_TABS = ['All', 'Pending', 'Submitted'];

export default function Assignments() {
  const { data, loading, apiError, create, update, remove } = useCampus();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', course: '', due: '', description: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const assignments = data.assignments || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assignments.filter((item) => {
      const matchesTab =
        tab === 'All' || String(item.status || 'Pending').toLowerCase() === tab.toLowerCase();
      if (!matchesTab) return false;
      if (!q) return true;
      return (
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.course || '').toLowerCase().includes(q) ||
        String(item.description || '').toLowerCase().includes(q)
      );
    });
  }, [assignments, query, tab]);

  const pendingCount = useMemo(
    () => assignments.filter((a) => a.status !== 'Submitted').length,
    [assignments]
  );

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.course.trim() || !form.due) {
      setFormError('Title, course, and due date are required.');
      return;
    }

    setSaving(true);
    const res = await create('assignments', {
      title: form.title.trim(),
      course: form.course.trim(),
      due: form.due,
      description: form.description.trim() || 'Coursework submission',
      status: 'Pending',
    });
    setSaving(false);

    if (res.ok) {
      setForm({ title: '', course: '', due: '', description: '' });
      setModalOpen(false);
    } else {
      setFormError(res.error || 'Could not save assignment.');
    }
  };

  const toggleStatus = async (item) => {
    const nextStatus = item.status === 'Submitted' ? 'Pending' : 'Submitted';
    await update('assignments', item.id, { status: nextStatus });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    await remove('assignments', deleteTarget.id);
    setSaving(false);
    setDeleteTarget(null);
  };

  return (
    <div>
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">COURSEWORK</span>
          <h1>Assignments</h1>
          <p className="muted">
            {pendingCount} pending · {assignments.length - pendingCount} submitted
          </p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setFormError('');
            setModalOpen(true);
          }}
        >
          ＋ Add Assignment
        </button>
      </div>

      {apiError && <div className="api-warning"><span>⚠ {apiError}</span></div>}

      <div className="toolbar">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search assignments by title or course…"
        />
        <span className="result-count">{filtered.length} records</span>
      </div>

      <div className="filter-tabs">
        {STATUS_TABS.map((status) => (
          <button
            key={status}
            type="button"
            className={tab === status ? 'selected' : ''}
            onClick={() => setTab(status)}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="panel empty">Loading assignments…</div>
      ) : filtered.length === 0 ? (
        <div className="panel empty">No assignments match your filter.</div>
      ) : (
        <div className="record-grid">
          {filtered.map((item) => {
            const isSubmitted = item.status === 'Submitted';
            return (
              <article className="record-card" key={item.id}>
                <div className="record-top">
                  <span className="record-tag">{item.course}</span>
                  <span className={`status-pill ${isSubmitted ? '' : 'warn'}`}>
                    {item.status || 'Pending'}
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description || 'Coursework assignment'}</p>
                <div className="record-foot">
                  <span>Due: {item.due}</span>
                  <div className="action-row">
                    <button
                      type="button"
                      className="small-action"
                      onClick={() => toggleStatus(item)}
                    >
                      {isSubmitted ? 'Reopen' : 'Mark submitted ✓'}
                    </button>
                    <button
                      type="button"
                      className="danger-pill-btn"
                      onClick={() => setDeleteTarget(item)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assign-modal-title">
          <form className="modal" onSubmit={handleAdd}>
            <div className="modal-head">
              <h3 id="assign-modal-title">Add assignment</h3>
              <button type="button" onClick={() => setModalOpen(false)}>×</button>
            </div>
            <label className="form-field">
              Assignment Title
              <input
                type="text"
                placeholder="e.g. REST API Integration Lab"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              Course / Subject
              <input
                type="text"
                placeholder="e.g. Front End Engineering-II"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              Due Date
              <input
                type="date"
                value={form.due}
                onChange={(e) => setForm({ ...form, due: e.target.value })}
                required
              />
            </label>
            <label className="form-field">
              Description (optional)
              <input
                type="text"
                placeholder="Brief details or deliverables"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            {formError && <p className="error" role="alert">{formError}</p>}
            <button type="submit" className="primary full" disabled={saving}>
              {saving ? 'Saving…' : 'Save assignment'}
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete assignment"
        message={deleteTarget ? `Remove "${deleteTarget.title}" from assignments?` : ''}
        busy={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
