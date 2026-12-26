import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./AuthPrompt.css";

export default function AuthPrompt({ action, onClose }) {
  const location = useLocation();
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const authState = { from: `${location.pathname}${location.search}` };
  return (
    <div className="auth-prompt-overlay" onClick={onClose}>
      <section className="auth-prompt" role="dialog" aria-modal="true" aria-labelledby="auth-prompt-title" onClick={(event) => event.stopPropagation()}>
        <button ref={closeRef} type="button" className="auth-prompt-close" aria-label="Close" onClick={onClose}>×</button>
        <span className="auth-prompt-mark" aria-hidden="true">M</span>
        <p className="auth-prompt-eyebrow">A LITTLE MORE TO LOVE</p>
        <h2 id="auth-prompt-title">Make it yours.</h2>
        <p>Sign in or create an account to {action || "continue shopping"}. You can keep browsing anytime.</p>
        <div className="auth-prompt-actions">
          <Link to="/login" state={authState} onClick={onClose} className="auth-prompt-primary">Sign in</Link>
          <Link to="/signup" state={authState} onClick={onClose} className="auth-prompt-secondary">Create account</Link>
        </div>
        <button type="button" className="auth-prompt-continue" onClick={onClose}>Continue browsing</button>
      </section>
    </div>
  );
}
