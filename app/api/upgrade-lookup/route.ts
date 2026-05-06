import { NextResponse } from "next/server";
import { getUpgradeSummaryForEmail } from "@/lib/upgrade";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { email?: string };
  try {
    body = (await req.json()) as { email?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = body.email?.trim() ?? "";
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const summary = await getUpgradeSummaryForEmail(email);
    return NextResponse.json({
      email: summary.email,
      owned: summary.owned.map((p) => ({
        id: p.id,
        name: p.name,
        priceLabel: p.priceLabel,
      })),
      available: summary.available.map((opt) => ({
        id: opt.product.id,
        name: opt.product.name,
        priceLabel: opt.product.priceLabel,
        differenceLabel: opt.differenceLabel,
      })),
    });
  } catch (e) {
    console.error("upgrade lookup error", e);
    return NextResponse.json(
      { error: "Could not look up your account right now." },
      { status: 500 },
    );
  }
}
