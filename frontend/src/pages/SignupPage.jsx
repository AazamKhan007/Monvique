import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import "./AuthPage.css";

export default function SignupPage({ onAuth }) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = typeof location.state?.from === "string" && location.state.from.startsWith("/") && !location.state.from.startsWith("//") ? location.state.from : "/products";
  const shopPath = /^\/products(?:[/?#]|$)/.test(from) ? from : "/products";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const data = await api.signup(form);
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
        <p className="auth-page-eyebrow">WELCOME TO MONVIQUE</p>
        <h1 id="auth-page-title">Create your account</h1>
        <p className="auth-page-intro">Your next favourite find is waiting.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-name">Name</label>
          <input
            id="auth-name"
            name="name"
            autoComplete="name"
            required
            type="text"
            placeholder="Your name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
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
            autoComplete="new-password"
            required
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {error && <p className="error-text auth-page-error" role="alert">{error}</p>}
          <button type="submit" disabled={isSubmitting}>{isSubmitting ? "Creating account..." : "Create Account"}</button>
        </form>
        <p className="auth-note">Already have an account? <Link to="/login" state={{ from }}>Sign in</Link></p>
      </section>
    </main>
  );
}
