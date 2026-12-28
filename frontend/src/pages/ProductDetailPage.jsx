import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import ProductImage from "../components/ProductImage";
import "./ProductShopping.css";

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

export default function ProductDetailPage({ user, setCartCount, onRequireAuth, sessionLoading }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoadingDetail(true);
    setProduct(null);
    setError("");
    setNotice("");
    api.getProduct(id)
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setQuantity(data.currentQuantity || 1);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoadingDetail(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (user?.role === "user") {
      api.getCart().then((data) => setCartCount(data.cartCount || 0)).catch(() => {});
    }
  }, [user, setCartCount]);

  const syncQuantity = (nextValue) => {
    const parsed = Number.parseInt(String(nextValue), 10);
    setQuantity(Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  const addToCart = async () => {
    if (!product || product.availability === "Out of Stock") return;
    if (sessionLoading) return;
    if (!user) { onRequireAuth("add items to your cart"); return; }
    if (adding) {
      return;
    }

    setAdding(true);
    try {
      setError("");
      setNotice("");
      const result = await api.addToCart(id, quantity);
      setCartCount(result.cartCount || 0);
      setNotice("Added to your cart.");
    } catch (err) {
      if (err?.status === 401) onRequireAuth("add items to your cart");
      else setError(err.message);
    } finally {
      setAdding(false);
    }
  };

  const buyNow = async () => {
    if (!product || product.availability === "Out of Stock") return;
    if (sessionLoading) return;
    if (!user) { onRequireAuth("place your order"); return; }
    if (buying) {
      return;
    }

    setBuying(true);
    try {
      setError("");
      setNotice("");
      const scriptReady = await ensureRazorpayScript();
      if (!scriptReady) {
        throw new Error("Razorpay SDK failed to load");
      }

      const orderPayload = await api.createBuyNowOrder(id, quantity);

      const razorpayOptions = {
        key: orderPayload.keyId,
        order_id: orderPayload.orderId,
        amount: orderPayload.amount,
        currency: orderPayload.currency,
        handler: async (response) => {
          try {
            const verified = await api.verifyBuyNowPayment(id, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              quantity,
            });
            navigate("/checkout-success", {
              state: verified,
            });
          } catch (verifyError) {
            setError(`Payment verification failed: ${verifyError.message}`);
            setBuying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBuying(false);
          },
        },
        prefill: {
          email: user?.email || "",
          contact: user?.phone || "",
        },
        theme: {
          color: "#3399cc",
        },
      };

      const razorpay = new window.Razorpay(razorpayOptions);
      razorpay.on("payment.failed", (event) => {
        const reason = event?.error?.description || "Payment failed";
        setError(reason);
        setBuying(false);
      });
      razorpay.open();
    } catch (err) {
      setError(err.message);
      setBuying(false);
    }
  };

  if (loadingDetail) {
    return (
      <main className="container page-wrap">
        <div className="page-loader">
          <div className="spinner" />
          <p className="subtle-copy">Loading product...</p>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="container page-wrap shopping-detail-page">
        <Link to="/products" className="back-link subtle-back">← Back to products</Link>
        {error ? <p className="error-text" role="alert">{error}</p> : <p className="empty">Product not found.</p>}
      </main>
    );
  }

  return (
    <main className="container page-wrap shopping-detail-page">
      <nav className="detail-breadcrumb" aria-label="Breadcrumb"><Link to="/products">Shop</Link><span aria-hidden="true">/</span>{product.category && <><span>{product.category}</span><span aria-hidden="true">/</span></>}<span aria-current="page">{product.title}</span></nav>
      <section className="detail-layout shopping-detail">
        <div className="detail-image-wrap">
          <div className="detail-gallery-label"><span>MONVIQUE / THE COLLECTION</span><span>01</span></div>
          <ProductImage image={product.image} title={product.title} variant="detail" />
          <p className="detail-gallery-caption"><span>THE DETAILS MATTER</span><span>{product.category || "MONVIQUE"}</span></p>
        </div>
        <div className="detail-content">
          <Link to="/products" className="detail-back">← Back to collection</Link>
          <p className="detail-eyebrow"><span />{[product.brand, product.category].filter(Boolean).join(" / ")}</p>
          <h1>{product.title}</h1>
          <div className="detail-price-row"><p className="price-line large">{product.price != null && Number.isFinite(Number(product.price)) ? `₹${Number(product.price).toLocaleString("en-IN")}` : "Price unavailable"}</p>{Number(product.discount) > 0 && <span className="discount-inline">{product.discount}% OFF</span>}</div>
          {product.availability && <p className={`detail-availability${product.availability === "Out of Stock" ? " detail-availability--out" : ""}`}><span aria-hidden="true" />{product.availability}</p>}
          {product.description && <div className="detail-description"><h2>The details</h2><p className="desc">{product.description}</p></div>}
          <div className="action-stack">
            <div className="inline-form qty-form">
              <label htmlFor="qty">Quantity</label>
              <div className="qty-stepper detail-stepper">
                <button type="button" className="qty-btn" aria-label="Decrease quantity" disabled={product.availability === "Out of Stock" || quantity <= 1} onClick={() => syncQuantity(quantity - 1)}>-</button>
                <input
                  id="qty"
                  type="number"
                  min="1"
                  value={quantity}
                  disabled={product.availability === "Out of Stock"}
                  onChange={(event) => syncQuantity(event.target.value)}
                />
                <button type="button" className="qty-btn" aria-label="Increase quantity" disabled={product.availability === "Out of Stock"} onClick={() => syncQuantity(quantity + 1)}>+</button>
              </div>
              <button type="button" onClick={addToCart} disabled={product.availability === "Out of Stock" || sessionLoading || adding || buying}>
                {product.availability === "Out of Stock" ? "Out of stock" : adding ? "Adding..." : "Add to bag  ↗"}
              </button>
            </div>

            <div className="inline-form qty-form buy-form">
              <button type="button" className="primary-btn" onClick={buyNow} disabled={product.availability === "Out of Stock" || sessionLoading || buying || adding}>
                {buying ? "Opening payment..." : "Buy now"}
              </button>
            </div>
          </div>
          {notice && <p className="detail-notice" role="status">{notice} <Link to="/cart">View cart →</Link></p>}
          {error && <p className="error-text" role="alert">{error}</p>}
        </div>
      </section>
    </main>
  );
}
