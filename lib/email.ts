import { Resend } from "resend";
import type { Product } from "./products";

let _resend: Resend | null = null;

function getResend(): Resend {
  if (_resend) return _resend;
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY is not set");
  _resend = new Resend(key);
  return _resend;
}

interface SendConfirmationParams {
  to: string;
  firstName: string;
  product: Product;
  orderId: string;
  downloadUrl: string;
}

export async function sendPurchaseConfirmation({
  to,
  firstName,
  product,
  orderId,
  downloadUrl,
}: SendConfirmationParams) {
  const phone = process.env.SUPPORT_PHONE_NUMBER ?? "[PHONE NUMBER PLACEHOLDER]";
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://employeex.ai";
  const upgradeUrl = `${siteUrl}/upgrade`;

  const upgradeBlock =
    product.id === "scout"
      ? `Ready to add autonomous outreach? Upgrade to Hunter: Outreach for $500 — pay the difference only.\n${upgradeUrl}`
      : product.id === "founding_team"
        ? ""
        : `Add more employees to your workforce anytime. Pay the difference only.\n${upgradeUrl}`;

  const text = `Hi ${firstName},

Your purchase is confirmed. Welcome to Employee X.

What you purchased: ${product.name} — ${product.priceLabel}
Order ID: ${orderId}

Download your files here:
${downloadUrl}

This link expires in 48 hours. Download and save your files immediately.

Getting started:
Your package includes a Setup Quickstart guide — start there. It walks you through everything from zero to live in a single session. Your Technical Support Agent is included in your download. When something needs adjusting, tweaking, or fixing — ask it first. It knows the entire system.

Need help with initial setup?
If you need a human walkthrough during your first setup session, call us:
${phone}
Available Monday–Friday, 9am–5pm ET.
This line is for initial technical setup and onboarding only.

${upgradeBlock ? `Upgrade anytime:\n${upgradeBlock}\n\n` : ""}Respectfully,
The Employee X Team
employeex.ai
hello@employeex.ai
`;

  const html = renderHtml({
    firstName,
    productName: product.name,
    priceLabel: product.priceLabel,
    orderId,
    downloadUrl,
    phone,
    upgradeBlock,
  });

  const from =
    process.env.RESEND_FROM_EMAIL ?? "Employee X <hello@employeex.ai>";

  return getResend().emails.send({
    from,
    to,
    subject: "Your Employee X agent is ready — download inside",
    text,
    html,
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderHtml(p: {
  firstName: string;
  productName: string;
  priceLabel: string;
  orderId: string;
  downloadUrl: string;
  phone: string;
  upgradeBlock: string;
}): string {
  const upgradeHtml = p.upgradeBlock
    ? `<p style="margin:24px 0 8px;font-size:14px;color:#9CA3AF;">Upgrade anytime:</p>
       <p style="margin:0 0 24px;font-size:15px;color:#FFFFFF;">${escapeHtml(
         p.upgradeBlock,
       ).replace(/\n/g, "<br/>")}</p>`
    : "";

  return `<!doctype html>
<html>
  <body style="background:#0A0A0A;margin:0;padding:0;font-family:Inter,Arial,sans-serif;color:#FFFFFF;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;padding:32px 0;">
      <tr>
        <td align="center">
          <table width="560" cellpadding="0" cellspacing="0" style="background:#111111;border:1px solid #1F1F1F;border-radius:12px;padding:32px;">
            <tr><td>
              <p style="margin:0;color:#2563EB;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;font-weight:600;">Employee X</p>
              <h1 style="margin:8px 0 24px;font-size:24px;font-weight:700;color:#FFFFFF;">Your agent is ready.</h1>
              <p style="margin:0 0 16px;font-size:16px;color:#FFFFFF;">Hi ${escapeHtml(p.firstName)},</p>
              <p style="margin:0 0 16px;font-size:16px;color:#FFFFFF;">Your purchase is confirmed. Welcome to Employee X.</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#0A0A0A;border:1px solid #1F1F1F;border-radius:8px;padding:16px;margin:16px 0;">
                <tr><td>
                  <p style="margin:0 0 4px;font-size:13px;color:#9CA3AF;">What you purchased</p>
                  <p style="margin:0 0 12px;font-size:16px;color:#FFFFFF;font-weight:600;">${escapeHtml(p.productName)} — ${escapeHtml(p.priceLabel)}</p>
                  <p style="margin:0 0 4px;font-size:13px;color:#9CA3AF;">Order ID</p>
                  <p style="margin:0;font-size:14px;color:#FFFFFF;font-family:monospace;">${escapeHtml(p.orderId)}</p>
                </td></tr>
              </table>
              <p style="margin:24px 0 8px;font-size:14px;color:#9CA3AF;">Download your files here:</p>
              <p style="margin:0 0 8px;">
                <a href="${escapeHtml(p.downloadUrl)}" style="display:inline-block;background:#2563EB;color:#FFFFFF;text-decoration:none;padding:14px 24px;border-radius:8px;font-weight:600;">Download files</a>
              </p>
              <p style="margin:0 0 24px;font-size:13px;color:#9CA3AF;">This link expires in 48 hours. Download and save your files immediately.</p>
              <p style="margin:24px 0 8px;font-size:14px;color:#9CA3AF;">Getting started:</p>
              <p style="margin:0 0 24px;font-size:15px;color:#FFFFFF;">Your package includes a Setup Quickstart guide — start there. It walks you through everything from zero to live in a single session. Your Technical Support Agent is included in your download. When something needs adjusting, tweaking, or fixing — ask it first. It knows the entire system.</p>
              <p style="margin:24px 0 8px;font-size:14px;color:#9CA3AF;">Need help with initial setup?</p>
              <p style="margin:0 0 4px;font-size:15px;color:#FFFFFF;">If you need a human walkthrough during your first setup session, call us:</p>
              <p style="margin:0 0 4px;font-size:18px;color:#FFFFFF;font-weight:600;">📞 ${escapeHtml(p.phone)}</p>
              <p style="margin:0 0 24px;font-size:13px;color:#9CA3AF;">Available Monday–Friday, 9am–5pm ET. This line is for initial technical setup and onboarding only.</p>
              ${upgradeHtml}
              <p style="margin:24px 0 0;font-size:15px;color:#FFFFFF;">Respectfully,<br/>The Employee X Team</p>
              <p style="margin:8px 0 0;font-size:13px;color:#9CA3AF;">employeex.ai · hello@employeex.ai</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
