import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { sendPurchaseConfirmation } from "@/lib/email";
import { createSignedDownloadUrl } from "@/lib/r2";
import { getProductByPriceId, PRODUCTS, type ProductId } from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) {
    return NextResponse.json(
      { error: "Webhook signature or secret missing" },
      { status: 400 },
    );
  }

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, sig, secret);
  } catch (e) {
    console.error("Stripe webhook signature failed", e);
    const message = e instanceof Error ? e.message : "Invalid signature";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      await handleCheckoutCompleted(event.data.object);
    }
  } catch (e) {
    console.error("Webhook handler error", e);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const stripe = getStripe();
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 5,
    expand: ["data.price"],
  });

  const priceId =
    typeof lineItems.data[0]?.price === "object"
      ? lineItems.data[0]?.price?.id
      : undefined;

  const upgradeTargetId = session.metadata?.upgrade_target_product_id as
    | ProductId
    | undefined;

  let product: ReturnType<typeof getProductByPriceId> | undefined;
  if (upgradeTargetId && upgradeTargetId in PRODUCTS) {
    product = PRODUCTS[upgradeTargetId];
  } else if (priceId) {
    product = getProductByPriceId(priceId);
  }
  if (!product) {
    const metaId = session.metadata?.product_id as ProductId | undefined;
    if (metaId && metaId in PRODUCTS) {
      product = PRODUCTS[metaId];
    }
  }

  if (!product) {
    console.error("Could not resolve product for session", session.id);
    return;
  }

  const email =
    session.customer_details?.email ?? session.customer_email ?? null;
  if (!email) {
    console.error("No customer email on session", session.id);
    return;
  }

  const fullName = session.customer_details?.name ?? "";
  const firstName = fullName.split(" ")[0] || "there";

  const downloadUrl = await createSignedDownloadUrl(product.fileKey);

  await sendPurchaseConfirmation({
    to: email,
    firstName,
    product,
    orderId: session.id,
    downloadUrl,
  });
}
