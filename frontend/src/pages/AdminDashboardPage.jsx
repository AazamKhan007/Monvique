import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import Logo from "../components/Logo";
import "./AdminConsole.css";

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export default function AdminDashboard({ onSessionExpired, onLoggedOut, user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = searchParams.get("tab") === "users" ? "customers" : "overview";
  const logout = async () => { try { await api.logout(); } finally { onLoggedOut(); navigate("/login"); } };
  return (
    <div className="console-app"><header className="console-topbar"><Link to="/products" className="console-wordmark" aria-label="Monvique admin home"><Logo /></Link><div><span className="console-account">{user?.name || "Admin"} <small>Admin</small></span><button type="button" className="console-text-button" onClick={logout}>Sign out</button></div></header><main className="console-page">
      <div className="console-container">
        <div className="console-breadcrumb"><Link to="/products">PRODUCTS</Link><span>/</span><span>ADMIN CONSOLE</span></div>
        <div className="console-heading"><div><p className="console-eyebrow">MONVIQUE / ADMIN</p><h1>Store overview<span>.</span></h1><p>Everything you need to keep your store moving.</p></div><Link className="console-button" to="/products/new">+ Add product</Link></div>
        <nav className="console-nav" aria-label="Admin navigation">
          <button type="button" className={tab === "overview" ? "is-active" : ""} onClick={() => setSearchParams({})}>Overview</button>
          <Link to="/products">Products</Link>
          <button type="button" className={tab === "customers" ? "is-active" : ""} onClick={() => setSearchParams({ tab: "users" })}>Customers</button>
        </nav>
        {tab === "overview" ? <Analytics onSessionExpired={onSessionExpired} /> : <UsersManagement onSessionExpired={onSessionExpired} currentUser={user} />}
      </div>
    </main></div>
  );
}

function Analytics({ onSessionExpired }) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const load = async () => { setStatus("loading"); try { const result = await api.getAnalytics(); setData(result.analytics); setError(""); setStatus("ready"); } catch (err) { if (err.status === 401 && onSessionExpired) { onSessionExpired(); return; } setError(err.message || "Could not load analytics."); setStatus("error"); } };
  useEffect(() => { load(); }, []);
  if (status === "loading") return <p className="console-state" role="status">Loading your store overview...</p>;
  if (status === "error") return <div className="console-state" role="alert"><p>{error}</p><button type="button" className="console-outline" onClick={load}>Try again</button></div>;
  if (!data) return <p className="console-state">No overview data available yet.</p>;
  const inventory = data.inventory || {};
  const metrics = [["Revenue", money(data.totalRevenue), "From recorded orders"], ["Orders", data.totalOrders ?? 0, "Total orders placed"], ["Products", data.totalProducts ?? 0, "In your catalogue"], ["Customers", data.totalUsers ?? 0, "Registered accounts"]];
  return <>
    <div className="console-section-title"><div><p className="console-eyebrow">AT A GLANCE</p><h2>Your store, in numbers</h2></div><span>All time</span></div>
    <div className="console-metrics">{metrics.map(([label, value, note], i) => <article className={`console-metric ${i === 0 ? "console-metric-featured" : ""}`} key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>
    <div className="console-lower"><section className="console-panel"><div className="console-panel-heading"><div><p className="console-eyebrow">STOCK HEALTH</p><h2>Inventory</h2></div><Link to="/products">View products ↗</Link></div><div className="console-inventory">{[["In stock",inventory.inStockCount,"ok"],["Low stock",inventory.lowStockCount,"low"],["Out of stock",inventory.outOfStockCount,"out"]].map(([name,count,color])=><div key={name}><span><i className={`console-dot ${color}`} />{name}</span><strong>{count ?? 0}</strong></div>)}</div><div className="console-sold"><span>Items sold</span><strong>{data.totalItemsSold ?? 0}</strong></div></section>
    <section className="console-panel"><div className="console-panel-heading"><div><p className="console-eyebrow">LATEST ACTIVITY</p><h2>Recent orders</h2></div><span>Up to 10</span></div>{data.recentOrders?.length ? <div className="console-table-scroll"><table className="console-table"><thead><tr><th>Customer</th><th>Order</th><th>Items</th><th>Amount</th></tr></thead><tbody>{data.recentOrders.map((order,i)=><tr key={`${order.orderId || "order"}-${i}`}><td><strong>{order.userName || "Unknown"}</strong><small>{order.email || "—"}</small></td><td>{order.orderId || "—"}</td><td>{Array.isArray(order.items) && order.items.length ? order.items.map((item,j)=><small key={j}>{item.title} × {item.quantity}</small>) : order.totalItems ?? 0}</td><td>{money(order.totalAmount)}</td></tr>)}</tbody></table></div> : <p className="console-empty">Orders will appear here when customers check out.</p>}</section></div>
  </>;
}

function UsersManagement({ onSessionExpired, currentUser }) {
  const [users, setUsers] = useState([]); const [query, setQuery] = useState(""); const [status, setStatus] = useState("loading"); const [error, setError] = useState(""); const [pending, setPending] = useState("");
  const load = async () => { setStatus("loading"); try { const result = await api.getAllUsers(); setUsers(result.users || []); setError(""); setStatus("ready"); } catch (err) { if (err.status === 401 && onSessionExpired) { onSessionExpired(); return; } setError(err.message || "Could not load customers."); setStatus("error"); } };
  useEffect(() => { load(); }, []);
  const filtered = useMemo(() => users.filter((user) => `${user.name || ""} ${user.email || ""}`.toLowerCase().includes(query.toLowerCase().trim())), [users,query]);
  const changeRole = async (user, role) => { if (role === user.role || !window.confirm(`Change ${user.name || user.email}'s role to ${role}?`)) return; setPending(user.id); setError(""); try { await api.updateUserRole(user.id, role); setUsers((items) => items.map((item) => item.id === user.id ? {...item,role} : item)); } catch (err) { if (err.status === 401 && onSessionExpired) { onSessionExpired(); return; } setError(err.message || "Could not update role."); } finally { setPending(""); } };
  const remove = async (user) => { if (!window.confirm(`Delete ${user.name || user.email}? This cannot be undone.`)) return; setPending(user.id); setError(""); try { await api.deleteUser(user.id); setUsers((items) => items.filter((item) => item.id !== user.id)); } catch (err) { if (err.status === 401 && onSessionExpired) { onSessionExpired(); return; } setError(err.message || "Could not delete customer."); } finally { setPending(""); } };
  return <section className="console-panel console-customers"><div className="console-panel-heading console-panel-heading-wrap"><div><p className="console-eyebrow">PEOPLE</p><h2>Customers <span className="console-count">{users.length}</span></h2><p>Manage account roles and access.</p></div><label className="console-search"><span className="console-sr">Search customers</span><input type="search" placeholder="Search name or email" value={query} onChange={(e)=>setQuery(e.target.value)} /></label></div>
    {error && <p className="console-error" role="alert">{error} {status === "error" && <button className="console-text-button" onClick={load}>Try again</button>}</p>}{status === "loading" ? <p className="console-state" role="status">Loading customers...</p> : status === "ready" && (filtered.length ? <div className="console-table-scroll"><table className="console-table"><thead><tr><th>Customer</th><th>Role</th><th>Manage role</th><th>Action</th></tr></thead><tbody>{filtered.map((user)=><tr key={user.id}><td><strong>{user.name || "Unnamed"}</strong><small>{user.email}</small></td><td><span className="console-pill">{user.role}</span></td><td><select aria-label={`Role for ${user.name || user.email}`} value={user.role} disabled={pending===user.id || String(currentUser?.id) === String(user.id)} onChange={(e)=>changeRole(user,e.target.value)}><option value="user">User</option><option value="admin">Admin</option></select></td><td><button type="button" className="console-danger" disabled={pending===user.id || String(currentUser?.id) === String(user.id)} onClick={()=>remove(user)} aria-label={`Delete ${user.name || user.email}`}>Delete</button></td></tr>)}</tbody></table></div> : <p className="console-empty">{query ? "No customers match your search." : "No customers yet."}</p>)}
  </section>;
}
