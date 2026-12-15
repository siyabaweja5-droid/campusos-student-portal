import { useState, useMemo } from 'react';
import { useCampus } from '../context/CampusContext';

const AVAILABILITY_FILTERS = ['All', 'Available', 'Unavailable'];

export default function Library() {
  const { data, loading, apiError } = useCampus();
  const [query, setQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [selectedBook, setSelectedBook] = useState(null);

  const books = data.library || [];

  const branches = useMemo(() => {
    const unique = Array.from(new Set(books.map((b) => b.branch).filter(Boolean)));
    return ['All', ...unique];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((book) => {
      const availableCopies = Math.max(0, Number(book.availableCopies) || 0);
      const isAvailable = availableCopies > 0;

      if (availabilityFilter === 'Available' && !isAvailable) return false;
      if (availabilityFilter === 'Unavailable' && isAvailable) return false;
      if (branchFilter !== 'All' && book.branch !== branchFilter) return false;

      if (!q) return true;
      return (
        String(book.title || '').toLowerCase().includes(q) ||
        String(book.author || '').toLowerCase().includes(q) ||
        String(book.category || '').toLowerCase().includes(q) ||
        String(book.isbn || '').toLowerCase().includes(q)
      );
    });
  }, [books, query, availabilityFilter, branchFilter]);

  const stats = useMemo(() => {
    const totalBooks = books.length;
    const totalCopies = books.reduce((s, b) => s + (Number(b.totalCopies) || 0), 0);
    const availableCopies = books.reduce((s, b) => s + Math.max(0, Number(b.availableCopies) || 0), 0);
    const availableTitles = books.filter((b) => (Number(b.availableCopies) || 0) > 0).length;
    return { totalBooks, totalCopies, availableCopies, availableTitles };
  }, [books]);

  return (
    <div>
      <div className="welcome module-welcome">
        <div>
          <span className="eyebrow">DIGITAL CATALOG · DEMONSTRATION DATA</span>
          <h1>Library</h1>
          <p className="muted">
            Browse books, shelf locations, branch availability, and copy counts.
          </p>
        </div>
        <span className="sample-pill">Sample Catalog · Not Live Library Feed</span>
      </div>

      {apiError && <div className="api-warning"><span>⚠ {apiError}</span></div>}

      <div className="osm-status-banner">
        <span>
          ℹ Demonstration data: Availability and shelf counts shown below are sample records for portal preview, not live university library inventory.
        </span>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Catalog titles <span>▣</span></div>
          <strong>{stats.totalBooks}</strong>
          <small>{branches.length - 1} library branches</small>
        </div>
        <div className="stat">
          <div className="stat-label">Titles available <span>✓</span></div>
          <strong>{stats.availableTitles}</strong>
          <small>Ready to issue</small>
        </div>
        <div className="stat">
          <div className="stat-label">Available copies <span>▤</span></div>
          <strong>{stats.availableCopies}</strong>
          <small>Out of {stats.totalCopies} total copies</small>
        </div>
        <div className="stat">
          <div className="stat-label">Issued copies <span>⇄</span></div>
          <strong>{Math.max(0, stats.totalCopies - stats.availableCopies)}</strong>
          <small>Currently checked out</small>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="library-controls">
        <div className="toolbar" style={{ margin: 0, flex: 1 }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by book title, author, category, or ISBN…"
          />
          <span className="result-count">{filteredBooks.length} books</span>
        </div>

        <label className="branch-select-wrap">
          <span className="muted text-xs">Branch:</span>
          <select
            className="table-input"
            aria-label="Filter by library branch"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
          >
            {branches.map((branch) => (
              <option key={branch} value={branch}>{branch}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="filter-tabs" style={{ marginTop: 12 }}>
        {AVAILABILITY_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            className={availabilityFilter === status ? 'selected' : ''}
            onClick={() => setAvailabilityFilter(status)}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="panel empty">Loading library catalog…</div>
      ) : filteredBooks.length === 0 ? (
        <div className="panel empty">
          No books match your search or filters.{' '}
          <button
            type="button"
            className="small-action"
            onClick={() => {
              setQuery('');
              setAvailabilityFilter('All');
              setBranchFilter('All');
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="record-grid">
          {filteredBooks.map((book) => {
            const totalCopies = Math.max(0, Number(book.totalCopies) || 0);
            const availableCopies = Math.max(0, Math.min(totalCopies, Number(book.availableCopies) || 0));
            const issuedCopies = Math.max(0, totalCopies - availableCopies);
            const isAvailable = availableCopies > 0;

            return (
              <article className="record-card library-card" key={book.id}>
                <div className="record-top">
                  <span className="record-tag">{book.category}</span>
                  <span className={`avail-badge ${isAvailable ? 'available' : 'unavailable'}`}>
                    {isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}
                  </span>
                </div>

                <h3>{book.title}</h3>
                <div className="book-author-line">by {book.author} · ISBN {book.isbn}</div>
                <p>{book.description}</p>

                <div className="book-location-box">
                  <div><b>Branch:</b> {book.branch}</div>
                  <div><b>Location:</b> {book.shelf}</div>
                </div>

                <div className="book-copies-row">
                  <span><b>{availableCopies}</b> available</span>
                  <span><b>{issuedCopies}</b> issued</span>
                  <span><b>{totalCopies}</b> total</span>
                </div>

                <div className="record-foot">
                  <span className="sample-pill">Sample record</span>
                  <button
                    type="button"
                    className="small-action"
                    onClick={() => setSelectedBook(book)}
                  >
                    View details →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Book Details Modal */}
      {selectedBook && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="book-modal-title">
          <div className="modal modal-wide">
            <div className="modal-head">
              <div>
                <span className="eyebrow">{selectedBook.category} · SAMPLE DATA</span>
                <h3 id="book-modal-title" style={{ marginTop: 4 }}>{selectedBook.title}</h3>
              </div>
              <button type="button" onClick={() => setSelectedBook(null)}>×</button>
            </div>

            <div className="osm-badges" style={{ marginBottom: 12 }}>
              <span
                className={`avail-badge ${
                  (Number(selectedBook.availableCopies) || 0) > 0 ? 'available' : 'unavailable'
                }`}
              >
                {(Number(selectedBook.availableCopies) || 0) > 0 ? 'AVAILABLE' : 'UNAVAILABLE'}
              </span>
              <span className="osm-coord-pill">ISBN: {selectedBook.isbn}</span>
            </div>

            <p className="osm-desc" style={{ marginBottom: 14 }}>{selectedBook.description}</p>

            <div className="book-detail-grid">
              <div><small>AUTHOR</small><b>{selectedBook.author}</b></div>
              <div><small>CATEGORY / SUBJECT</small><b>{selectedBook.category}</b></div>
              <div><small>LIBRARY BRANCH</small><b>{selectedBook.branch}</b></div>
              <div><small>SHELF / RACK</small><b>{selectedBook.shelf}</b></div>
              <div><small>AVAILABLE COPIES</small><b>{selectedBook.availableCopies}</b></div>
              <div>
                <small>ISSUED / TOTAL</small>
                <b>
                  {Math.max(0, (Number(selectedBook.totalCopies) || 0) - (Number(selectedBook.availableCopies) || 0))} issued / {selectedBook.totalCopies} total
                </b>
              </div>
            </div>

            <div className="confirm-actions" style={{ marginTop: 18 }}>
              <button type="button" className="primary" onClick={() => setSelectedBook(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
