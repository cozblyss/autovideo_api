// Sends a push notification when a voice message or doorbell ping is inserted.
// Wire it up with two Supabase Database Webhooks (messages INSERT, pings INSERT)
// pointing at this function, with an `x-webhook-secret` header = WEBHOOK_SECRET.
//
// Secrets (supabase secrets set ...):
//   WEBHOOK_SECRET               random string shared with the webhook
//   FIREBASE_SERVICE_ACCOUNT     JSON of a Firebase service account (Android push)
//   APNS_KEY_ID, APNS_TEAM_ID    from your Apple .p8 push key (iOS push)
//   APNS_PRIVATE_KEY             contents of the .p8 file
//   APNS_BUNDLE_ID               e.g. com.yourname.voicechat
//   APNS_SANDBOX                 "true" while testing Xcode debug builds
import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) {
    return new Response("unauthorized", { status: 401 });
  }
  const { table, record } = await req.json();
  if (!record?.recipient_id || !record?.sender_id) return new Response("ignored");

  const { data: muted } = await admin.from("mutes").select("user_id")
    .eq("user_id", record.recipient_id).eq("muted_user_id", record.sender_id).maybeSingle();
  if (muted) return new Response("muted");

  const { data: sender } = await admin.from("profiles").select("display_name")
    .eq("id", record.sender_id).single();
  const name = sender?.display_name ?? "Someone";

  let title = name, body = "🎙 Sent you a voice message";
  if (table === "pings") body = record.urgent ? "🔔‼️ is ringing urgently!" : "🔔 Are you there?";
  else if (record.unlock_at) body = "🎁 Sent you a gift-wrapped message";
  else if (record.self_destruct_seconds) body = "💣 Sent you a self-destructing message";

  const { data: tokens } = await admin.from("push_tokens").select("token, platform")
    .eq("user_id", record.recipient_id);

  const data = { sender_id: record.sender_id, kind: table };
  const results = await Promise.allSettled((tokens ?? []).map(async (t) => {
    const ok = t.platform === "ios"
      ? await sendApns(t.token, title, body, data, table === "pings" && record.urgent)
      : await sendFcm(t.token, title, body, data);
    if (!ok) await admin.from("push_tokens").delete().eq("token", t.token);
  }));
  return Response.json({ sent: results.length });
});

// ── Firebase Cloud Messaging (Android) ────────────────────────────────────
let fcmToken: { value: string; exp: number } | null = null;

async function fcmAccessToken(sa: { client_email: string; private_key: string }) {
  if (fcmToken && fcmToken.exp > Date.now() + 60_000) return fcmToken.value;
  const key = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email).setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt().setExpirationTime("1h").sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const json = await res.json();
  fcmToken = { value: json.access_token, exp: Date.now() + json.expires_in * 1000 };
  return fcmToken.value;
}

/** returns false when the token is dead and should be removed */
async function sendFcm(token: string, title: string, body: string, data: Record<string, string>) {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
  if (!raw) return true;
  const sa = JSON.parse(raw);
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${await fcmAccessToken(sa)}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: {
        token, data,
        notification: { title, body },
        android: { priority: "high", notification: { sound: "default" } },
      },
    }),
  });
  if (res.ok) return true;
  const err = await res.text();
  console.error("fcm", res.status, err);
  return !(res.status === 404 || err.includes("UNREGISTERED"));
}

// ── Apple Push Notification service (iOS) ─────────────────────────────────
let apnsJwt: { value: string; iat: number } | null = null;

async function apnsAuth() {
  // Apple wants the token refreshed at most every 20–60 minutes
  if (apnsJwt && Date.now() - apnsJwt.iat < 40 * 60_000) return apnsJwt.value;
  const key = await importPKCS8(Deno.env.get("APNS_PRIVATE_KEY")!, "ES256");
  const value = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: Deno.env.get("APNS_KEY_ID")! })
    .setIssuer(Deno.env.get("APNS_TEAM_ID")!).setIssuedAt().sign(key);
  apnsJwt = { value, iat: Date.now() };
  return value;
}

async function sendApns(token: string, title: string, body: string, data: Record<string, string>, urgent: boolean) {
  if (!Deno.env.get("APNS_PRIVATE_KEY")) return true;
  const host = Deno.env.get("APNS_SANDBOX") === "true" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
  const res = await fetch(`https://${host}/3/device/${token}`, {
    method: "POST",
    headers: {
      authorization: `bearer ${await apnsAuth()}`,
      "apns-topic": Deno.env.get("APNS_BUNDLE_ID")!,
      "apns-push-type": "alert",
      "apns-priority": "10",
    },
    body: JSON.stringify({
      aps: { alert: { title, body }, sound: "default", "interruption-level": urgent ? "time-sensitive" : "active" },
      ...data,
    }),
  });
  if (res.ok) return true;
  const err = await res.text();
  console.error("apns", res.status, err);
  return !(res.status === 410 || err.includes("BadDeviceToken") || err.includes("Unregistered"));
}
