// Permanently deletes the calling user's account: their uploaded voice notes and
// avatar files, then the auth user (which cascades to every row they own).
// Apple requires in-app account deletion for any app with sign-up.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return new Response("unauthorized", { status: 401, headers: cors });

  for (const bucket of ["voice", "avatars"]) {
    // list() is paginated; loop until the folder is empty
    for (;;) {
      const { data: files } = await admin.storage.from(bucket).list(user.id, { limit: 1000 });
      if (!files?.length) break;
      await admin.storage.from(bucket).remove(files.map((f) => `${user.id}/${f.name}`));
    }
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return new Response(error.message, { status: 500, headers: cors });
  return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, "content-type": "application/json" } });
});
