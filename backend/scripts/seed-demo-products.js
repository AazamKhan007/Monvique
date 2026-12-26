// Optional sample catalogue for development and demonstrations.
// Existing records are never modified. Rerunning does not duplicate these items.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");
const Product = require("../models/product");

const brand = "Monvique Demo";
const items = [
  {
    title: "Demo — Everyday Canvas Tote",
    description: "A roomy everyday carryall with a simple silhouette. Sample product for demonstration.",
    category: "Accessories", price: 899, discount: 10,
    image: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Classic Leather Watch",
    description: "A minimal watch with a clean dial and versatile leather-look strap. Sample product.",
    category: "Accessories", price: 2499, discount: 15,
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Everyday Sneakers",
    description: "Casual sneakers designed for easy everyday styling. Sample product for demonstration.",
    category: "Footwear", price: 2799, discount: 12,
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Lightweight Sunglasses",
    description: "An understated frame for a timeless finishing touch. Sample product for demonstration.",
    category: "Accessories", price: 1299, discount: 10,
    image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Wireless Headphones",
    description: "Over-ear headphones with a clean, modern profile. Sample product for demonstration.",
    category: "Electronics", price: 3499, discount: 15,
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Portable Speaker",
    description: "Compact speaker styling for music at home or on the move. Sample product.",
    category: "Electronics", price: 2199, discount: 8,
    image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Relaxed Cotton Tee",
    description: "A versatile casual tee with an easy fit. Sample product for demonstration.",
    category: "Clothing", price: 799, discount: 10,
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80",
  },
  {
    title: "Demo — Everyday Backpack",
    description: "A practical backpack silhouette for daily essentials. Sample product for demonstration.",
    category: "Accessories", price: 1899, discount: 12,
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
  },
];

async function main() {
  if (!process.env.MONGO_URL) {
    throw new Error("Set MONGO_URL in backend/.env or the environment before seeding.");
  }
  const documents = items.map((item) => ({
    ...item, brand, availability: "In Stock", rating: 0, created_at: new Date(),
  }));
  for (const document of documents) {
    const error = new Product(document).validateSync();
    if (error) throw error;
  }
  await mongoose.connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 10000 });
  const result = await Product.bulkWrite(documents.map((document) => ({
    updateOne: {
      filter: { title: document.title, brand },
      update: { $setOnInsert: document },
      upsert: true,
    },
  })));
  console.log(`Added ${result.upsertedCount} demo products. Existing matching products were left unchanged.`);
}

main().catch((error) => {
  console.error("Could not seed demo products:", error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
