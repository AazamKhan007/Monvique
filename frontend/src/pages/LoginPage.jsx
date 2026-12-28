import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import "./AuthPage.css";

export default function LoginPage({ onAuth }) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = typeof location.state?.from === "string" && location.state.from.startsWith("/") && !location.state.from.startsWith("//") ? location.state.from : "/products";
  const shopPath = /^\/products(?:[/?#]|$)/.test(from) ? from : "/products";
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const data = await api.login(form);
      onAuth(data.user);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-wrap">
      <section className="auth-card auth-page-card" aria-labelledby="auth-page-title">
        <Link to={shopPath} className="auth-page-back">← Back to shopping</Link>
        <p className="auth-page-eyebrow">WELCOME BACK</p>
        <h1 id="auth-page-title">Sign in to Monvique</h1>
        <p className="auth-page-intro">Pick up right where you left off.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-email">Email address</label>
          <input
            id="auth-email"
            name="email"
            autoComplete="email"
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            name="password"
            autoComplete="current-password"
            required
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {error && <p className="error-text auth-page-error" role="alert">{error}</p>}
          <button type="submit" disabled={isSubmitting}>{isSubmitting ? "Signing in..." : "Sign in"}</button>
        </form>
        <p className="auth-note">New to Monvique? <Link to="/signup" state={{ from }}>Create one</Link></p>
      </section>
    </main>
  );
}
