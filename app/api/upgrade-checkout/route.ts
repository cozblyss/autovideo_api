import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { PRODUCTS, type ProductId } from "@/lib/products";
import { getUpgradeSummaryForEmail } from "@/lib/upgrade";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { email?: string; productId?: ProductId };
  try {
    body = (await req.json()) as { email?: string; productId?: ProductId };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = body.email?.trim() ?? "";
  const productId = body.productId;

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  if (!productId || !(productId in PRODUCTS)) {
    return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  }

  const target = PRODUCTS[productId];

  let summary;
  try {
    summary = await getUpgradeSummaryForEmail(email);
  } catch (e) {
    console.error("upgrade lookup error", e);
    return NextResponse.json(
      { error: "Could not verify your purchase history." },
      { status: 500 },
    );
  }

  const option = summary.available.find((o) => o.product.id === productId);
  if (!option) {
    return NextResponse.json(
      {
        error:
          "No upgrade available for this product on this account. Refresh and try again.",
      },
      { status: 400 },
    );
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: summary.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: option.differenceCents,
            product_data: {
              name: `Upgrade to ${target.name}`,
              description: `Upgrade credit applied. You only pay the difference (${option.differenceLabel}) to unlock ${target.name}.`,
            },
          },
        },
      ],
      success_url: `${siteUrl}/upgrade?upgrade=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/upgrade?upgrade=cancelled`,
      payment_intent_data: {
        metadata: {
          upgrade_target_product_id: productId,
          upgrade_email: summary.email,
        },
      },
      metadata: {
        upgrade_target_product_id: productId,
        upgrade_email: summary.email,
      },
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a checkout URL" },
        { status: 500 },
      );
    }
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error("upgrade checkout error", e);
    const message = e instanceof Error ? e.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
