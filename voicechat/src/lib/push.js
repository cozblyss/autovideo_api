import { Capacitor } from "@capacitor/core";
import { supabase, FEATURES } from "./supabase";

let currentToken = null;

export function pushSupported() {
  return FEATURES.push && Capacitor.isNativePlatform();
}

export async function pushStatus() {
  if (!pushSupported()) return "unsupported";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  return (await PushNotifications.checkPermissions()).receive;
}

/** Asks for permission (first time), registers with APNs/FCM and saves the token. */
export async function registerPush(userId, onOpenChat) {
  if (!pushSupported()) return "unsupported";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
    perm = await PushNotifications.requestPermissions();
  }
  if (perm.receive !== "granted") return perm.receive;

  await PushNotifications.removeAllListeners();
  await PushNotifications.addListener("registration", async ({ value }) => {
    currentToken = value;
    await supabase.from("push_tokens").upsert({
      token: value, user_id: userId, platform: Capacitor.getPlatform(), updated_at: new Date().toISOString(),
    });
  });
  await PushNotifications.addListener("registrationError", (e) => console.warn("push registration failed", e));
  await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
    const senderId = action.notification?.data?.sender_id;
    if (senderId) onOpenChat?.(senderId);
  });
  await PushNotifications.register();
  return "granted";
}

/** Called on sign-out so this device stops getting the old account's pushes. */
export async function unregisterPush() {
  if (currentToken) await supabase.from("push_tokens").delete().eq("token", currentToken);
  currentToken = null;
}
