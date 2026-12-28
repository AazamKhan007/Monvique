import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header";
import AuthPrompt from "./components/AuthPrompt";
import Logo from "./components/Logo";
import { api } from "./lib/api";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import ProductsPage from "./pages/ProductsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import CartPage from "./pages/CartPage";
import ProductFormPage from "./pages/ProductFormPage";
import CheckoutSuccessPage from "./pages/CheckoutSuccessPage";
import OrderHistoryPage from "./pages/OrderHistoryPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import NotFoundPage from "./pages/NotFoundPage";

function ProtectedRoute({ user, children }) {
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  return children;
}

function AdminRoute({ user, children }) {
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/products" replace />;
  }

  return children;
}

export default function App() {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [authAction, setAuthAction] = useState("");

  useEffect(() => {
    api.getMe()
      .then((data) => {
        setUser(data.user);
        if (!data.user) {
          setCartCount(0);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Let public catalogue requests start while session restoration is in flight.
  // Protected and admin routes still wait for the session before deciding access.
  const publicProductPage = location.pathname === "/" || location.pathname === "/products" ||
    (/^\/products\/[^/]+$/.test(location.pathname) && location.pathname !== "/products/new");

  if (loading && !publicProductPage) {
    return (
      <main className="centered-wrap">
        <div className="app-loading">
          <Logo className="app-loading-brand" />
          <div className="spinner" />
          <p>Getting things ready...</p>
        </div>
      </main>
    );
  }

  const showHeader = Boolean(
    location.pathname !== "/login" &&
    location.pathname !== "/signup" &&
    location.pathname !== "/products" &&
    location.pathname !== "/admin" &&
    location.pathname !== "/products/new" &&
    !location.pathname.endsWith("/edit")
  );

  return (
    <>
      {showHeader && <Header cartCount={cartCount} user={user} onLoggedOut={() => {
        setUser(null);
        setCartCount(0);
      }} />}
      <Routes>
        <Route path="/" element={<Navigate to="/products" replace />} />
        <Route path="/login" element={user ? <Navigate to="/products" replace /> : <LoginPage onAuth={setUser} />} />
        <Route path="/signup" element={user ? <Navigate to="/products" replace /> : <SignupPage onAuth={setUser} />} />
        <Route
          path="/products"
          element={(
              <ProductsPage
                user={user}
                setCartCount={setCartCount}
                cartCount={cartCount}
                onLoggedOut={() => {
                  setUser(null);
                  setCartCount(0);
                }}
                onRequireAuth={setAuthAction}
                sessionLoading={loading}
              />
          )}
        />
        <Route
          path="/products/:id"
          element={(
              <ProductDetailPage user={user} setCartCount={setCartCount} onRequireAuth={setAuthAction} sessionLoading={loading} />
          )}
        />
        <Route
          path="/products/new"
          element={(
            <AdminRoute user={user}>
              <ProductFormPage mode="create" />
            </AdminRoute>
          )}
        />
        <Route
          path="/products/:id/edit"
          element={(
            <AdminRoute user={user}>
              <ProductFormPage mode="edit" />
            </AdminRoute>
          )}
        />
        <Route
          path="/cart"
          element={(
            <ProtectedRoute user={user}>
              <CartPage setCartCount={setCartCount} />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/checkout-success"
          element={(
            <ProtectedRoute user={user}>
              <CheckoutSuccessPage />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/history"
          element={(
            <ProtectedRoute user={user}>
              <OrderHistoryPage />
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin"
          element={(
            <AdminRoute user={user}>
              <AdminDashboardPage user={user} onLoggedOut={() => {
                setUser(null);
                setCartCount(0);
              }} onSessionExpired={() => {
                setUser(null);
                setCartCount(0);
              }} />
            </AdminRoute>
          )}
        />
        <Route path="*" element={<NotFoundPage user={user} />} />
      </Routes>
      {authAction && <AuthPrompt action={authAction} onClose={() => setAuthAction("")} />}
    </>
  );
}
