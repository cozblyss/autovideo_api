import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { supabase } from "./lib/supabase";
import { loadPrefs, savePrefs, imageFileToBlob } from "./lib/prefs";
import { playDoorbell, playMsgSound } from "./lib/sounds";
import { unregisterPush } from "./lib/push";

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

const EXT = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3" };
const signedUrlCache = new Map();

export function AppProvider({ profile, setProfile, children }) {
  const me = profile;
  const [friendships, setFriendships] = useState([]);
  const [people, setPeople] = useState({});
  const [messages, setMessages] = useState([]);
  const [reactions, setReactions] = useState({}); // message_id -> [{ user_id, emoji }]
  const [hidden, setHidden] = useState({});       // message_id -> { hidden_at, purged }
  const [mutes, setMutes] = useState(() => new Set());
  const [blocked, setBlocked] = useState([]);
  const [online, setOnline] = useState(() => new Set());
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [toast, setToast] = useState(null);
  const [ringing, setRinging] = useState(null);
  const [loading, setLoading] = useState(true);

  const prefsRef = useRef(prefs); prefsRef.current = prefs;
  const mutesRef = useRef(mutes); mutesRef.current = mutes;
  const activeChatRef = useRef(null);
  const peopleRef = useRef(people); peopleRef.current = people;

  const showToast = useCallback((text, icon = "ℹ️") => {
    setToast({ text, icon, id: Math.random() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const setPrefs = useCallback((patch) => {
    setPrefsState((p) => { const next = { ...p, ...patch }; savePrefs(next); return next; });
  }, []);

  // ── loading ────────────────────────────────────────────────────────────
  const loadPeople = useCallback(async (ids) => {
    const missing = [...new Set(ids)].filter((id) => id && id !== me.id);
    if (!missing.length) return;
    const { data } = await supabase.from("profiles").select("*").in("id", missing);
    if (data) setPeople((p) => ({ ...p, ...Object.fromEntries(data.map((u) => [u.id, u])) }));
  }, [me.id]);

  const loadFriendships = useCallback(async () => {
    const { data } = await supabase.from("friendships").select("*");
    setFriendships(data || []);
    await loadPeople((data || []).map((f) => (f.requester_id === me.id ? f.addressee_id : f.requester_id)));
  }, [loadPeople, me.id]);

  const loadAll = useCallback(async () => {
    const [msgs, reacts, hid, mut, blk] = await Promise.all([
      supabase.from("messages").select("*").order("created_at", { ascending: true }).limit(2000),
      supabase.from("reactions").select("message_id, user_id, emoji"),
      supabase.from("hidden_messages").select("*"),
      supabase.from("mutes").select("muted_user_id"),
      supabase.rpc("my_blocks"),
      loadFriendships(),
    ]);
    setMessages(msgs.data || []);
    const r = {};
    for (const x of reacts.data || []) (r[x.message_id] ||= []).push(x);
    setReactions(r);
    setHidden(Object.fromEntries((hid.data || []).map((h) => [h.message_id, h])));
    setMutes(new Set((mut.data || []).map((m) => m.muted_user_id)));
    setBlocked(blk.data || []);
    await loadPeople((msgs.data || []).flatMap((m) => [m.sender_id, m.recipient_id]));
    setLoading(false);
  }, [loadFriendships, loadPeople]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Refresh when the app comes back to the foreground (sockets may have slept).
  useEffect(() => {
    let sub;
    const onVisible = () => { if (document.visibilityState === "visible") loadAll(); };
    if (Capacitor.isNativePlatform()) {
      import("@capacitor/app").then(({ App }) => {
        sub = App.addListener("appStateChange", ({ isActive }) => { if (isActive) loadAll(); });
      });
    } else {
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      sub?.then?.((s) => s.remove());
    };
  }, [loadAll]);

  // ── realtime ───────────────────────────────────────────────────────────
  useEffect(() => {
    const ch = supabase.channel(`db-${me.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, ({ eventType, new: row, old }) => {
        if (eventType === "INSERT") {
          setMessages((ms) => (ms.some((m) => m.id === row.id) ? ms : [...ms, row]));
          if (row.sender_id !== me.id) {
            loadPeople([row.sender_id]);
            if (!mutesRef.current.has(row.sender_id)) playMsgSound(prefsRef.current.msgSound);
            if (activeChatRef.current !== row.sender_id) {
              const name = peopleRef.current[row.sender_id]?.display_name || "New message";
              showToast(`${name} sent a voice message`, row.unlock_at ? "🎁" : row.self_destruct_seconds ? "💣" : "🎙");
            }
          }
        } else if (eventType === "UPDATE") {
          setMessages((ms) => ms.map((m) => (m.id === row.id ? { ...m, ...row } : m)));
        } else if (eventType === "DELETE") {
          setMessages((ms) => ms.filter((m) => m.id !== old.id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions" }, ({ eventType, new: row, old }) => {
        setReactions((r) => {
          if (eventType === "INSERT") {
            const list = r[row.message_id] || [];
            if (list.some((x) => x.user_id === row.user_id && x.emoji === row.emoji)) return r;
            return { ...r, [row.message_id]: [...list, row] };
          }
          if (eventType === "DELETE" && old?.message_id) {
            return { ...r, [old.message_id]: (r[old.message_id] || []).filter((x) => !(x.user_id === old.user_id && x.emoji === old.emoji)) };
          }
          return r;
        });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pings" }, ({ new: row }) => {
        if (row.recipient_id !== me.id || mutesRef.current.has(row.sender_id)) return;
        playDoorbell(prefsRef.current.doorbellSound, { rings: 3, urgent: row.urgent });
        setRinging({ from: row.sender_id, urgent: row.urgent, id: row.id });
        setTimeout(() => setRinging((r) => (r?.id === row.id ? null : r)), 5500);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => loadFriendships())
      .subscribe();

    const presence = supabase.channel("online", { config: { presence: { key: me.id } } });
    presence
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(presence.presenceState()))))
      .subscribe((status) => { if (status === "SUBSCRIBED") presence.track({ at: Date.now() }); });

    return () => { supabase.removeChannel(ch); supabase.removeChannel(presence); };
  }, [me.id, loadFriendships, loadPeople, showToast]);

  // ── self-destruct timers ───────────────────────────────────────────────
  useEffect(() => {
    const timers = messages.filter((m) => m.destroy_at).map((m) => setTimeout(async () => {
      setMessages((ms) => ms.filter((x) => x.id !== m.id));
      await supabase.storage.from("voice").remove([m.audio_path]);
      await supabase.rpc("destroy_message", { mid: m.id });
    }, Math.max(0, new Date(m.destroy_at) - Date.now())));
    return () => timers.forEach(clearTimeout);
  }, [messages]);

  // ── derived ────────────────────────────────────────────────────────────
  const derived = useMemo(() => {
    const other = (f) => (f.requester_id === me.id ? f.addressee_id : f.requester_id);
    const friends = friendships.filter((f) => f.status === "accepted")
      .map((f) => ({ ...(people[other(f)] || { id: other(f), display_name: "…", color: "#888" }), friendshipId: f.id }))
      .sort((a, b) => a.display_name.localeCompare(b.display_name));
    const incoming = friendships.filter((f) => f.status === "pending" && f.addressee_id === me.id)
      .map((f) => ({ ...people[f.requester_id], friendshipId: f.id })).filter((p) => p.id);
    const outgoing = friendships.filter((f) => f.status === "pending" && f.requester_id === me.id)
      .map((f) => ({ ...people[f.addressee_id], friendshipId: f.id })).filter((p) => p.id);
    const byChat = {};
    for (const m of messages) {
      if (hidden[m.id]) continue;
      const o = m.sender_id === me.id ? m.recipient_id : m.sender_id;
      (byChat[o] ||= []).push(m);
    }
    const trash = messages.filter((m) => hidden[m.id] && !hidden[m.id].purged)
      .map((m) => ({ ...m, hidden_at: hidden[m.id].hidden_at }));
    return { friends, incoming, outgoing, byChat, trash };
  }, [friendships, people, messages, hidden, me.id]);

  // ── actions ────────────────────────────────────────────────────────────
  const actions = useMemo(() => ({
    setActiveChat: (id) => { activeChatRef.current = id; },

    async addFriend(username) {
      const uname = username.trim().replace(/^@/, "").toLowerCase();
      const { data } = await supabase.rpc("find_user", { uname });
      const target = data?.[0];
      if (!target) throw new Error("No one with that username");
      const existing = friendships.find((f) => [f.requester_id, f.addressee_id].includes(target.id));
      if (existing?.status === "accepted") throw new Error(`You're already friends with ${target.display_name}`);
      if (existing && existing.addressee_id === me.id) {
        await supabase.from("friendships").update({ status: "accepted" }).eq("id", existing.id);
      } else if (!existing) {
        const { error } = await supabase.from("friendships").insert({ requester_id: me.id, addressee_id: target.id });
        if (error) throw new Error("Couldn't send the request");
      }
      setPeople((p) => ({ ...p, [target.id]: target }));
      await loadFriendships();
      return target;
    },
    async acceptFriend(friendshipId) {
      await supabase.from("friendships").update({ status: "accepted" }).eq("id", friendshipId);
      await loadFriendships();
    },
    async removeFriendship(friendshipId) {
      await supabase.from("friendships").delete().eq("id", friendshipId);
      await loadFriendships();
    },
    async block(userId) {
      await supabase.rpc("block_user", { target: userId });
      const { data } = await supabase.rpc("my_blocks");
      setBlocked(data || []);
      await loadFriendships();
    },
    async unblock(userId) {
      await supabase.from("blocks").delete().eq("blocker_id", me.id).eq("blocked_id", userId);
      setBlocked((b) => b.filter((u) => u.id !== userId));
    },
    async toggleMute(userId) {
      if (mutes.has(userId)) {
        await supabase.from("mutes").delete().eq("user_id", me.id).eq("muted_user_id", userId);
        setMutes((s) => { const n = new Set(s); n.delete(userId); return n; });
      } else {
        await supabase.from("mutes").insert({ user_id: me.id, muted_user_id: userId });
        setMutes((s) => new Set(s).add(userId));
      }
    },
    async report(userId, reason, messageId = null) {
      const { error } = await supabase.from("reports").insert({
        reporter_id: me.id, reported_user_id: userId, message_id: messageId, reason,
      });
      if (error) throw error;
    },

    async sendVoice(toId, rec, { selfDestruct = null, unlockAt = null } = {}) {
      const id = crypto.randomUUID();
      const path = `${me.id}/${id}.${EXT[rec.mime] || "webm"}`;
      const row = {
        id, sender_id: me.id, recipient_id: toId, audio_path: path, mime_type: rec.mime,
        duration: Math.max(1, Math.round(rec.duration * 10) / 10), waveform: rec.waveform,
        self_destruct_seconds: selfDestruct, unlock_at: unlockAt ? new Date(unlockAt).toISOString() : null,
      };
      setMessages((ms) => [...ms, { ...row, created_at: new Date().toISOString(), _sending: true }]);
      const up = await supabase.storage.from("voice").upload(path, rec.blob, { contentType: rec.mime });
      const ins = up.error ? up : await supabase.from("messages").insert(row).select().single();
      if (ins.error) {
        if (!up.error) await supabase.storage.from("voice").remove([path]);
        setMessages((ms) => ms.filter((m) => m.id !== id));
        showToast("Message failed to send — check your connection", "⚠️");
        return;
      }
      setMessages((ms) => ms.map((m) => (m.id === id ? ins.data : m)));
    },
    async react(messageId, emoji) {
      setReactions((r) => {
        const list = r[messageId] || [];
        if (list.some((x) => x.user_id === me.id && x.emoji === emoji)) return r;
        return { ...r, [messageId]: [...list, { message_id: messageId, user_id: me.id, emoji }] };
      });
      await supabase.from("reactions").upsert({ message_id: messageId, user_id: me.id, emoji }, { ignoreDuplicates: true });
    },
    async unreact(messageId, emoji) {
      setReactions((r) => ({ ...r, [messageId]: (r[messageId] || []).filter((x) => !(x.user_id === me.id && x.emoji === emoji)) }));
      await supabase.from("reactions").delete().match({ message_id: messageId, user_id: me.id, emoji });
    },
    async hideMessage(messageId) {
      const h = { user_id: me.id, message_id: messageId, hidden_at: new Date().toISOString(), purged: false };
      setHidden((x) => ({ ...x, [messageId]: h }));
      await supabase.from("hidden_messages").upsert(h);
    },
    async restoreMessage(messageId) {
      setHidden((x) => { const n = { ...x }; delete n[messageId]; return n; });
      await supabase.from("hidden_messages").delete().eq("user_id", me.id).eq("message_id", messageId);
    },
    async emptyTrash() {
      setHidden((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { ...v, purged: true }])));
      await supabase.from("hidden_messages").update({ purged: true }).eq("user_id", me.id).eq("purged", false);
    },
    async unsend(msg) {
      setMessages((ms) => ms.filter((m) => m.id !== msg.id));
      await supabase.storage.from("voice").remove([msg.audio_path]);
      await supabase.from("messages").delete().eq("id", msg.id);
    },
    async ring(toId, urgent) {
      const { error } = await supabase.from("pings").insert({ sender_id: me.id, recipient_id: toId, urgent });
      if (error) throw new Error("You can ring once a minute");
    },
    async markHeard(msg) {
      if (msg.recipient_id !== me.id || (msg.heard_at && !msg.self_destruct_seconds)) return;
      const { data } = await supabase.rpc("mark_heard", { mid: msg.id });
      if (data?.id) setMessages((ms) => ms.map((m) => (m.id === data.id ? { ...m, ...data } : m)));
    },
    async audioUrl(path) {
      const hit = signedUrlCache.get(path);
      if (hit && hit.exp > Date.now()) return hit.url;
      const { data, error } = await supabase.storage.from("voice").createSignedUrl(path, 3600);
      if (error) throw error;
      signedUrlCache.set(path, { url: data.signedUrl, exp: Date.now() + 3500_000 });
      return data.signedUrl;
    },
    async transcribe(messageId) {
      const { data, error } = await supabase.functions.invoke("transcribe", { body: { message_id: messageId } });
      if (error) throw error;
      setMessages((ms) => ms.map((m) => (m.id === messageId ? { ...m, transcription: data.text } : m)));
      return data.text;
    },

    async updateProfile(patch) {
      const { data, error } = await supabase.from("profiles").update(patch).eq("id", me.id).select().single();
      if (error) throw error;
      setProfile(data);
    },
    async uploadAvatar(file) {
      const blob = await imageFileToBlob(file, 512);
      const path = `${me.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const old = me.avatar_url?.split("/avatars/")[1];
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      await actions.updateProfile({ avatar_url: url });
      if (old) supabase.storage.from("avatars").remove([decodeURIComponent(old)]);
    },
    async removeAvatar() {
      const old = me.avatar_url?.split("/avatars/")[1];
      await actions.updateProfile({ avatar_url: null });
      if (old) supabase.storage.from("avatars").remove([decodeURIComponent(old)]);
    },
    async signOut() {
      await unregisterPush();
      await supabase.auth.signOut();
    },
    async deleteAccount() {
      await unregisterPush();
      const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
      if (error) throw error;
      await supabase.auth.signOut();
    },
  }), [friendships, mutes, me, loadFriendships, setProfile, showToast]);

  const value = {
    me, people, messages, reactions, hidden, mutes, blocked, online, prefs, setPrefs,
    toast, showToast, ringing, setRinging, loading, ...derived, ...actions,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
