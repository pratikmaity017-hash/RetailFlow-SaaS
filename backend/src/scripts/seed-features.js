import mongoose from "mongoose";

import connectDB from "../config/database.js";
import Feature from "../models/feature.model.js";

const features = [
  // Core Retail Features
  {
    code: "product_management",
    name: "Product Management",
    description: "Create, update and manage retail products and variants.",
    type: "core",
    sortOrder: 1,
  },
  {
    code: "inventory_management",
    name: "Inventory Management",
    description: "Track product stock and inventory movements.",
    type: "core",
    sortOrder: 2,
  },
  {
    code: "sales_management",
    name: "Sales Management",
    description: "Create and manage retail sales and transactions.",
    type: "core",
    sortOrder: 3,
  },
  {
    code: "customer_management",
    name: "Customer Management",
    description: "Manage customer profiles and purchase information.",
    type: "core",
    sortOrder: 4,
  },
  {
    code: "supplier_management",
    name: "Supplier Management",
    description: "Manage supplier profiles and relationships.",
    type: "core",
    sortOrder: 5,
  },
  {
    code: "purchase_management",
    name: "Purchase Management",
    description: "Manage stock purchases and supplier purchases.",
    type: "core",
    sortOrder: 6,
  },
  {
    code: "sales_reports",
    name: "Sales Reports",
    description: "View basic sales reports and summaries.",
    type: "core",
    sortOrder: 7,
  },
  {
    code: "returns_management",
    name: "Returns Management",
    description: "Manage customer product returns.",
    type: "core",
    sortOrder: 8,
  },

  // Category-specific Core Features
  {
    code: "batch_tracking",
    name: "Batch Tracking",
    description: "Track product batches and their quantities.",
    type: "core",
    sortOrder: 9,
  },
  {
    code: "expiry_tracking",
    name: "Expiry Tracking",
    description: "Track product expiry dates and expiry status.",
    type: "core",
    sortOrder: 10,
  },
  {
    code: "serial_number_tracking",
    name: "Serial Number Tracking",
    description: "Track unique serial numbers and IMEI identifiers.",
    type: "core",
    sortOrder: 11,
  },
  {
    code: "warranty_management",
    name: "Warranty Management",
    description: "Track product warranty periods and coverage.",
    type: "core",
    sortOrder: 12,
  },
  {
    code: "unit_of_measurement",
    name: "Unit of Measurement",
    description: "Manage product measurement units and quantities.",
    type: "core",
    sortOrder: 13,
  },
  {
    code: "product_compatibility",
    name: "Product Compatibility",
    description: "Manage compatible products and vehicle part fitment.",
    type: "core",
    sortOrder: 14,
  },
  {
    code: "weight_based_pricing",
    name: "Weight-based Pricing",
    description: "Calculate product prices using weight-based quantities.",
    type: "core",
    sortOrder: 15,
  },

  // Advanced Retail Features
  {
    code: "advanced_analytics",
    name: "Advanced Analytics",
    description: "Access advanced business analytics and insights.",
    type: "advanced",
    sortOrder: 20,
  },
  {
    code: "warehouse_management",
    name: "Warehouse Management",
    description: "Manage warehouses and stock across locations.",
    type: "advanced",
    sortOrder: 21,
  },
  {
    code: "product_exchange",
    name: "Product Exchange",
    description: "Manage customer product exchange workflows.",
    type: "advanced",
    sortOrder: 22,
  },
  {
    code: "advanced_inventory_reports",
    name: "Advanced Inventory Reports",
    description: "Access detailed inventory analysis and reports.",
    type: "advanced",
    sortOrder: 23,
  },
];

async function seedFeatures() {
  console.log("\nFeature Seed Started");

  await connectDB();

  console.log("MongoDB connected.");

  const operations = features.map((feature) => ({
    updateOne: {
      filter: { code: feature.code },
      update: {
        $setOnInsert: feature,
      },
      upsert: true,
    },
  }));

  const result = await Feature.bulkWrite(operations);

  console.log("\n---------- SEED RESULT ----------");
  console.log(`Features in catalog: ${features.length}`);
  console.log(`Inserted: ${result.upsertedCount}`);
  console.log(`Already existed: ${features.length - result.upsertedCount}`);
  console.log("\nFeature Seed Completed.");
}

seedFeatures()
  .catch((error) => {
    console.error("\nSEED ERROR:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  });
