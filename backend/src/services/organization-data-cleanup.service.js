import Product from "../models/product.model.js";
import ProductVariant from "../models/product-variant.model.js";
import Inventory from "../models/inventory.model.js";
import StockMovement from "../models/stock-movement.model.js";
import Notification from "../models/notification.model.js";
import OrganizationInvitation from "../models/organization-invitation.model.js";

import SaleItem from "../models/sale-item.model.js";
import PurchaseItem from "../models/purchase-item.model.js";
import ReturnItem from "../models/return-item.model.js";

/**
 * Removes operational organization data while preserving all
 * records required by retained financial history.
 *
 * Financial documents, customer/supplier references, audit history,
 * lifecycle history and webhook events are intentionally preserved.
 */
export async function deleteOrganizationOperationalData({
  organizationId,
  session,
}) {
  if (!organizationId || !session) {
    throw new Error("Organization ID and transaction session are required.");
  }

  const scope = { organization: organizationId };
  const options = { session };

  // Remove temporary communication and unsent lifecycle messages.
  await Notification.deleteMany(scope, options);
  await OrganizationInvitation.deleteMany(scope, options);

  // Remove operational stock records.
  await StockMovement.deleteMany(scope, options);
  await Inventory.deleteMany(scope, options);

  // Determine which catalog records are still referenced by
  // retained sales, purchases and returns.
  const [
    saleProducts,
    purchaseProducts,
    returnProducts,
    saleVariants,
    purchaseVariants,
    returnVariants,
  ] = await Promise.all([
    SaleItem.distinct("product", scope).session(session),
    PurchaseItem.distinct("product", scope).session(session),
    ReturnItem.distinct("product", scope).session(session),

    SaleItem.distinct("variant", scope).session(session),
    PurchaseItem.distinct("variant", scope).session(session),
    ReturnItem.distinct("variant", scope).session(session),
  ]);

  const retainedProductIds = [
    ...new Set(
      [...saleProducts, ...purchaseProducts, ...returnProducts].map(String),
    ),
  ];

  const retainedVariantIds = [
    ...new Set(
      [...saleVariants, ...purchaseVariants, ...returnVariants].map(String),
    ),
  ];

  // Delete only variants not referenced by retained financial records.
  await ProductVariant.deleteMany(
    {
      ...scope,
      _id: {
        $nin: retainedVariantIds,
      },
    },
    options,
  );

  // Delete only products not referenced by retained financial records.
  await Product.deleteMany(
    {
      ...scope,
      _id: {
        $nin: retainedProductIds,
      },
    },
    options,
  );
}
