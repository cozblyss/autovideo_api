import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && key);

export const supabase = isConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null;

export const FEATURES = {
  transcribe: import.meta.env.VITE_ENABLE_TRANSCRIBE === "true",
  push: import.meta.env.VITE_PUSH_ENABLED === "true",
};

export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "";
export const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL || "/privacy.html";
