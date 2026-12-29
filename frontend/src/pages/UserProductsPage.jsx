import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, toAssetUrl } from "../lib/api";
import ProductImage from "../components/ProductImage";
import Logo from "../components/Logo";
import QuantityControl from "../components/QuantityControl";
import "./ProductShopping.css";

const isOutOfStock = (product) => product.availability === "Out of Stock";

export default function UserProductsPage({ user, setCartCount, cartCount, onLoggedOut, onRequireAuth, sessionLoading }) {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDiscount, setSelectedDiscount] = useState("all");
  const [minPriceLimit, setMinPriceLimit] = useState(0);
  const [maxPriceLimit, setMaxPriceLimit] = useState(0);
  const [selectedMinPrice, setSelectedMinPrice] = useState(0);
  const [selectedMaxPrice, setSelectedMaxPrice] = useState(0);
  const [quantities, setQuantities] = useState({});
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [addingByProduct, setAddingByProduct] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [failedHeroSource, setFailedHeroSource] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const loadProducts = async (search = "") => {
    setLoadingProducts(true);
    try {
      const data = await api.getProducts(search);
      setProducts(data.products || []);
      setError("");
    } catch (err) {
      if (err?.status === 401) {
        setError("Session refresh issue. Please wait and try again.");
        return;
      }
      setError(err.message);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (!user) {
      setCartCount(0);
      setQuantities({});
      return;
    }
    api.getCart().then((data) => {
      setCartCount(data.cartCount || 0);
      const nextQty = {};
      (data.cartItems || []).forEach((item) => {
        nextQty[item.product._id] = item.quantity;
      });
      setQuantities(nextQty);
    }).catch((err) => {
      if (err?.status === 401) {
        setCartCount(0);
      }
    });
  }, [setCartCount, user]);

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

  useEffect(() => {
    const prices = products
      .map((product) => Number(product.price || 0))
      .filter((price) => Number.isFinite(price));
    const nextMinPrice = prices.length ? Math.min(...prices) : 0;
    const nextMaxPrice = prices.length ? Math.max(...prices) : 0;

    setMinPriceLimit(nextMinPrice);
    setMaxPriceLimit(nextMaxPrice);
    setSelectedMinPrice(nextMinPrice);
    setSelectedMaxPrice(nextMaxPrice);
  }, [products]);

  const categories = useMemo(() => {
    const set = new Set();
    products.forEach((product) => {
      if (product.category) {
        set.add(product.category);
      }
    });
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const discountLimit = selectedDiscount === "all" ? null : Number(selectedDiscount);

    const availabilityRank = { "In Stock": 0, "Low Stock": 1, "Out of Stock": 2 };
    return products.filter((product) => {
      const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
      const price = Number(product.price || 0);
      const discount = Number(product.discount || 0);
      const matchesPrice = price >= selectedMinPrice && price <= selectedMaxPrice;
      const matchesDiscount = discountLimit === null ? true : discount <= discountLimit;
      return matchesCategory && matchesPrice && matchesDiscount;
    }).sort((first, second) =>
      (availabilityRank[first.availability] ?? 1) - (availabilityRank[second.availability] ?? 1)
    );
  }, [products, selectedCategory, selectedMinPrice, selectedMaxPrice, selectedDiscount]);

  const onSearch = (event) => {
    event.preventDefault();
    loadProducts(query);
  };

  const priceSpan = Math.max(1, maxPriceLimit - minPriceLimit);
  const minThumbPercent = ((selectedMinPrice - minPriceLimit) / priceSpan) * 100;
  const maxThumbPercent = ((selectedMaxPrice - minPriceLimit) / priceSpan) * 100;

  const onMinRangeChange = (value) => {
    const nextValue = Number.parseInt(String(value), 10);
    if (!Number.isFinite(nextValue)) {
      return;
    }

    setSelectedMinPrice(Math.min(nextValue, selectedMaxPrice));
  };

  const onMaxRangeChange = (value) => {
    const nextValue = Number.parseInt(String(value), 10);
    if (!Number.isFinite(nextValue)) {
      return;
    }

    setSelectedMaxPrice(Math.max(nextValue, selectedMinPrice));
  };

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedDiscount("all");
    setSelectedMinPrice(minPriceLimit);
    setSelectedMaxPrice(maxPriceLimit);
  };

  const addToCart = async (id) => {
    if (products.some((product) => product._id === id && isOutOfStock(product))) return;
    if (sessionLoading) return;
    if (!user) {
      onRequireAuth("add items to your cart");
      return;
    }
    if (addingByProduct[id]) {
      return;
    }

    setAddingByProduct((prev) => ({ ...prev, [id]: true }));
    try {
      const payload = await api.addToCart(id, 1);
      setQuantities((prev) => ({ ...prev, [id]: payload.quantity || 1 }));
      setCartCount(payload.cartCount || 0);
      setError("");
      setNotice("Added to your cart.");
    } catch (err) {
      if (err?.status === 401) {
        onRequireAuth("add items to your cart");
      } else {
        setError(err.message);
      }
    } finally {
      setAddingByProduct((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const changeCartQuantity = async (id, delta) => {
    const current = quantities[id] || 0;
    if (!current || addingByProduct[id] || sessionLoading) return;
    const nextQuantity = current + delta;
    setAddingByProduct((prev) => ({ ...prev, [id]: true }));
    setError("");
    try {
      if (nextQuantity < 1) {
        await api.removeCartItem(id);
        setQuantities((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setCartCount((count) => Math.max(0, count - 1));
        setNotice("Removed from your bag.");
      } else {
        const payload = await api.addToCart(id, nextQuantity);
        setQuantities((prev) => ({ ...prev, [id]: payload.quantity || nextQuantity }));
        setCartCount(payload.cartCount || 0);
        setNotice("");
      }
    } catch (err) {
      if (err?.status === 401) onRequireAuth("update your bag");
      else setError(err.message || "Could not update your bag.");
    } finally {
      setAddingByProduct((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const logout = async () => {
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

  const initials = (user?.name || "U").trim().charAt(0).toUpperCase() || "U";
  const heroProduct = products.find((item) => item.image && item.availability === "In Stock") ||
    products.find((item) => item.image && !isOutOfStock(item));
  const heroSource = heroProduct ? toAssetUrl(heroProduct.image) : "";

  return (
    <div className="storefront-shell">
      <div className="storefront-announcement">THE LITTLE THINGS, ELEVATED <span>✳</span> Welcome to Monvique</div>
      <header className="site-header">
        <div className="container header-row">
          <Link to="/products" className="brand" aria-label="Monvique home"><Logo /></Link>
          <div className="header-center-controls">
            <form className="inline-form search-form top-search" onSubmit={onSearch}>
              <input
                type="search"
                value={query}
                placeholder="Search for something special"
                aria-label="Search products"
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" aria-label="Search">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
              </button>
            </form>
            <select
              className="category-filter-select"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <div className="header-right-block">
            <Link className="cart-link-btn cart-icon-btn" to="/cart" aria-label="Cart">
              <span className="cart-icon-wrap">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2 11h10l3-8H6" /><circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" /></svg>
                <span className="cart-count-badge">{cartCount || 0}</span>
              </span>
            </Link>
            {!user ? <Link to="/login" className="storefront-signin">Sign in <span aria-hidden="true">↗</span></Link> : <div className="avatar-menu-wrap" ref={menuRef}>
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
                  <button type="button" className="avatar-menu-item" onClick={openHistory}>Order History</button>
                  <button type="button" className="avatar-menu-item danger" onClick={logout}>Logout</button>
                </div>
              )}
            </div>}
          </div>
        </div>
      </header>

      <main className="container page-wrap">
        <section className="storefront-hero">
          <div className="storefront-hero-copy">
            <span className="storefront-eyebrow"><span /> A LITTLE MORE MONVIQUE</span>
            <h1>Find your<br /><em>kind of good.</em></h1>
            <p>Everyday essentials and unexpected finds, all together in one lovely place.</p>
            <div className="storefront-hero-actions"><a className="storefront-hero-button" href="#shop-products">Explore the collection <span aria-hidden="true">↗</span></a><span className="storefront-hero-note">A GOOD FIND AWAITS ↓</span></div>
          </div>
          <div className="storefront-hero-art" aria-hidden="true">
            <div className="storefront-art-orb" /><div className="storefront-art-stamp">M<br /><span>THE EDIT</span></div>
            <div className="storefront-art-panel">{heroSource && heroSource !== failedHeroSource ? <img src={heroSource} alt="" onError={() => setFailedHeroSource(heroSource)} /> : <span className="storefront-art-monogram">m.</span>}</div>
            <span className="storefront-art-caption">A WORLD OF<br />GOOD FINDS <b>✳</b></span>
          </div>
        </section>
        <section className="storefront-trust" aria-label="Shopping features">
          <span><b aria-hidden="true">✦</b> GOOD FINDS, ALL IN ONE PLACE</span>
          <span><b aria-hidden="true">⌕</b> EXPLORE YOUR WAY</span>
          <span><b aria-hidden="true">♡</b> CHECK OUT WITH RAZORPAY</span>
        </section>
        <section id="shop-products" className="page-toolbar single-side storefront-section-heading">
          <div><span className="storefront-eyebrow">THE MONVIQUE MARKET</span><h2>Well, hello there<span>.</span></h2><p className="subtle-copy">Take a look around. Your next favourite is waiting.</p></div>
          {!loadingProducts && <span className="storefront-result-count">{filtered.length} {filtered.length === 1 ? "item" : "items"}</span>}
        </section>

        {categories.length > 0 && <nav className="storefront-categories" aria-label="Shop by category">
          <button type="button" className={selectedCategory === "all" ? "active" : ""} aria-pressed={selectedCategory === "all"} onClick={() => setSelectedCategory("all")}>All finds</button>
          {categories.slice(0, 7).map((category) => <button key={category} type="button" className={selectedCategory === category ? "active" : ""} aria-pressed={selectedCategory === category} onClick={() => setSelectedCategory(category)}>{category}</button>)}
        </nav>}

        <section className="products-layout">
          <aside className="filters-panel">
            <h3>Filter Products</h3>
            <div className="filter-block">
              <p className="filter-label">Price Range</p>
              <div className="range-slider" aria-label="Price range slider">
                <div className="range-track" />
                <div
                  className="range-highlight"
                  style={{
                    left: `${minThumbPercent}%`,
                    width: `${Math.max(0, maxThumbPercent - minThumbPercent)}%`,
                  }}
                />
                <input
                  type="range"
                  className="range-input range-input-min"
                  min={minPriceLimit}
                  max={maxPriceLimit}
                  step="1"
                  value={selectedMinPrice}
                  onChange={(event) => onMinRangeChange(event.target.value)}
                  disabled={maxPriceLimit <= minPriceLimit}
                  aria-label="Minimum price"
                />
                <input
                  type="range"
                  className="range-input range-input-max"
                  min={minPriceLimit}
                  max={maxPriceLimit}
                  step="1"
                  value={selectedMaxPrice}
                  onChange={(event) => onMaxRangeChange(event.target.value)}
                  disabled={maxPriceLimit <= minPriceLimit}
                  aria-label="Maximum price"
                />
              </div>
              <p className="filter-value">₹{selectedMinPrice.toLocaleString("en-IN")} – ₹{selectedMaxPrice.toLocaleString("en-IN")}</p>
            </div>

            <div className="filter-block">
              <p className="filter-label">Discount</p>
              <select
                value={selectedDiscount}
                onChange={(event) => setSelectedDiscount(event.target.value)}
              >
                <option value="all">All Discounts</option>
                <option value="5">Up to 5%</option>
                <option value="10">Up to 10%</option>
                <option value="15">Up to 15%</option>
                <option value="20">Up to 20%</option>
                <option value="25">Up to 25%</option>
              </select>
            </div>

            <button type="button" className="ghost-btn" onClick={resetFilters}>Reset Filters</button>
          </aside>

          <div>
            {error && <p className="error-text" role="alert">{error}</p>}
            {notice && <p className="storefront-notice" role="status">{notice}</p>}
            {loadingProducts ? (
              <div className="page-loader">
                <div className="spinner" />
                <p className="subtle-copy">Loading products...</p>
              </div>
            ) : filtered.length === 0 ? (
              <p className="empty">No products found for selected filters.</p>
            ) : null}

            {!loadingProducts && (
              <section className="cards-grid">
                {filtered.map((product) => (
                  <article className="product-card user-card" key={product._id}>
                    <Link to={`/products/${product._id}`} className="card-visual-link">
                      <ProductImage image={product.image} title={product.title} />
                    </Link>
                    <div className="card-content">
                      <Link to={`/products/${product._id}`} className="detail-link-title"><h3>{product.title}</h3></Link>
                      <p className="meta-line"><span>{product.category}</span><span>{product.brand}</span></p>
                      <p className="price-line">₹{Number(product.price).toLocaleString("en-IN")}</p>
                      {Number(product.discount) > 0 && <p className="discount-inline">{product.discount}% OFF</p>}
                      {isOutOfStock(product) && <p className="shop-stock shop-stock--out">Out of stock</p>}
                      {product.availability === "Low Stock" && <p className="shop-stock shop-stock--low">Low stock</p>}

                      <div className="card-cart-form">
                        {quantities[product._id] && !isOutOfStock(product) ? (
                          <QuantityControl
                            className="card-quantity-control"
                            value={quantities[product._id]}
                            hint="IN YOUR BAG"
                            label={`${product.title} quantity in bag`}
                            busy={Boolean(addingByProduct[product._id])}
                            decreaseLabel={quantities[product._id] === 1 ? `Remove ${product.title} from bag` : `Decrease ${product.title} quantity`}
                            onDecrease={() => changeCartQuantity(product._id, -1)}
                            onIncrease={() => changeCartQuantity(product._id, 1)}
                          />
                        ) : (
                          <button
                            type="button"
                            className="primary-btn card-add-button"
                            disabled={isOutOfStock(product) || sessionLoading || Boolean(addingByProduct[product._id])}
                            onClick={() => addToCart(product._id)}
                          >
                            <span>{isOutOfStock(product) ? "Out of stock" : sessionLoading ? "Checking session..." : addingByProduct[product._id] ? "Adding..." : "Add to bag"}</span>
                            {!isOutOfStock(product) && <span aria-hidden="true">↗</span>}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
