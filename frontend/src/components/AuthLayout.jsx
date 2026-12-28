import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function AuthLayout({ children, title, description, backTo = "/products" }) {
  return (
    <main className="auth-wrap auth-experience">
      <div className="auth-layout">
        <aside className="auth-story">
          <Link to="/products" className="auth-story-brand" aria-label="Monvique home"><Logo /></Link>
          <div className="auth-story-art" aria-hidden="true"><span /><span /><span /></div>
          <div className="auth-story-copy">
            <span className="auth-story-kicker">THE MONVIQUE EDIT</span>
            <h2>Find your next favourite.</h2>
            <p>Explore the collection at your own pace, then save what catches your eye.</p>
          </div>
          <span className="auth-story-footer">CURATED FOR EVERY DAY</span>
        </aside>
        <section className="auth-card auth-page-card" aria-labelledby="auth-page-title">
          <div className="auth-mobile-brand"><Link to="/products" aria-label="Monvique home"><Logo /></Link></div>
          <Link to={backTo} className="auth-page-back">← Back to shopping</Link>
          <div className="auth-card-heading">
            <p className="auth-page-eyebrow">YOUR MONVIQUE ACCOUNT</p>
            <h1 id="auth-page-title">{title}</h1>
            <p className="auth-page-intro">{description}</p>
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}
