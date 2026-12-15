import { useState, useMemo } from 'react';
import { useCampus } from '../context/CampusContext';
import ConfirmModal from '../components/ConfirmModal';

const EMPTY_RECORD_FORM = {
  subjectChoice: '',
  customSubject: '',
  assessment: '',
  maximum: '',
  obtained: '',
  credits: '4',
};

export default function Marks() {
  const {
    data,
    academicStats,
    gradeScale,
    setGradeScale,
    resetGradeScale,
    loading,
    apiError,
    create,
    update,
    remove,
  } = useCampus();

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [recordForm, setRecordForm] = useState(EMPTY_RECORD_FORM);
  const [recordError, setRecordError] = useState('');
  const [savingRecord, setSavingRecord] = useState(false);

  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ name: '', credits: '4' });
  const [subjectError, setSubjectError] = useState('');

  const [showScaleEditor, setShowScaleEditor] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const subjectsList = data.subjects || [];
  const marksList = data.marks || [];

  const existingSubjectNames = useMemo(
    () => academicStats.subjectSummaries.map((s) => s.name),
    [academicStats.subjectSummaries]
  );

  const hasAnySample = useMemo(
    () =>
      marksList.some((m) => m.isSample) || subjectsList.some((s) => s.isSample),
    [marksList, subjectsList]
  );

  const openAddRecord = (presetSubject = '') => {
    const matchedSub = academicStats.subjectSummaries.find(
      (s) => s.name.toLowerCase() === presetSubject.toLowerCase()
    );
    const defaultChoice = presetSubject
      ? presetSubject
      : existingSubjectNames[0] || '__new__';

    const matchedDefault = academicStats.subjectSummaries.find(
      (s) => s.name === defaultChoice
    );

    setEditingRecord(null);
    setRecordForm({
      subjectChoice: defaultChoice,
      customSubject: '',
      assessment: '',
      maximum: '',
      obtained: '',
      credits: String(matchedSub?.credits ?? matchedDefault?.credits ?? 4),
    });
    setRecordError('');
    setRecordModalOpen(true);
  };

  const openEditRecord = (record, subjectCredits) => {
    setEditingRecord(record);
    setRecordForm({
      subjectChoice: record.subject,
      customSubject: '',
      assessment: record.assessment,
      maximum: String(record.maximum),
      obtained: String(record.obtained),
      credits: String(record.credits ?? subjectCredits ?? 4),
    });
    setRecordError('');
    setRecordModalOpen(true);
  };

  const handleSubjectChoiceChange = (choice) => {
    const matched = academicStats.subjectSummaries.find((s) => s.name === choice);
    setRecordForm((prev) => ({
      ...prev,
      subjectChoice: choice,
      credits: matched ? String(matched.credits) : prev.credits,
    }));
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    setRecordError('');

    const subjectName =
      recordForm.subjectChoice === '__new__'
        ? recordForm.customSubject.trim()
        : recordForm.subjectChoice.trim();
    const assessment = recordForm.assessment.trim();
    const maximum = Number(recordForm.maximum);
    const obtained = Number(recordForm.obtained);
    const credits = Number(recordForm.credits);

    if (!subjectName) {
      setRecordError('Please enter or select a subject name.');
      return;
    }
    if (!assessment) {
      setRecordError('Please enter an assessment name.');
      return;
    }
    if (!Number.isFinite(maximum) || maximum <= 0) {
      setRecordError('Maximum marks must be greater than 0.');
      return;
    }
    if (!Number.isFinite(obtained) || obtained < 0 || obtained > maximum) {
      setRecordError('Obtained marks must be between 0 and maximum marks.');
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0) {
      setRecordError('Subject credits must be greater than 0.');
      return;
    }

    setSavingRecord(true);
    try {
      // Ensure subject exists or update credits if user edited credits
      const existingSub = subjectsList.find(
        (s) => s.name.toLowerCase() === subjectName.toLowerCase()
      );
      if (!existingSub) {
        const subRes = await create('subjects', {
          name: subjectName,
          credits,
          isSample: false,
        });
        if (!subRes.ok) throw new Error(subRes.error || 'Could not create subject');
      } else if (Number(existingSub.credits) !== credits) {
        await update('subjects', existingSub.id, { credits });
      }

      const payload = {
        subject: existingSub ? existingSub.name : subjectName,
        assessment,
        maximum,
        obtained,
        credits,
        isSample: false,
      };

      if (editingRecord) {
        const res = await update('marks', editingRecord.id, payload);
        if (!res.ok) throw new Error(res.error || 'Could not update record');
      } else {
        const res = await create('marks', payload);
        if (!res.ok) throw new Error(res.error || 'Could not add record');
      }

      setRecordModalOpen(false);
    } catch (err) {
      setRecordError(err.message || 'Failed to save assessment record.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    setSubjectError('');
    const name = subjectForm.name.trim();
    const credits = Number(subjectForm.credits);

    if (!name) {
      setSubjectError('Please enter a subject name.');
      return;
    }
    if (subjectsList.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      setSubjectError('This subject already exists.');
      return;
    }
    if (!Number.isFinite(credits) || credits <= 0) {
      setSubjectError('Credits must be greater than 0.');
      return;
    }

    const res = await create('subjects', { name, credits, isSample: false });
    if (res.ok) {
      setSubjectForm({ name: '', credits: '4' });
      setSubjectModalOpen(false);
    } else {
      setSubjectError(res.error || 'Failed to add subject.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    if (deleteTarget.kind === 'mark') {
      await remove('marks', deleteTarget.item.id);
    } else if (deleteTarget.kind === 'subject') {
      // Delete subject + all assessments under it
      const relatedMarks = marksList.filter(
        (m) => m.subject.toLowerCase() === deleteTarget.item.name.toLowerCase()
      );
      for (const m of relatedMarks) {
        await remove('marks', m.id);
      }
      if (!String(deleteTarget.item.id).startsWith('auto-')) {
        await remove('subjects', deleteTarget.item.id);
      }
    }
    setDeleting(false);
    setDeleteTarget(null);
  };

  const handleScaleChange = (index, field, rawVal) => {
    const val = Number(rawVal);
    if (Number.isNaN(val)) return;
    setGradeScale((prev) =>
      prev.map((tier, i) => (i === index ? { ...tier, [field]: val } : tier))
    );
  };

  return (
    <div>
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">ACADEMIC PERFORMANCE</span>
          <h1>Marks &amp; results</h1>
          <p className="muted">
            Add subjects and assessments to calculate subject-wise grades and your dynamic SGPA.
          </p>
        </div>
        <div className="action-row">
          <button
            type="button"
            className="outline"
            onClick={() => setShowScaleEditor((prev) => !prev)}
          >
            ⚙ Grade Scale
          </button>
          <button
            type="button"
            className="outline"
            onClick={() => {
              setSubjectError('');
              setSubjectModalOpen(true);
            }}
          >
            ＋ Add Subject
          </button>
          <button type="button" className="primary" onClick={() => openAddRecord()}>
            ＋ Add Record
          </button>
        </div>
      </div>

      {apiError && <div className="api-warning"><span>⚠ {apiError}</span></div>}

      {hasAnySample && (
        <div className="osm-status-banner">
          <span>
            ℹ Records badged <b>Sample data</b> are demonstration placeholders. Add, edit, or delete records to reflect your real marks.
          </span>
        </div>
      )}

      {/* Academic Performance Summary Cards */}
      <div className="stats">
        <div className="stat">
          <div className="stat-label">Total subjects <span>▤</span></div>
          <strong>{academicStats.totalSubjects}</strong>
          <small>{academicStats.totalGradedCredits} graded credits</small>
        </div>
        <div className="stat">
          <div className="stat-label">Total assessments <span>✎</span></div>
          <strong>{academicStats.totalAssessments}</strong>
          <small>Recorded evaluations</small>
        </div>
        <div className="stat">
          <div className="stat-label">Overall marks <span>%</span></div>
          <strong>
            {academicStats.overallPercentage !== null
              ? `${academicStats.overallPercentage.toFixed(1)}%`
              : '—'}
          </strong>
          <small>
            {academicStats.totalMaximum > 0
              ? `${academicStats.totalObtained} / ${academicStats.totalMaximum} marks`
              : 'No assessments recorded'}
          </small>
        </div>
        <div className="stat">
          <div className="stat-label">GPA / SGPA <span>✦</span></div>
          <strong>
            {academicStats.hasSufficientData ? academicStats.gpa.toFixed(2) : '—'}
          </strong>
          <small>
            {academicStats.hasSufficientData
              ? 'Out of 10.00 (credit-weighted)'
              : 'Insufficient data for GPA'}
          </small>
        </div>
      </div>

      {/* Configurable Grade-Point Scale */}
      {showScaleEditor && (
        <section className="panel mb-panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">CONFIGURABLE SCALE</span>
              <h3>Grade-point scale</h3>
            </div>
            <button type="button" className="small-action" onClick={resetGradeScale}>
              Reset default (10-pt)
            </button>
          </div>
          <div className="grade-scale-grid">
            {gradeScale.map((tier, index) => (
              <div className="grade-tier-card" key={tier.grade}>
                <div className="grade-tier-letter">{tier.grade}</div>
                <label className="text-xs muted">
                  Min %
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="table-input"
                    value={tier.minPercent}
                    onChange={(e) => handleScaleChange(index, 'minPercent', e.target.value)}
                  />
                </label>
                <label className="text-xs muted">
                  Points
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.5"
                    className="table-input"
                    value={tier.points}
                    onChange={(e) => handleScaleChange(index, 'points', e.target.value)}
                  />
                </label>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subject-wise Marks & Assessments */}
      {loading ? (
        <div className="panel empty">Loading academic performance…</div>
      ) : academicStats.subjectSummaries.length === 0 ? (
        <div className="panel empty">
          No subjects or assessment records yet. Click <b>＋ Add Record</b> to add your first mark.
        </div>
      ) : (
        <div className="stack-gap">
          {academicStats.subjectSummaries.map((sub) => (
            <section className="panel" key={sub.name}>
              <div className="subject-card-head">
                <div>
                  <div className="action-row">
                    <h3>{sub.name}</h3>
                    <span className="pill">{sub.credits} Credits</span>
                    {sub.isSample && <span className="sample-pill">Sample data</span>}
                  </div>
                  <p className="muted text-xs" style={{ marginTop: 4 }}>
                    {sub.hasAssessments
                      ? `${sub.obtained} / ${sub.maximum} marks (${sub.percentage.toFixed(1)}%) · Grade ${sub.grade} (${sub.gradePoints} pts)`
                      : 'No assessments added yet for this subject'}
                  </p>
                </div>

                <div className="action-row">
                  <button
                    type="button"
                    className="small-action"
                    onClick={() => openAddRecord(sub.name)}
                  >
                    ＋ Add assessment
                  </button>
                  <button
                    type="button"
                    className="danger-pill-btn"
                    onClick={() => setDeleteTarget({ kind: 'subject', item: sub })}
                  >
                    Remove subject
                  </button>
                </div>
              </div>

              {sub.assessments.length > 0 && (
                <div className="table-wrap" style={{ marginTop: 12 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>ASSESSMENT</th>
                        <th>OBTAINED</th>
                        <th>MAXIMUM</th>
                        <th>PERCENTAGE</th>
                        <th>TAG</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sub.assessments.map((rec) => {
                        const pct = rec.maximum > 0 ? (rec.obtained / rec.maximum) * 100 : 0;
                        return (
                          <tr key={rec.id}>
                            <td><b>{rec.assessment}</b></td>
                            <td>{rec.obtained}</td>
                            <td>{rec.maximum}</td>
                            <td>{pct.toFixed(1)}%</td>
                            <td>
                              {rec.isSample ? (
                                <span className="sample-pill">Sample data</span>
                              ) : (
                                <span className="status-pill">Student entry</span>
                              )}
                            </td>
                            <td>
                              <div className="action-row">
                                <button
                                  type="button"
                                  className="small-action"
                                  onClick={() => openEditRecord(rec, sub.credits)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="danger-pill-btn"
                                  onClick={() => setDeleteTarget({ kind: 'mark', item: rec })}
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
            </section>
          ))}
        </div>
      )}

      {/* Add / Edit Record Modal */}
      {recordModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
          <form className="modal" onSubmit={handleSaveRecord}>
            <div className="modal-head">
              <h3 id="record-modal-title">
                {editingRecord ? 'Edit assessment record' : 'Add assessment record'}
              </h3>
              <button type="button" onClick={() => setRecordModalOpen(false)}>×</button>
            </div>

            <label className="form-field">
              Subject Name
              <select
                value={recordForm.subjectChoice}
                onChange={(e) => handleSubjectChoiceChange(e.target.value)}
              >
                {existingSubjectNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
                <option value="__new__">＋ Enter new subject…</option>
              </select>
            </label>

            {recordForm.subjectChoice === '__new__' && (
              <label className="form-field">
                New Subject Name
                <input
                  type="text"
                  placeholder="e.g. Computer Networks"
                  value={recordForm.customSubject}
                  onChange={(e) =>
                    setRecordForm((prev) => ({ ...prev, customSubject: e.target.value }))
                  }
                  required
                />
              </label>
            )}

            <label className="form-field">
              Assessment Name
              <input
                type="text"
                placeholder="e.g. Mid Semester / Quiz 1"
                value={recordForm.assessment}
                onChange={(e) =>
                  setRecordForm((prev) => ({ ...prev, assessment: e.target.value }))
                }
                required
              />
            </label>

            <div className="form-grid-3">
              <label className="form-field">
                Maximum Marks
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={recordForm.maximum}
                  onChange={(e) =>
                    setRecordForm((prev) => ({ ...prev, maximum: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-field">
                Obtained Marks
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={recordForm.obtained}
                  onChange={(e) =>
                    setRecordForm((prev) => ({ ...prev, obtained: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-field">
                Subject Credits
                <input
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={recordForm.credits}
                  onChange={(e) =>
                    setRecordForm((prev) => ({ ...prev, credits: e.target.value }))
                  }
                  required
                />
              </label>
            </div>

            {recordError && <p className="error" role="alert">{recordError}</p>}

            <div className="confirm-actions">
              <button
                type="button"
                className="outline"
                onClick={() => setRecordModalOpen(false)}
                disabled={savingRecord}
              >
                Cancel
              </button>
              <button type="submit" className="primary" disabled={savingRecord}>
                {savingRecord ? 'Saving…' : editingRecord ? 'Update record' : 'Save record'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Subject Modal */}
      {subjectModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="subject-modal-title">
          <form className="modal" onSubmit={handleAddSubject}>
            <div className="modal-head">
              <h3 id="subject-modal-title">Add new subject</h3>
              <button type="button" onClick={() => setSubjectModalOpen(false)}>×</button>
            </div>
            <label className="form-field">
              Subject Name
              <input
                type="text"
                placeholder="e.g. Operating Systems"
                value={subjectForm.name}
                onChange={(e) => setSubjectForm((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </label>
            <label className="form-field">
              Credits
              <input
                type="number"
                min="0.5"
                max="10"
                step="0.5"
                value={subjectForm.credits}
                onChange={(e) => setSubjectForm((prev) => ({ ...prev, credits: e.target.value }))}
                required
              />
            </label>
            {subjectError && <p className="error" role="alert">{subjectError}</p>}
            <button type="submit" className="primary full">Add subject</button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'subject' ? 'Remove subject & records' : 'Delete assessment record'}
        message={
          deleteTarget?.kind === 'subject'
            ? `Delete "${deleteTarget.item.name}" and all ${deleteTarget.item.assessments.length} assessment(s) under it?`
            : deleteTarget?.item
              ? `Delete "${deleteTarget.item.assessment}" (${deleteTarget.item.obtained}/${deleteTarget.item.maximum}) from ${deleteTarget.item.subject}?`
              : ''
        }
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
