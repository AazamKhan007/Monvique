export default function QuantityControl({ value, onDecrease, onIncrease, label, hint = "QTY", className = "", decreaseDisabled = false, increaseDisabled = false, busy = false, decreaseLabel, increaseLabel }) {
  return (
    <div className={`quantity-control ${className}`.trim()} role="group" aria-label={label} aria-busy={busy}>
      <button type="button" className="quantity-control-button" onClick={onDecrease} disabled={busy || decreaseDisabled} aria-label={decreaseLabel || `Decrease ${label}`} title={decreaseLabel || `Decrease ${label}`}>
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="none"><path d="M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      <span className="quantity-control-value"><small>{hint}</small><strong>{value}</strong></span>
      <button type="button" className="quantity-control-button" onClick={onIncrease} disabled={busy || increaseDisabled} aria-label={increaseLabel || `Increase ${label}`} title={increaseLabel || `Increase ${label}`}>
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="none"><path d="M4 10h12M10 4v12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}
