import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import Logo from "./Logo";
import "./AuthPrompt.css";

export default function AuthPrompt({ action, onClose }) {
  const location = useLocation();
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll('a[href], button:not([disabled])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  const authState = { from: `${location.pathname}${location.search}` };
  return (
    <div className="auth-prompt-overlay" onClick={onClose}>
      <section ref={dialogRef} className="auth-prompt" role="dialog" aria-modal="true" aria-labelledby="auth-prompt-title" aria-describedby="auth-prompt-description" onClick={(event) => event.stopPropagation()}>
        <button ref={closeRef} type="button" className="auth-prompt-close" aria-label="Close" onClick={onClose}>×</button>
        <Logo className="auth-prompt-logo" />
        <p className="auth-prompt-eyebrow">A LITTLE MORE TO LOVE</p>
        <h2 id="auth-prompt-title">Make it yours.</h2>
        <p id="auth-prompt-description">Sign in or create an account to {action || "continue shopping"}. You can keep browsing anytime.</p>
        <div className="auth-prompt-actions">
          <Link to="/login" state={authState} onClick={onClose} className="auth-prompt-primary">Sign in</Link>
          <Link to="/signup" state={authState} onClick={onClose} className="auth-prompt-secondary">Create account</Link>
        </div>
        <button type="button" className="auth-prompt-continue" onClick={onClose}>Continue browsing</button>
      </section>
    </div>
  );
}
