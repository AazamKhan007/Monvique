import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import Logo from "./Logo";

export default function Header({ cartCount = 0, user, onLoggedOut }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const onLogout = async () => {
    try {
      await api.logout();
    } finally {
      setMenuOpen(false);
      onLoggedOut();
      navigate("/login");
    }
  };

  const openHistory = () => {
    setMenuOpen(false);
    navigate("/history");
  };

  const openAdmin = () => {
    setMenuOpen(false);
    navigate("/admin");
  };

  const initials = (user?.name || "U").trim().charAt(0).toUpperCase() || "U";

  return (
    <header className={`site-header${user?.role === "admin" ? "" : " customer-header"}`}>
      <div className="container header-row">
        <Link to="/products" className="brand" aria-label="Monvique home"><Logo /></Link>
        <div className="header-right-block">
          {(!user || user.role === "user") && (
            <Link className="cart-link-btn cart-icon-btn" to="/cart" aria-label="Cart">
              <span className="cart-icon-wrap">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2 11h10l3-8H6" /><circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" /></svg>
                <span className="cart-count-badge">{cartCount}</span>
              </span>
            </Link>
          )}
          {user?.role === "admin" && <p className="session-note">Admin: <strong>{user?.name || "-"}</strong></p>}

          {!user ? (
            <Link className="customer-header-signin" to="/login" state={{ from: `${location.pathname}${location.search}` }}>Sign in <span aria-hidden="true">↗</span></Link>
          ) : (
          <div className="avatar-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="avatar-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
            >
              {initials}
            </button>

            {menuOpen && (
              <div className="avatar-menu" role="menu">
                {user?.role === "user" && (
                  <button type="button" className="avatar-menu-item" onClick={openHistory}>
                    Order History
                  </button>
                )}
                {user?.role === "admin" && (
                  <button type="button" className="avatar-menu-item" onClick={openAdmin}>
                    Admin Dashboard
                  </button>
                )}
                <button type="button" className="avatar-menu-item danger" onClick={onLogout}>
                  Logout
                </button>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </header>
  );
}
