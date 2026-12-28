import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, toAssetUrl } from "../lib/api";
import Logo from "../components/Logo";
import "./AdminConsole.css";

export default function AdminProductsPage({ user, onLoggedOut }) {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const load = async () => { setStatus("loading"); try { const data = await api.getProducts(); setProducts(data.products || []); setError(""); setStatus("ready"); } catch (err) { setError(err.message || "Could not load products."); setStatus("error"); } };
  useEffect(() => { load(); }, []);
  const categories = useMemo(() => [...new Set(products.map((item) => item.category).filter(Boolean))].sort(), [products]);
  const filtered = useMemo(() => products.filter((item) => `${item.title || ""} ${item.brand || ""} ${item.category || ""}`.toLowerCase().includes(query.trim().toLowerCase()) && (category === "all" || item.category === category) && (availability === "all" || item.availability === availability)), [products, query, category, availability]);
  const remove = async (item) => { if (!window.confirm(`Delete ${item.title}? This cannot be undone.`)) return; setPending(item._id); setError(""); try { await api.deleteProduct(item._id); setProducts((prev) => prev.filter((product) => product._id !== item._id)); } catch (err) { setError(err.message || "Could not delete product."); } finally { setPending(""); } };
  const logout = async () => { try { await api.logout(); } finally { onLoggedOut(); navigate("/login"); } };
  return <div className="console-app">
    <header className="console-topbar"><Link to="/products" className="console-wordmark"><Logo /></Link><div><span className="console-account">{user?.name || "Admin"} <small>Admin</small></span><button type="button" className="console-text-button" onClick={logout}>Sign out</button></div></header>
    <main className="console-page"><div className="console-container">
      <div className="console-breadcrumb"><Link to="/admin">ADMIN CONSOLE</Link><span>/</span><span>PRODUCTS</span></div>
      <div className="console-heading"><div><p className="console-eyebrow">YOUR CATALOGUE</p><h1>Products<span>.</span></h1><p>Manage the pieces your customers discover.</p></div><Link className="console-button" to="/products/new">+ Add product</Link></div>
      <nav className="console-nav" aria-label="Admin navigation"><Link to="/admin">Overview</Link><Link className="is-active" to="/products" aria-current="page">Products</Link><Link to="/admin?tab=users">Customers</Link></nav>
      <section className="console-panel console-catalogue"><div className="console-panel-heading"><div><p className="console-eyebrow">ALL PRODUCTS</p><h2>Your catalogue <span className="console-count">{products.length}</span></h2></div><span>{filtered.length} shown</span></div>
        <div className="console-filters"><label><span className="console-sr">Search products</span><input type="search" placeholder="Search products, brands..." value={query} onChange={(e)=>setQuery(e.target.value)} /></label><label><span className="console-sr">Filter category</span><select value={category} onChange={(e)=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map((item)=><option key={item}>{item}</option>)}</select></label><label><span className="console-sr">Filter availability</span><select value={availability} onChange={(e)=>setAvailability(e.target.value)}><option value="all">All availability</option><option>In Stock</option><option>Low Stock</option><option>Out of Stock</option></select></label><button type="button" className="console-text-button" onClick={()=>{setQuery("");setCategory("all");setAvailability("all");}}>Clear filters</button></div>
        {error && <p className="console-error" role="alert">{error} {status === "error" && <button type="button" className="console-text-button" onClick={load}>Try again</button>}</p>}
        {status === "loading" ? <p className="console-state" role="status">Loading products...</p> : status === "ready" && (filtered.length ? <div className="console-table-scroll"><table className="console-table console-products-table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Discount</th><th>Availability</th><th><span className="console-sr">Actions</span></th></tr></thead><tbody>{filtered.map((item)=><tr key={item._id}><td><div className="console-product-cell"><div className="console-product-thumb">{item.image && <img src={toAssetUrl(item.image)} alt="" loading="lazy" onError={(e)=>{e.currentTarget.style.display="none";}} />}</div><div><strong>{item.title}</strong><small>{item.brand || "—"}</small></div></div></td><td>{item.category || "—"}</td><td>₹{Number(item.price || 0).toLocaleString("en-IN")}</td><td>{Number(item.discount || 0)}%</td><td><span className="console-pill">{item.availability || "—"}</span></td><td><div className="console-row-actions"><Link aria-label={`Edit ${item.title}`} to={`/products/${item._id}/edit`}>Edit</Link><button type="button" aria-label={`Delete ${item.title}`} className="console-danger" disabled={pending===item._id} onClick={()=>remove(item)}>{pending===item._id ? "Deleting..." : "Delete"}</button></div></td></tr>)}</tbody></table></div> : <div className="console-empty"><p>{products.length ? "No products match your filters." : "Your catalogue is empty."}</p>{!products.length && <Link to="/products/new">Add your first product →</Link>}</div>)}
      </section>
    </div></main>
  </div>;
}
