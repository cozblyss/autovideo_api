import { getStripe } from "./stripe";
import {
  PRODUCTS,
  PRODUCT_ORDER,
  getProductByPriceId,
  type Product,
  type ProductId,
} from "./products";

export interface OwnedProduct {
  product: Product;
  purchasedAt: number;
}

export interface UpgradeOption {
  product: Product;
  differenceCents: number;
  differenceLabel: string;
}

export interface UpgradeSummary {
  email: string;
  owned: Product[];
  available: UpgradeOption[];
  highestOwnedPrice: number;
}

const FOUNDING_TEAM_INCLUDED = new Set<ProductId>([
  "scout",
  "outreach",
  "networker",
  "seo",
  "founding_team",
]);

export async function getUpgradeSummaryForEmail(
  email: string,
): Promise<UpgradeSummary> {
  const stripe = getStripe();
  const normalizedEmail = email.trim().toLowerCase();

  const customers = await stripe.customers.list({
    email: normalizedEmail,
    limit: 10,
  });

  const owned = new Map<ProductId, OwnedProduct>();
  for (const customer of customers.data) {
    const sessions = await stripe.checkout.sessions.list({
      customer: customer.id,
      limit: 50,
    });
    for (const session of sessions.data) {
      if (session.payment_status !== "paid") continue;
      const items = await stripe.checkout.sessions.listLineItems(session.id, {
        limit: 10,
        expand: ["data.price"],
      });
      for (const item of items.data) {
        const priceId =
          typeof item.price === "object" ? item.price?.id : undefined;
        if (!priceId) continue;
        const product = getProductByPriceId(priceId);
        if (!product) continue;
        const purchasedAt = session.created ?? 0;
        const existing = owned.get(product.id);
        if (!existing || existing.purchasedAt < purchasedAt) {
          owned.set(product.id, { product, purchasedAt });
        }
      }
      const upgradeTarget = session.metadata?.upgrade_target_product_id as
        | ProductId
        | undefined;
      if (upgradeTarget && upgradeTarget in PRODUCTS) {
        const product = PRODUCTS[upgradeTarget];
        const purchasedAt = session.created ?? 0;
        const existing = owned.get(product.id);
        if (!existing || existing.purchasedAt < purchasedAt) {
          owned.set(product.id, { product, purchasedAt });
        }
      }
    }
  }

  if (owned.has("founding_team")) {
    for (const id of FOUNDING_TEAM_INCLUDED) {
      if (!owned.has(id)) {
        const ft = owned.get("founding_team");
        owned.set(id, {
          product: PRODUCTS[id],
          purchasedAt: ft?.purchasedAt ?? 0,
        });
      }
    }
  }

  if (owned.has("outreach") && !owned.has("scout")) {
    const o = owned.get("outreach");
    owned.set("scout", {
      product: PRODUCTS.scout,
      purchasedAt: o?.purchasedAt ?? 0,
    });
  }

  const ownedProducts = PRODUCT_ORDER.filter((id) => owned.has(id)).map(
    (id) => PRODUCTS[id],
  );

  const highestOwnedPrice = ownedProducts.reduce(
    (max, p) => (p.price > max ? p.price : max),
    0,
  );

  const available: UpgradeOption[] = PRODUCT_ORDER.filter(
    (id) => !owned.has(id),
  )
    .map((id) => PRODUCTS[id])
    .filter((p) => p.price > highestOwnedPrice)
    .map((product) => {
      const diff = product.price - highestOwnedPrice;
      return {
        product,
        differenceCents: diff * 100,
        differenceLabel: formatUSD(diff),
      };
    });

  return {
    email: normalizedEmail,
    owned: ownedProducts,
    available,
    highestOwnedPrice,
  };
}

export function formatUSD(amount: number): string {
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}
