// Transcribes a voice message the caller is allowed to hear, caches the text on
// the message row, and returns it. Optional: the "Transcribe" menu item only
// appears when the app is built with VITE_ENABLE_TRANSCRIBE=true.
//
// Secret: OPENAI_API_KEY (any Whisper-compatible speech-to-text endpoint works;
// set TRANSCRIBE_URL / TRANSCRIBE_MODEL to point elsewhere).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

  // A client acting as the caller: RLS decides whether they can read the message + audio.
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { authorization: req.headers.get("authorization") ?? "" } },
  });
  const { message_id } = await req.json();
  const { data: msg } = await asUser.from("messages").select("*").eq("id", message_id).maybeSingle();
  if (!msg) return json({ error: "not found" }, 404);
  if (msg.transcription) return json({ text: msg.transcription });

  const { data: audio, error } = await asUser.storage.from("voice").download(msg.audio_path);
  if (error || !audio) return json({ error: "locked" }, 403);

  const form = new FormData();
  const ext = msg.mime_type.includes("mp4") ? "m4a" : "webm";
  form.append("file", new File([audio], `voice.${ext}`, { type: msg.mime_type }));
  form.append("model", Deno.env.get("TRANSCRIBE_MODEL") ?? "gpt-4o-mini-transcribe");
  const res = await fetch(Deno.env.get("TRANSCRIBE_URL") ?? "https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}` },
    body: form,
  });
  if (!res.ok) return json({ error: await res.text() }, 502);
  const { text } = await res.json();

  // Self-destructing messages are never stored as text.
  if (!msg.self_destruct_seconds) {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("messages").update({ transcription: text }).eq("id", msg.id);
  }
  return json({ text });
});
