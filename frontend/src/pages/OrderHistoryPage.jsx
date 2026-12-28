import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, toAssetUrl } from "../lib/api";
import "./OrderHistoryPage.css";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
});

function amount(value) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : rupees.format(Number(value));
}

function dateLabel(value) {
  const date = new Date(value);
  return !value || Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function OrderImage({ item }) {
  const [failedSource, setFailedSource] = useState(null);
  const source = item.image ? toAssetUrl(item.image) : "";
  if (!source || failedSource === source) {
    return <div className="order-image order-image-placeholder" aria-hidden="true">M</div>;
  }
  return <img className="order-image" src={source} alt="" onError={() => setFailedSource(source)} />;
}

export default function OrderHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.getOrderHistory()
      .then((payload) => { if (active) setHistory(Array.isArray(payload.history) ? payload.history : []); })
      .catch((err) => { if (active) setError(err.message || "Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <main className="order-page">
      <div className="order-container">
        <Link to="/products" className="order-back">← Back to shopping</Link>
        <header className="order-heading">
          <div>
            <p className="order-eyebrow">A LITTLE LOOK BACK</p>
            <h1>Your orders<span>.</span></h1>
            <p>All your purchases, together in one place.</p>
          </div>
          {!loading && !error && <span className="order-count">{history.length} {history.length === 1 ? "order" : "orders"}</span>}
        </header>

        {loading ? (
          <div className="order-state" role="status"><div className="spinner" /><p>Loading your orders...</p></div>
        ) : error ? (
          <div className="order-state" role="alert">
            <h2>We couldn’t load your orders</h2>
            <p>{error}</p>
            <button className="order-action" type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>
        ) : history.length === 0 ? (
          <div className="order-state order-empty">
            <div className="order-empty-icon" aria-hidden="true">♡</div>
            <h2>Your story starts here</h2>
            <p>Once you place an order, you’ll find it right here.</p>
            <Link className="order-action" to="/products">Explore the collection <span aria-hidden="true">↗</span></Link>
          </div>
        ) : (
          <section className="order-list" aria-label="Order history">
            {history.map((order, index) => (
              <article className="order-card" key={order._id || `${order.paymentId}-${index}`}>
                <div className="order-card-header">
                  <div><p className="order-label">PLACED ON</p><h2>{dateLabel(order.purchasedAt)}</h2></div>
                  <div className="order-card-total"><p className="order-label">TOTAL PAID</p><strong>{amount(order.totalAmount)}</strong></div>
                  <span className="order-paid"><span aria-hidden="true">✓</span> Payment received</span>
                </div>
                <div className="order-items">
                  {(order.items || []).map((item, itemIndex) => (
                    <div className="order-item" key={item._id || `${item.productId}-${itemIndex}`}>
                      <OrderImage item={item} />
                      <div className="order-item-info">
                        <p className="order-item-brand">{[item.brand, item.category].filter(Boolean).join(" · ")}</p>
                        <h3>{item.title || "Product"}</h3>
                        <p>{amount(item.price)} <span aria-hidden="true">×</span> {item.quantity ?? 1}</p>
                      </div>
                      <strong className="order-item-total">{amount(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <details className="order-details">
                  <summary>Order details</summary>
                  <dl>
                    <div><dt>Order ID</dt><dd>{order.orderId || "Not available"}</dd></div>
                    <div><dt>Payment ID</dt><dd>{order.paymentId || "Not available"}</dd></div>
                    <div><dt>Items</dt><dd>{order.totalItems ?? "—"}</dd></div>
                  </dl>
                </details>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
