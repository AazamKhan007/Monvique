const Product = require("../models/product");
const User = require("../models/user");
const { hasCloudinaryConfig, uploadBufferToCloudinary } = require("../cloudinary");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const hasRazorpayConfig = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const razorpayClient = hasRazorpayConfig
  ? new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    })
  : null;

function isAdmin(req) {
  return Boolean(req.session?.user?.role === "admin");
}

function isUser(req) {
  return Boolean(req.session?.user?.role === "user");
}

function sanitizeQuantity(rawValue) {
  const parsed = Number.parseInt(rawValue, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

async function getImageValue(file) {
  if (!file) {
    return "";
  }

  if (file.filename) {
    return `/uploads/${file.filename}`;
  }

  if (file.buffer && file.mimetype) {
    if (hasCloudinaryConfig) {
      const cloudinaryResult = await uploadBufferToCloudinary(file.buffer, {
        public_id: `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
      });

      if (cloudinaryResult?.secure_url) {
        return cloudinaryResult.secure_url;
      }
    }

    return `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
  }

  return "";
}

async function getUserWithCart(userId) {
  if (!userId) {
    return null;
  }

  return User.findById(userId).populate("cart.product");
}

function getPreparedCartItems(user) {
  if (!user || !Array.isArray(user.cart)) {
    return [];
  }

  return user.cart.filter((item) => item.product);
}

function isUnavailable(product) {
  return product?.availability === "Out of Stock";
}

function unavailableCartItem(user) {
  return getPreparedCartItems(user).find((item) => isUnavailable(item.product));
}

function rejectUnavailableCart(user, res) {
  const item = unavailableCartItem(user);
  if (!item) return false;
  res.status(409).json({ message: `${item.product.title} is out of stock. Remove it from your cart to continue.` });
  return true;
}

const inlineImagePattern = /^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]+)$/i;

function toClientProduct(product) {
  if (!product) return product;
  const value = typeof product.toObject === "function" ? product.toObject() : product;
  if (!inlineImagePattern.test(String(value.image || ""))) return value;
  const version = new Date(value.updated_at || value.created_at || 0).getTime() || 0;
  return { ...value, image: `/api/product/${value._id}/image?v=${version}` };
}

function getCartSummary(user) {
  const cartItems = getPreparedCartItems(user);
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cartItems.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  return {
    cartItems,
    totalItems,
    totalAmount,
    cartCount: cartItems.length,
  };
}

function toOrderHistoryItem(product, quantity) {
  const price = Number(product?.price || 0);
  return {
    productId: product?._id,
    title: product?.title || "Untitled product",
    category: product?.category || "",
    brand: product?.brand || "",
    image: product?.image || "",
    price,
    quantity,
    lineTotal: price * quantity,
  };
}

function appendOrderHistory(user, entry) {
  if (!Array.isArray(user.orderHistory)) {
    user.orderHistory = [];
  }

  user.orderHistory.unshift(entry);
}

async function handleGetAllProducts(req, res) {
  try {
    const query = (req.query.q || "").trim();
    const filter = query
      ? {
          $or: [
            { title: { $regex: query, $options: "i" } },
            { category: { $regex: query, $options: "i" } },
            { brand: { $regex: query, $options: "i" } },
          ],
        }
      : {};

    const products = await Product.find(filter).sort({ created_at: -1 });
    return res.json({ products: products.map(toClientProduct) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch products" });
  }
}

async function handleGetProductDetail(req, res) {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    let currentQuantity = 1;
    if (isUser(req)) {
      const user = await getUserWithCart(req.session.user.id);
      const existingItem = user?.cart?.find((item) => String(item.product?._id) === String(id));
      currentQuantity = existingItem ? existingItem.quantity : 1;
    }

    return res.json({ product: toClientProduct(product), currentQuantity });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch product detail" });
  }
}

async function handleGetProductImage(req, res) {
  try {
    const product = await Product.findById(req.params.id).select("image");
    const match = inlineImagePattern.exec(String(product?.image || ""));
    if (!match) return res.status(404).json({ message: "Image not found" });

    const bytes = Buffer.from(match[2], "base64");
    res.set("Cache-Control", "public, max-age=86400");
    res.type(match[1].toLowerCase());
    return res.send(bytes);
  } catch (error) {
    return res.status(404).json({ message: "Image not found" });
  }
}

async function createNewProduct(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Only admin can create product" });
  }

  try {
    const { title, description, category, brand, price, discount, availability } = req.body;
    const image = await getImageValue(req.file);
    const newProduct = new Product({
      title,
      description,
      category,
      brand,
      price,
      discount,
      availability,
      image,
      created_at: new Date(),
    });

    await newProduct.save();
    return res.status(201).json({ product: newProduct });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create product" });
  }
}

async function handleUpdateProductById(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Only admin can update product" });
  }

  try {
    const { id } = req.params;
    const { title, description, category, brand, price, discount, availability } = req.body;
    const updateData = { title, description, category, brand, price, discount, availability, updated_at: new Date() };

    if (req.file) {
      updateData.image = await getImageValue(req.file);
    }

    const updatedProduct = await Product.findByIdAndUpdate(id, updateData, {
      runValidators: true,
      new: true,
    });

    if (!updatedProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    return res.json({ product: updatedProduct });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update product" });
  }
}

async function handleDeleteProductById(req, res) {
  if (!isAdmin(req)) {
    return res.status(403).json({ message: "Only admin can delete product" });
  }

  try {
    const { id } = req.params;
    const deletedProduct = await Product.findByIdAndDelete(id);

    if (!deletedProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete product" });
  }
}

async function handleUpsertCartItem(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can add items to cart" });
  }

  try {
    const { id } = req.params;
    const quantity = sanitizeQuantity(req.body.quantity);

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (isUnavailable(product)) {
      return res.status(409).json({ message: "This product is out of stock" });
    }

    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const existingItem = user.cart.find((item) => String(item.product) === String(id));
    if (existingItem) {
      existingItem.quantity = quantity;
    } else {
      user.cart.push({ product: id, quantity });
    }

    await user.save();
    return res.json({
      success: true,
      cartCount: user.cart.length,
      quantity,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update cart" });
  }
}

async function handleBuyNow(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can buy products" });
  }

  try {
    const { id } = req.params;
    const quantity = sanitizeQuantity(req.body.quantity);

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (isUnavailable(product)) {
      return res.status(409).json({ message: "This product is out of stock" });
    }

    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.cart = [];
    await user.save();

    return res.json({
      checkoutType: "buy-now",
      itemCount: quantity,
      totalAmount: quantity * product.price,
      success: true,
    });
  } catch (error) {
    return res.status(500).json({ message: "Buy now failed" });
  }
}

async function handleGetCart(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can view cart" });
  }

  try {
    const user = await getUserWithCart(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const summary = getCartSummary(user);
    return res.json({
      ...summary,
      cartItems: summary.cartItems.map((item) => ({
        product: toClientProduct(item.product),
        quantity: item.quantity,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch cart" });
  }
}

async function handleUpdateCartQuantity(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can update cart" });
  }

  try {
    const { productId } = req.params;
    const user = await User.findById(req.session.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const existingItem = user.cart.find((item) => String(item.product) === String(productId));
    if (!existingItem) {
      return res.status(404).json({ message: "Cart item not found" });
    }

    const action = req.body.action;
    if (action !== "decrement" && (action === "increment" || sanitizeQuantity(req.body.quantity) > existingItem.quantity)) {
      const product = await Product.findById(productId);
      if (!product) return res.status(404).json({ message: "Product not found" });
      if (isUnavailable(product)) return res.status(409).json({ message: "This product is out of stock" });
    }
    if (action === "increment") {
      existingItem.quantity += 1;
    } else if (action === "decrement") {
      existingItem.quantity = Math.max(1, existingItem.quantity - 1);
    } else {
      existingItem.quantity = sanitizeQuantity(req.body.quantity);
    }

    await user.save();

    const productIds = user.cart.map((item) => item.product);
    const products = await Product.find({ _id: { $in: productIds } }).select("_id price");
    const priceById = new Map(products.map((product) => [String(product._id), product.price]));

    const totalItems = user.cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = user.cart.reduce((sum, item) => {
      const price = priceById.get(String(item.product)) || 0;
      return sum + (price * item.quantity);
    }, 0);

    return res.json({
      productId,
      quantity: existingItem.quantity,
      totalItems,
      totalAmount,
      cartCount: user.cart.length,
    });
  } catch (error) {
    console.error("Cart quantity update failed:", error);
    return res.status(500).json({ message: "Cart quantity update failed" });
  }
}

async function handleRemoveCartItem(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can update cart" });
  }

  try {
    const { productId } = req.params;
    const user = await User.findById(req.session.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.cart = user.cart.filter((item) => String(item.product) !== String(productId));
    await user.save();

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to remove cart item" });
  }
}

async function handleCheckout(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can checkout" });
  }

  try {
    const user = await getUserWithCart(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const { totalItems, totalAmount } = getCartSummary(user);

    if (rejectUnavailableCart(user, res)) return;

    user.cart = [];
    await user.save();

    return res.json({
      checkoutType: "cart",
      itemCount: totalItems,
      totalAmount,
      success: true,
    });
  } catch (error) {
    return res.status(500).json({ message: "Checkout failed" });
  }
}

async function handleCreateCheckoutOrder(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can checkout" });
  }

  if (!hasRazorpayConfig || !razorpayClient) {
    return res.status(500).json({ message: "Razorpay is not configured" });
  }

  try {
    const user = await getUserWithCart(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const { totalItems, totalAmount } = getCartSummary(user);
    if (rejectUnavailableCart(user, res)) return;
    if (totalItems <= 0 || totalAmount <= 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const receiptId = `rcpt_${Date.now()}_${String(req.session.user.id).slice(-6)}`;
    const order = await razorpayClient.orders.create({
      amount: Math.round(totalAmount * 100),
      currency: "INR",
      receipt: receiptId,
      notes: {
        userId: String(req.session.user.id),
        totalItems: String(totalItems),
      },
    });

    return res.json({
      amount: order.amount,
      currency: order.currency,
      itemCount: totalItems,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      success: true,
      totalAmount,
    });
  } catch (error) {
    console.error("Create Razorpay order failed:", error);
    return res.status(500).json({ message: "Failed to initiate payment" });
  }
}

async function handleVerifyCheckoutPayment(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can checkout" });
  }

  if (!hasRazorpayConfig) {
    return res.status(500).json({ message: "Razorpay is not configured" });
  }

  try {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ message: "Incomplete payment response" });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (generatedSignature !== signature) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    const user = await getUserWithCart(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const { cartItems, totalItems, totalAmount } = getCartSummary(user);
    if (!cartItems.length) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const historyItems = cartItems.map((item) => toOrderHistoryItem(item.product, item.quantity));
    appendOrderHistory(user, {
      checkoutType: "cart",
      paymentId,
      orderId,
      totalAmount,
      totalItems,
      items: historyItems,
      purchasedAt: new Date(),
    });

    user.cart = [];
    await user.save();

    return res.json({
      checkoutType: "cart",
      itemCount: totalItems,
      paymentId,
      success: true,
      totalAmount,
    });
  } catch (error) {
    console.error("Verify Razorpay payment failed:", error);
    return res.status(500).json({ message: "Payment verification failed" });
  }
}

async function handleCreateBuyNowOrder(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can buy" });
  }

  if (!hasRazorpayConfig || !razorpayClient) {
    return res.status(500).json({ message: "Razorpay is not configured" });
  }

  try {
    const { id } = req.params;
    const quantity = sanitizeQuantity(req.body.quantity);

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (isUnavailable(product)) {
      return res.status(409).json({ message: "This product is out of stock" });
    }

    const totalAmount = quantity * product.price;
    const receiptId = `buynow_${Date.now()}_${String(req.session.user.id).slice(-6)}`;
    const order = await razorpayClient.orders.create({
      amount: Math.round(totalAmount * 100),
      currency: "INR",
      receipt: receiptId,
      notes: {
        userId: String(req.session.user.id),
        productId: String(id),
        quantity: String(quantity),
      },
    });

    return res.json({
      amount: order.amount,
      currency: order.currency,
      itemCount: quantity,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      success: true,
      totalAmount,
    });
  } catch (error) {
    console.error("Create buy-now order failed:", error);
    return res.status(500).json({ message: "Failed to initiate payment" });
  }
}

async function handleVerifyBuyNowPayment(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can buy" });
  }

  if (!hasRazorpayConfig) {
    return res.status(500).json({ message: "Razorpay is not configured" });
  }

  try {
    const { id } = req.params;
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    const quantity = sanitizeQuantity(req.body.quantity);

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ message: "Incomplete payment response" });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (generatedSignature !== signature) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const totalAmount = Number(product.price || 0) * quantity;
    appendOrderHistory(user, {
      checkoutType: "buy-now",
      paymentId,
      orderId,
      totalAmount,
      totalItems: quantity,
      items: [toOrderHistoryItem(product, quantity)],
      purchasedAt: new Date(),
    });
    await user.save();

    return res.json({
      checkoutType: "buy-now",
      itemCount: quantity,
      paymentId,
      success: true,
      totalAmount,
    });
  } catch (error) {
    console.error("Verify buy-now payment failed:", error);
    return res.status(500).json({ message: "Payment verification failed" });
  }
}

async function handleGetOrderHistory(req, res) {
  if (!isUser(req)) {
    return res.status(403).json({ message: "Only users can access order history" });
  }

  try {
    const user = await User.findById(req.session.user.id).select("orderHistory");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ history: user.orderHistory || [] });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch order history" });
  }
}

module.exports = {
  handleGetAllProducts,
  handleGetProductDetail,
  handleGetProductImage,
  createNewProduct,
  handleUpdateProductById,
  handleDeleteProductById,
  handleUpsertCartItem,
  handleBuyNow,
  handleGetCart,
  handleUpdateCartQuantity,
  handleRemoveCartItem,
  handleCheckout,
  handleCreateCheckoutOrder,
  handleVerifyCheckoutPayment,
  handleCreateBuyNowOrder,
  handleVerifyBuyNowPayment,
  handleGetOrderHistory,
};
