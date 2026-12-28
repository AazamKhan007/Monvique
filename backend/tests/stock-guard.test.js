const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const Product = {};
const User = {};
const originalLoad = Module._load;
// Keep these controller tests independent of MongoDB and payment services.
Module._load = function (name, parent, isMain) {
  if (parent?.filename === require.resolve("../controllers/product")) {
    if (name === "../models/product") return Product;
    if (name === "../models/user") return User;
    if (name === "../cloudinary") return { hasCloudinaryConfig: false };
    if (name === "razorpay") return class Razorpay {};
  }
  return originalLoad.call(this, name, parent, isMain);
};
const { handleUpsertCartItem, handleUpdateCartQuantity, handleCheckout, handleGetAllProducts, handleGetProductImage } = require("../controllers/product");
Module._load = originalLoad;

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function request(params = {}, body = {}) {
  return { params, body, session: { user: { id: "user-id", role: "user" } } };
}

test("out-of-stock product cannot be added to cart", async (context) => {
  const original = Product.findById;
  Product.findById = async () => ({ availability: "Out of Stock" });
  context.after(() => { Product.findById = original; });

  const res = response();
  await handleUpsertCartItem(request({ id: "product-id" }, { quantity: 1 }), res);
  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /out of stock/i);
});

test("out-of-stock cart item blocks checkout without clearing cart", async (context) => {
  const original = User.findById;
  const user = {
    cart: [{ quantity: 1, product: { title: "Unavailable item", availability: "Out of Stock", price: 100 } }],
    save() { throw new Error("checkout should not clear the cart"); },
  };
  User.findById = () => ({ populate: async () => user });
  context.after(() => { User.findById = original; });

  const res = response();
  await handleCheckout(request(), res);
  assert.equal(res.statusCode, 409);
  assert.equal(user.cart.length, 1);
});

test("out-of-stock cart item cannot be incremented", async (context) => {
  const originalProduct = Product.findById;
  const originalUser = User.findById;
  const user = { cart: [{ product: "product-id", quantity: 1 }], save() { throw new Error("quantity should not be saved"); } };
  Product.findById = async () => ({ availability: "Out of Stock" });
  User.findById = async () => user;
  context.after(() => { Product.findById = originalProduct; User.findById = originalUser; });

  const res = response();
  await handleUpdateCartQuantity(request({ productId: "product-id" }, { action: "increment" }), res);
  assert.equal(res.statusCode, 409);
  assert.equal(user.cart[0].quantity, 1);
});

test("product listing returns an image URL and image route returns its bytes", async (context) => {
  const originalFind = Product.find;
  const originalFindById = Product.findById;
  const inlineImage = `data:image/png;base64,${Buffer.from("test image").toString("base64")}`;
  const product = { _id: "product-id", title: "Test", image: inlineImage, created_at: new Date("2026-01-01") };
  Product.find = () => ({ sort: async () => [product] });
  Product.findById = () => ({ select: async () => product });
  context.after(() => { Product.find = originalFind; Product.findById = originalFindById; });

  const listResponse = response();
  await handleGetAllProducts({ query: {} }, listResponse);
  assert.match(listResponse.body.products[0].image, /^\/api\/product\/product-id\/image\?v=/);
  assert.ok(!JSON.stringify(listResponse.body).includes("base64"));

  const imageResponse = { ...response(), set() { return this; }, type(value) { this.contentType = value; return this; }, send(bytes) { this.bytes = bytes; return this; } };
  await handleGetProductImage(request({ id: "product-id" }), imageResponse);
  assert.equal(imageResponse.contentType, "image/png");
  assert.equal(imageResponse.bytes.toString(), "test image");
});
