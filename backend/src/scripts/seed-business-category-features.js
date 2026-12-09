import mongoose from "mongoose";

import connectDB from "../config/database.js";
import BusinessCategory from "../models/business-category.model.js";
import Feature from "../models/feature.model.js";
import BusinessCategoryFeature from "../models/business-category-feature.model.js";

// Common Core Features available for all business categories.
const commonCoreFeatureCodes = [
  "product_management",
  "inventory_management",
  "sales_management",
  "customer_management",
  "supplier_management",
  "purchase_management",
  "sales_reports",
  "returns_management",
];

// Category-specific Core Features.
// Advanced features are intentionally excluded.
const categorySpecificFeatures = {
  "grocery-supermarket": [
    "batch_tracking",
    "expiry_tracking",
    "unit_of_measurement",
    "weight_based_pricing",
  ],

  electronics: ["serial_number_tracking", "warranty_management"],

  "mobile-accessories": ["serial_number_tracking", "warranty_management"],

  "pharmacy-medical": ["batch_tracking", "expiry_tracking"],

  "cosmetics-beauty": ["batch_tracking", "expiry_tracking"],

  "hardware-construction": ["unit_of_measurement"],

  "jewelry-accessories": ["weight_based_pricing"],

  "home-kitchen": ["warranty_management"],

  "automobile-parts": ["product_compatibility"],

  "food-beverage": [
    "batch_tracking",
    "expiry_tracking",
    "unit_of_measurement",
    "weight_based_pricing",
  ],
};

async function seedBusinessCategoryFeatures() {
  console.log("\nBusiness Category Feature Seed Started");

  await connectDB();

  console.log("MongoDB connected.");

  const categories = await BusinessCategory.find({
    status: "active",
  }).select("_id name slug");

  if (categories.length === 0) {
    throw new Error("No active business categories found.");
  }

  const allFeatureCodes = [
    ...new Set([
      ...commonCoreFeatureCodes,
      ...Object.values(categorySpecificFeatures).flat(),
    ]),
  ];

  const features = await Feature.find({
    code: { $in: allFeatureCodes },
    type: "core",
    status: "active",
  }).select("_id code");

  const featureMap = new Map(
    features.map((feature) => [feature.code, feature._id]),
  );

  const missingCodes = allFeatureCodes.filter((code) => !featureMap.has(code));

  if (missingCodes.length > 0) {
    throw new Error(
      `Core features not found or inactive: ${missingCodes.join(", ")}`,
    );
  }

  const operations = [];

  for (const category of categories) {
    const categorySpecificCodes = categorySpecificFeatures[category.slug] ?? [];

    const eligibleFeatureCodes = [
      ...commonCoreFeatureCodes,
      ...categorySpecificCodes,
    ];

    for (const featureCode of eligibleFeatureCodes) {
      operations.push({
        updateOne: {
          filter: {
            businessCategory: category._id,
            feature: featureMap.get(featureCode),
          },
          update: {
            $set: {
              status: "active",
            },
            $setOnInsert: {
              businessCategory: category._id,
              feature: featureMap.get(featureCode),
            },
          },
          upsert: true,
        },
      });
    }
  }

  const result = await BusinessCategoryFeature.bulkWrite(operations);

  console.log("\n---------- SEED RESULT ----------");
  console.log(`Active categories: ${categories.length}`);
  console.log(`Common Core Features: ${commonCoreFeatureCodes.length}`);
  console.log(
    `Category-specific Core Features: ${allFeatureCodes.length - commonCoreFeatureCodes.length}`,
  );
  console.log(`Total Core Features: ${allFeatureCodes.length}`);
  console.log(`Total mappings checked: ${operations.length}`);
  console.log(`Inserted mappings: ${result.upsertedCount}`);
  console.log(`Updated mappings: ${result.modifiedCount}`);

  console.log("\nBusiness Category Feature Seed Completed.");
}

seedBusinessCategoryFeatures()
  .catch((error) => {
    console.error("\nSEED ERROR:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("MongoDB disconnected.");
  });
