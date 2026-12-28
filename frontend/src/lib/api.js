const DEFAULT_API_BASE = import.meta.env.DEV
  ? "http://localhost:5000/api"
  : "/api";

function normalizeApiBase(rawBase) {
  const base = String(rawBase || "").trim();
  if (!base) {
    return DEFAULT_API_BASE;
  }

  if (!/^https?:\/\//i.test(base)) {
    return base.replace(/\/+$/, "");
  }

  try {
    const parsed = new URL(base);
    parsed.pathname = "/api";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString().replace(/\/$/, "");
  } catch {
    const withoutTrailingSlash = base.replace(/\/+$/, "");
    return `${withoutTrailingSlash.replace(/\/api$/i, "")}/api`;
  }
}

// Production Vercel rewrites /api to the backend. Keep session cookies on the
// storefront origin even if an older deployment still sets VITE_API_BASE.
const PRIMARY_API_BASE = import.meta.env.DEV
  ? normalizeApiBase(import.meta.env.VITE_API_BASE || DEFAULT_API_BASE)
  : DEFAULT_API_BASE;
const API_BASE_CANDIDATES = [PRIMARY_API_BASE, "/api"].filter((value, index, arr) => arr.indexOf(value) === index);
const API_ORIGIN = /^https?:\/\//i.test(PRIMARY_API_BASE)
  ? PRIMARY_API_BASE.replace(/\/?api\/?$/, "")
  : window.location.origin;

// Cutouts for the current catalogue photos. Match the source image version so
// a new photo uploaded in admin is shown instead of an outdated local cutout.
const CLEAN_PRODUCT_IMAGES = {
  "/api/product/69cb1eeedb5b20d352ced081/image?v=1774920506875": "/products/69cb1eeedb5b20d352ced081.webp",
  "/api/product/69cb1eb1db5b20d352ced07e/image?v=1774920522660": "/products/69cb1eb1db5b20d352ced07e.webp",
  "/api/product/69cb1e69db5b20d352ced07b/image?v=1774920540444": "/products/69cb1e69db5b20d352ced07b.webp",
  "/api/product/69cb1e1fdb5b20d352ced078/image?v=1774953512202": "/products/69cb1e1fdb5b20d352ced078.webp",
  "/api/product/69cb1d7fdb5b20d352ced057/image?v=1774920577983": "/products/69cb1d7fdb5b20d352ced057.webp",
};

export function toAssetUrl(imagePath = "") {
  if (!imagePath) {
    return "";
  }

  const normalizedSlashes = String(imagePath).replace(/\\/g, "/");

  if (!/^data:/i.test(normalizedSlashes)) {
    try {
      const url = new URL(normalizedSlashes, API_ORIGIN);
      const cutout = CLEAN_PRODUCT_IMAGES[`${url.pathname}${url.search}`];
      if (cutout) return cutout;
    } catch {
      // Fall through to the original asset path.
    }
  }

  if (/^https?:\/\//i.test(normalizedSlashes) || /^data:/i.test(normalizedSlashes)) {
    return normalizedSlashes;
  }

  const withoutPublicPrefix = normalizedSlashes.replace(/^\/?public\//i, "/");
  const normalizedPath = withoutPublicPrefix.startsWith("/") ? withoutPublicPrefix : `/${withoutPublicPrefix}`;
  return `${API_ORIGIN}${normalizedPath}`;
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  let lastError = null;

  for (const base of API_BASE_CANDIDATES) {
    try {
      const response = await fetch(`${base}${path}`, {
        credentials: "include",
        ...options,
        headers: {
          ...(options.body != null && !isFormData ? { "Content-Type": "application/json" } : {}),
          ...(options.headers || {}),
        },
      });

      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json") ? await response.json() : {};

      if (response.ok) {
        return payload;
      }

      const error = new Error(payload.message || "Request failed");
      error.status = response.status;

      // Retry with next base only for path/deploy mismatch.
      if (response.status === 404 && payload?.message === "Route not found") {
        lastError = error;
        continue;
      }

      throw error;
    } catch (error) {
      lastError = error;

      // Only repeat safe reads after a network error. A write may have succeeded
      // even when its response was lost, so retrying it could duplicate an order.
      const method = (options.method || "GET").toUpperCase();
      const shouldRetry = !error?.status && (method === "GET" || method === "HEAD");
      if (!shouldRetry) {
        throw error;
      }
    }
  }

  throw lastError || new Error("Request failed");
}

export const api = {
  getMe: () => request("/user/me", { method: "GET" }),
  login: (body) => request("/user/login", { method: "POST", body: JSON.stringify(body) }),
  signup: (body) => request("/user/signup", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/user/logout", { method: "POST" }),
  getProducts: (q = "") => request(`/product${q ? `?q=${encodeURIComponent(q)}` : ""}`, { method: "GET" }),
  getProduct: (id) => request(`/product/${id}`, { method: "GET" }),
  addToCart: (id, quantity) => request(`/product/${id}/cart`, { method: "POST", body: JSON.stringify({ quantity }) }),
  buyNow: (id, quantity) => request(`/product/${id}/buy-now`, { method: "POST", body: JSON.stringify({ quantity }) }),
  getCart: () => request("/product/cart", { method: "GET" }),
  updateCartQty: (productId, action) => request(`/product/cart/${productId}/update`, {
    method: "POST",
    body: JSON.stringify({ action }),
  }),
  removeCartItem: (productId) => request(`/product/cart/${productId}/remove`, { method: "POST" }),
  checkoutCart: () => request("/product/cart/checkout", { method: "POST" }),
  getOrderHistory: () => request("/product/history", { method: "GET" }),
  createCheckoutOrder: () => request("/product/cart/checkout/order", { method: "POST" }),
  verifyCheckoutPayment: (body) => request("/product/cart/checkout/verify", {
    method: "POST",
    body: JSON.stringify(body),
  }),
  createBuyNowOrder: (id, quantity) => request(`/product/${id}/buy-now/order`, {
    method: "POST",
    body: JSON.stringify({ quantity }),
  }),
  verifyBuyNowPayment: (id, body) => request(`/product/${id}/buy-now/verify`, {
    method: "POST",
    body: JSON.stringify(body),
  }),
  createProduct: (formData) => request("/product", { method: "POST", body: formData }),
  updateProduct: (id, formData) => request(`/product/${id}`, { method: "PUT", body: formData }),
  deleteProduct: (id) => request(`/product/${id}`, { method: "DELETE" }),
  getAnalytics: () => request("/admin/analytics", { method: "GET" }),
  getAllUsers: () => request("/admin/users", { method: "GET" }),
  deleteUser: (id) => request(`/admin/users/${id}`, { method: "DELETE" }),
  updateUserRole: (id, role) => request(`/user/${id}/role`, {
    method: "POST",
    body: JSON.stringify({ role }),
  }),
};
