export default function Logo({ className = "" }) {
  return (
    <span className={`monvique-logo ${className}`.trim()}>
      <span className="monvique-logo-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none"><path d="M7 23V9l9 10 9-10v14" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" /><path d="M13.5 24h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </span>
      <span className="monvique-logo-word">monvique<span className="monvique-logo-dot">.</span></span>
    </span>
  );
}
