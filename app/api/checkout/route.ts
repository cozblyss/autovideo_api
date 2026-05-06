import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { PRODUCTS, getStripePriceId, type ProductId } from "@/lib/products";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let payload: { productId?: ProductId };
  try {
    payload = (await req.json()) as { productId?: ProductId };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const productId = payload.productId;
  if (!productId || !(productId in PRODUCTS)) {
    return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  }

  const priceId = getStripePriceId(productId);
  if (!priceId) {
    return NextResponse.json(
      { error: "Stripe price not configured for this product" },
      { status: 500 },
    );
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${siteUrl}/?purchase=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/?purchase=cancelled#team`,
      allow_promotion_codes: true,
      billing_address_collection: "auto",
      customer_creation: "always",
      payment_intent_data: {
        metadata: { product_id: productId },
      },
      metadata: { product_id: productId },
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a checkout URL" },
        { status: 500 },
      );
    }
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("checkout error", e);
    const message = e instanceof Error ? e.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
