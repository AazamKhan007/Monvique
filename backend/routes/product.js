const express = require("express");
const {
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
} = require("../controllers/product");
const { upload } = require("../upload");
const { ensureAuthenticated, ensureAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", handleGetAllProducts);
router.get("/cart", ensureAuthenticated, handleGetCart);
router.post("/cart/:productId/update", ensureAuthenticated, handleUpdateCartQuantity);
router.post("/cart/:productId/remove", ensureAuthenticated, handleRemoveCartItem);
router.post("/cart/checkout", ensureAuthenticated, handleCheckout);
router.post("/cart/checkout/order", ensureAuthenticated, handleCreateCheckoutOrder);
router.post("/cart/checkout/verify", ensureAuthenticated, handleVerifyCheckoutPayment);
router.get("/history", ensureAuthenticated, handleGetOrderHistory);
router.get("/:id/image", handleGetProductImage);
router.get("/:id", handleGetProductDetail);
router.post("/:id/cart", ensureAuthenticated, handleUpsertCartItem);
router.post("/:id/buy-now/order", ensureAuthenticated, handleCreateBuyNowOrder);
router.post("/:id/buy-now/verify", ensureAuthenticated, handleVerifyBuyNowPayment);
router.post("/:id/buy-now", ensureAuthenticated, handleBuyNow);


router.post("/", ensureAdmin, upload.single("image"), createNewProduct);
router.put("/:id", ensureAdmin, upload.single("image"), handleUpdateProductById);
router.delete("/:id", ensureAdmin, handleDeleteProductById);

module.exports = router;
