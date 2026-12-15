export default function PageLoader({ label = 'Loading module…' }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <div className="page-loader-spinner" aria-hidden="true" />
      <p className="page-loader-text">{label}</p>
    </div>
  );
}
