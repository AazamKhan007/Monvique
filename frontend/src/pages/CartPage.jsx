import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./CartPage.css";
import { api, toAssetUrl } from "../lib/api";
import QuantityControl from "../components/QuantityControl";

async function ensureRazorpayScript() {
  if (window.Razorpay) {
    return true;
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CartImage({ product }) {
  const [failedSource, setFailedSource] = useState(null);
  const source = product.image ? toAssetUrl(product.image) : "";
  return source && failedSource !== source
    ? <img src={source} alt={product.title} onError={() => setFailedSource(source)} />
    : <div className="image-fallback cart-fallback" role="img" aria-label={`Image unavailable for ${product.title}`}><span aria-hidden="true">M</span><small>Image unavailable</small></div>;
}

export default function CartPage({ setCartCount }) {
  const navigate = useNavigate();
  const [data, setData] = useState({ cartItems: [], totalItems: 0, totalAmount: 0, cartCount: 0 });
  const [loadingCart, setLoadingCart] = useState(true);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [error, setError] = useState("");
  const [pendingByProduct, setPendingByProduct] = useState({});
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const cartBusy = checkoutLoading || removingId !== null || Object.keys(pendingByProduct).length > 0;
  const hasUnavailableItems = data.cartItems.some((item) => item.product.availability === "Out of Stock");

  const loadCart = async () => {
    setLoadingCart(true);
    try {
      const payload = await api.getCart();
      setData(payload);
      setCartLoaded(true);
      setError("");
      setCartCount(payload.cartCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCart(false);
    }
  };

  useEffect(() => {
    loadCart();
  }, []);

  const changeQuantity = async (productId, action) => {
    if (cartBusy) {
      return;
    }

    const targetItem = data.cartItems.find((item) => item.product._id === productId);
    if (!targetItem || (action === "increment" && targetItem.product.availability === "Out of Stock")) {
      return;
    }

    const nextQuantity = action === "decrement"
      ? Math.max(1, targetItem.quantity - 1)
      : targetItem.quantity + 1;
    const quantityDelta = nextQuantity - targetItem.quantity;
    const linePriceDelta = quantityDelta * Number(targetItem.product.price || 0);

    if (quantityDelta === 0) return;
    setError("");
    setPendingByProduct((prev) => ({ ...prev, [productId]: true }));

    const previousState = data;
    setData((prev) => ({
      ...prev,
      cartItems: prev.cartItems.map((item) =>
        item.product._id === productId ? { ...item, quantity: nextQuantity } : item
      ),
      totalItems: Math.max(0, prev.totalItems + quantityDelta),
      totalAmount: Math.max(0, prev.totalAmount + linePriceDelta),
    }));

    try {
      const updated = await api.updateCartQty(productId, action);
      setData((prev) => ({
        ...prev,
        cartItems: prev.cartItems.map((item) =>
          item.product._id === productId ? { ...item, quantity: updated.quantity } : item
        ),
        totalItems: updated.totalItems,
        totalAmount: updated.totalAmount,
        cartCount: updated.cartCount,
      }));
      setCartCount(updated.cartCount);
    } catch (err) {
      setError(err.message);
      setData(previousState);
    } finally {
      setPendingByProduct((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    }
  };

  const removeItem = async (productId) => {
    if (cartBusy) return;
    const targetItem = data.cartItems.find((item) => item.product._id === productId);
    if (!targetItem) return;
    const previousState = data;
    setRemovingId(productId);
    setError("");
    setData((prev) => ({
      ...prev,
      cartItems: prev.cartItems.filter((item) => item.product._id !== productId),
      totalItems: Math.max(0, prev.totalItems - targetItem.quantity),
      totalAmount: Math.max(0, prev.totalAmount - Number(targetItem.product.price || 0) * targetItem.quantity),
      cartCount: Math.max(0, prev.cartCount - 1),
    }));
    setCartCount((count) => Math.max(0, count - 1));
    try {
      await api.removeCartItem(productId);
    } catch (err) {
      setError(err.message);
      setData(previousState);
      setCartCount(previousState.cartCount);
    } finally {
      setRemovingId(null);
    }
  };

  const checkout = async () => {
    if (cartBusy || hasUnavailableItems) {
      return;
    }

    setCheckoutLoading(true);
    setError("");

    try {
      const scriptReady = await ensureRazorpayScript();
      if (!scriptReady) {
        throw new Error("Razorpay SDK failed to load");
      }

      const orderPayload = await api.createCheckoutOrder();
      const options = {
        key: orderPayload.keyId,
        amount: orderPayload.amount,
        currency: orderPayload.currency,
        name: "Monvique",
        description: `Cart checkout (${orderPayload.itemCount} item${orderPayload.itemCount > 1 ? "s" : ""})`,
        order_id: orderPayload.orderId,
        handler: async (response) => {
          try {
            const verified = await api.verifyCheckoutPayment(response);
            setCartCount(0);
            navigate("/checkout-success", { state: verified });
          } catch (verifyError) {
            setError(verifyError.message || "Payment verification failed");
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutLoading(false);
          },
        },
        prefill: {},
        theme: {
          color: "#111827",
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", (event) => {
        const reason = event?.error?.description || "Payment failed";
        setError(reason);
        setCheckoutLoading(false);
      });
      razorpay.open();
    } catch (err) {
      setError(err.message);
      setCheckoutLoading(false);
    }
  };

  return (
    <main className="container page-wrap customer-cart">
      <section className="cart-heading">
        <Link to="/products" className="cart-back">← Continue shopping</Link>
        <div className="cart-heading-row"><div><span className="cart-eyebrow">A LITTLE SOMETHING FOR YOU</span><h1>Your shopping bag<span>.</span></h1><p>Your selected pieces, all in one place.</p></div>{!loadingCart && cartLoaded && <span className="cart-heading-count">{data.totalItems} {data.totalItems === 1 ? "item" : "items"}</span>}</div>
      </section>

      {error && <p className="error-text" role="alert">{error}</p>}

      {loadingCart ? (
        <div className="page-loader">
          <div className="spinner" />
          <p className="subtle-copy">Loading cart...</p>
        </div>
      ) : !cartLoaded ? (
        <div className="empty-cart cart-empty"><h3>Unable to load your bag</h3><p>Please try again.</p><button type="button" className="cart-explore" onClick={loadCart}>Try again</button></div>
      ) : !data.cartItems.length ? (
        <div className="empty-cart cart-empty"><span className="cart-empty-icon" aria-hidden="true">♡</span><h3>Your bag is waiting</h3><p>Find something you love and add it here.</p><Link to="/products" className="cart-explore">Explore products <span aria-hidden="true">→</span></Link></div>
      ) : (
        <section className="cart-layout">
          <div className="cart-items-block">
            {data.cartItems.map((item) => (
              <article className="cart-item" key={item.product._id}>
                <CartImage product={item.product} />
                <div className="cart-item-info">
                  <Link className="cart-product-link" to={`/products/${item.product._id}`}><h3>{item.product.title}</h3></Link>
                  <p>{item.product.category} | {item.product.brand}</p>
                  <p className="price-line">₹{Number(item.product.price || 0).toLocaleString("en-IN")}</p>
                  {item.quantity > 1 && <p className="cart-line-total">Item total ₹{(Number(item.product.price || 0) * item.quantity).toLocaleString("en-IN")}</p>}
                  {item.product.availability === "Out of Stock" && <p className="cart-stock-warning">Out of stock — remove this item to check out</p>}
                </div>
                <div className="cart-item-actions">
                  <div className="qty-stepper-form">
                    <QuantityControl
                      className="cart-quantity-control"
                      value={item.quantity}
                      label={`${item.product.title} quantity in bag`}
                      busy={cartBusy}
                      increaseDisabled={item.product.availability === "Out of Stock"}
                      decreaseLabel={item.quantity === 1 ? `Remove ${item.product.title} from bag` : `Decrease ${item.product.title} quantity`}
                      onDecrease={() => item.quantity === 1 ? removeItem(item.product._id) : changeQuantity(item.product._id, "decrement")}
                      onIncrease={() => changeQuantity(item.product._id, "increment")}
                    />
                  </div>
                  <button type="button" className="cart-remove" disabled={cartBusy} onClick={() => removeItem(item.product._id)}>{removingId === item.product._id ? "Removing…" : "Remove"}</button>
                </div>
              </article>
            ))}
          </div>

          <aside className="cart-summary">
            <span className="cart-eyebrow">THE FINAL DETAILS</span>
            <h2>Order summary</h2>
            <div className="summary-row"><span>Items</span><strong>{data.totalItems}</strong></div>
            <div className="summary-row total-row"><span>Total</span><strong>₹{Number(data.totalAmount || 0).toLocaleString("en-IN")}</strong></div>
            {hasUnavailableItems && <p className="cart-checkout-warning" role="status">Remove out-of-stock items to continue to payment.</p>}
            <button type="button" className="primary-btn full-btn" onClick={checkout} disabled={cartBusy || hasUnavailableItems}>
              {checkoutLoading ? "Opening payment…" : "Continue to payment →"}
            </button>
            <p className="cart-payment-note">Payments powered by Razorpay</p>
          </aside>
        </section>
      )}
    </main>
  );
}
