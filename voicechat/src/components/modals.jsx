import { useState } from "react";
import { useApp } from "../state";
import { MSG_SOUNDS, DOORBELL_SOUNDS, playMsgSound, playDoorbell } from "../lib/sounds";
import { Avatar, Sheet, Dialog, Button, TextInput, ListButton, FONT, SERIF, MONO } from "./ui";

export function ContactOptionsModal({ contact, onClose, onOpenChat, onGift, onSelfDestruct, onReport }) {
  const app = useApp();
  const online = app.online.has(contact.id);
  const muted = app.mutes.has(contact.id);
  const [confirm, setConfirm] = useState(null); // "block" | "remove"

  const ring = async () => {
    onClose();
    try { await app.ring(contact.id, false); app.showToast(`Rang ${contact.display_name}'s doorbell`, "🔔"); }
    catch (e) { app.showToast(e.message, "⏳"); }
  };

  return (
    <Sheet onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
        <Avatar user={contact} size={52} />
        <div>
          <div style={{ fontWeight: 700, color: "#fff", fontSize: 17 }}>{contact.display_name}</div>
          <div style={{ fontSize: 12, color: "#ffffff66", marginTop: 2 }}>@{contact.username}</div>
          <div style={{ fontSize: 12, color: online ? "#2ecc71" : "#ffffff44", fontFamily: SERIF, marginTop: 2 }}>
            {online ? "● online now" : "● offline"}
          </div>
        </div>
      </div>

      {confirm ? (
        <div style={{ padding: "4px 4px 8px" }}>
          <p style={{ color: "#ffffffbb", fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
            {confirm === "block"
              ? `Block ${contact.display_name}? They won't be able to message or ring you, and they'll be removed from your friends. You can unblock them in Settings.`
              : `Remove ${contact.display_name} from your friends? You can add them again later.`}
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <Button variant="ghost" style={{ flex: 1 }} onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant="danger" style={{ flex: 2 }} onClick={async () => {
              onClose();
              if (confirm === "block") await app.block(contact.id);
              else await app.removeFriendship(contact.friendshipId);
              app.showToast(confirm === "block" ? `${contact.display_name} blocked` : "Friend removed", "✓");
            }}>{confirm === "block" ? "Block" : "Remove"}</Button>
          </div>
        </div>
      ) : (
        <>
          <ListButton icon="🎙" label="Send Voice Message" sub="Record up to 30 seconds" onClick={onOpenChat} />
          <ListButton icon="🎁" label="Send Gift-Wrapped Message" sub="Locked until a time you choose" onClick={() => onGift(contact)} />
          <ListButton icon="💣" label="Send Self-Destructing Message" sub="Auto-deletes after it's heard" danger onClick={() => onSelfDestruct(contact)} />
          <ListButton icon="🔔" label="Send Doorbell Ping" sub={'"Are you there?"'} onClick={ring} />
          <ListButton icon={muted ? "🔔" : "🔇"} label={muted ? "Unmute Notifications" : "Mute Notifications"}
            sub={muted ? "Get alerts from this friend again" : "Silence alerts from this friend"}
            onClick={() => { app.toggleMute(contact.id); onClose(); }} />
          <ListButton icon="👋" label="Remove Friend" sub="Take them off your list" onClick={() => setConfirm("remove")} />
          <ListButton icon="🚩" label="Report" sub="Tell us about abuse or spam" danger onClick={() => onReport({ user: contact })} />
          <ListButton icon="⛔" label="Block" sub="They can't contact you" danger onClick={() => setConfirm("block")} />
        </>
      )}
    </Sheet>
  );
}

export function SelfDestructModal({ contact, onClose, onArm }) {
  const [timer, setTimer] = useState(5);
  return (
    <Dialog onClose={onClose} danger>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 28 }}>💣</span>
        <div>
          <div style={{ color: "#FF6B6B", fontWeight: 700, fontSize: 17 }}>Self-Destructing Message</div>
          <div style={{ color: "#ffffff55", fontSize: 12 }}>to {contact.display_name}</div>
        </div>
      </div>
      <p style={{ color: "#ffffff88", fontSize: 13, lineHeight: 1.6, margin: "12px 0 20px" }}>
        Your next voice message to {contact.display_name} deletes itself after they listen. They get one play — once it's heard, it's gone for both of you.
      </p>
      <div style={{ color: "#ffffffbb", fontSize: 12, fontFamily: SERIF, marginBottom: 10 }}>SELF-DESTRUCT DELAY AFTER PLAYBACK</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {[3, 5, 10, 30].map((s) => (
          <button key={s} onClick={() => setTimer(s)} style={{
            flex: 1, padding: "10px 0", borderRadius: 12, cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: MONO,
            background: timer === s ? "#FF6B6B" : "#ffffff0d", border: `1px solid ${timer === s ? "#FF6B6B" : "#ffffff22"}`,
            color: timer === s ? "#fff" : "#ffffffbb",
          }}>{s}s</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</Button>
        <Button variant="danger" style={{ flex: 2 }} onClick={() => onArm(timer)}>💣 Arm & Record</Button>
      </div>
    </Dialog>
  );
}

function toLocalInput(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function GiftMessageModal({ contact, onClose, onWrap }) {
  const [when, setWhen] = useState("");
  const valid = when && new Date(when).getTime() > Date.now() + 30_000;
  const presets = [
    { label: "In 1 hour", d: () => new Date(Date.now() + 3600_000) },
    { label: "Tonight 8pm", d: () => { const d = new Date(); d.setHours(20, 0, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return d; } },
    { label: "Tomorrow 9am", d: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; } },
  ];
  return (
    <Dialog onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 28 }}>🎁</span>
        <div>
          <div style={{ color: "#fff", fontWeight: 700, fontSize: 17 }}>Gift-Wrapped Message</div>
          <div style={{ color: "#ffffff55", fontSize: 12 }}>to {contact.display_name}</div>
        </div>
      </div>
      <p style={{ color: "#ffffff88", fontSize: 13, lineHeight: 1.6, margin: "12px 0 16px" }}>
        Record a voice message that stays locked until your chosen time. {contact.display_name} will see it waiting — but can't open it early.
      </p>
      <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
        {presets.map((p) => (
          <button key={p.label} onClick={() => setWhen(toLocalInput(p.d()))} style={{
            padding: "6px 10px", borderRadius: 10, background: "#ffffff0d", border: "1px solid #ffffff22",
            color: "#ffffffcc", fontSize: 12, cursor: "pointer", fontFamily: FONT,
          }}>{p.label}</button>
        ))}
      </div>
      <div style={{ color: "#ffffffbb", fontSize: 12, fontFamily: SERIF, marginBottom: 8 }}>UNLOCK DATE & TIME</div>
      <TextInput type="datetime-local" value={when} min={toLocalInput(new Date())}
        onChange={(e) => setWhen(e.target.value)} style={{ marginBottom: 16, colorScheme: "dark" }} />
      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</Button>
        <Button style={{ flex: 2 }} disabled={!valid} onClick={() => valid && onWrap(new Date(when))}>🎙 Wrap & Record</Button>
      </div>
    </Dialog>
  );
}

export function SoundPickerModal({ type, current, onClose, onSelect }) {
  const sounds = type === "message" ? MSG_SOUNDS : DOORBELL_SOUNDS;
  return (
    <Sheet onClose={onClose} z={300}>
      <div style={{ fontWeight: 700, color: "#fff", fontSize: 17, marginBottom: 4 }}>{type === "message" ? "Message Sound" : "Doorbell Sound"}</div>
      <div style={{ fontSize: 13, color: "#ffffff55", marginBottom: 20 }}>Tap to preview · selection saves automatically</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {sounds.map((s) => (
          <button key={s.id} onClick={() => { type === "message" ? playMsgSound(s.id) : playDoorbell(s.id); onSelect(s.id); }} style={{
            display: "flex", alignItems: "center", gap: 14, borderRadius: 14, padding: "12px 14px", cursor: "pointer", textAlign: "left",
            background: current === s.id ? "rgba(255,159,67,0.15)" : "rgba(255,255,255,0.05)",
            border: `1px solid ${current === s.id ? "rgba(255,159,67,0.4)" : "rgba(255,255,255,0.1)"}`,
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10, flexShrink: 0, fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
              background: current === s.id ? "rgba(255,159,67,0.25)" : "rgba(255,255,255,0.08)",
            }}>{s.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>{s.label}</div>
              <div style={{ color: "#ffffff44", fontSize: 12, marginTop: 1 }}>{s.desc}</div>
            </div>
            {current === s.id && (
              <div style={{
                width: 20, height: 20, borderRadius: "50%", background: "#FF9F43", display: "flex",
                alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff", fontWeight: 700,
              }}>✓</div>
            )}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export const STOCK_BGS = [
  { id: "dark", label: "Midnight", style: { background: "#13132a" } },
  { id: "aurora", label: "Aurora", style: { background: "linear-gradient(160deg, #0f2027, #203a43, #2c5364)" } },
  { id: "dusk", label: "Dusk", style: { background: "linear-gradient(160deg, #1a1a2e, #16213e, #0f3460)" } },
  { id: "ember", label: "Ember", style: { background: "linear-gradient(160deg, #1a0a00, #3d1a00, #7a2e00)" } },
  { id: "forest", label: "Forest", style: { background: "linear-gradient(160deg, #0a1a0a, #0d2b0d, #1a4a1a)" } },
  { id: "rose", label: "Rose", style: { background: "linear-gradient(160deg, #1a0a10, #2d0d1a, #4a1a2e)" } },
  { id: "slate", label: "Slate", style: { background: "linear-gradient(160deg, #1a1a1a, #2d2d2d, #1a1a1a)" } },
  { id: "cosmos", label: "Cosmos", style: { background: "linear-gradient(160deg, #0a0010, #1a0030, #0d0020)" } },
];

export function bgStyle(chatBg) {
  if (chatBg?.url) return { background: `#13132a center / cover no-repeat url("${chatBg.url}")` };
  return STOCK_BGS.find((b) => b.id === chatBg?.id)?.style || { background: "#13132a" };
}

export function BgPickerModal({ current, onClose, onSelect, onUpload }) {
  return (
    <Sheet onClose={onClose} z={300}>
      <div style={{ fontWeight: 700, color: "#fff", fontSize: 17, marginBottom: 4 }}>Chat Background</div>
      <div style={{ fontSize: 13, color: "#ffffff55", marginBottom: 20 }}>Choose a background for your chats</div>
      <button onClick={onUpload} style={{
        width: "100%", display: "flex", alignItems: "center", gap: 14, background: "#FF9F4322", border: "1px solid #FF9F4344",
        borderRadius: 16, padding: "12px 16px", cursor: "pointer", marginBottom: 20, textAlign: "left",
      }}>
        <div style={{
          width: 48, height: 48, borderRadius: 12, background: "linear-gradient(135deg, #FF9F43, #FF6B6B)",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
        }}>📷</div>
        <div>
          <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>Choose from Photo Gallery</div>
          <div style={{ color: "#ffffff55", fontSize: 12, marginTop: 2 }}>Use your own image</div>
        </div>
      </button>
      <div style={{ fontSize: 11, color: "#ffffff44", letterSpacing: 1, marginBottom: 12 }}>STOCK BACKGROUNDS</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
        {STOCK_BGS.map((bg) => (
          <div key={bg.id} onClick={() => onSelect({ id: bg.id, label: bg.label })} style={{ cursor: "pointer" }}>
            <div style={{
              height: 72, borderRadius: 12, ...bg.style, position: "relative",
              border: current?.id === bg.id ? "2px solid #FF9F43" : "2px solid #ffffff11",
            }}>
              {current?.id === bg.id && (
                <div style={{
                  position: "absolute", top: 4, right: 4, background: "#FF9F43", borderRadius: "50%", width: 16, height: 16,
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10,
                }}>✓</div>
              )}
            </div>
            <div style={{ fontSize: 11, color: "#ffffffbb", textAlign: "center", marginTop: 5 }}>{bg.label}</div>
          </div>
        ))}
      </div>
      {current && (
        <button onClick={() => onSelect(null)} style={{
          width: "100%", marginTop: 16, padding: 10, background: "none", border: "1px solid #ffffff22",
          borderRadius: 12, color: "#ffffff55", cursor: "pointer", fontFamily: FONT, fontSize: 13,
        }}>Reset to Default</button>
      )}
    </Sheet>
  );
}

export function AddFriendModal({ onClose }) {
  const app = useApp();
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    setBusy(true); setError("");
    try {
      const u = await app.addFriend(username);
      app.showToast(`Friend request sent to ${u.display_name}`, "👋");
      onClose();
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  const share = async () => {
    const text = `Add me on VoiceChat! My username is @${app.me.username}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); app.showToast("Copied to clipboard", "📋"); }
    } catch { /* cancelled */ }
  };

  return (
    <Sheet onClose={onClose} z={300}>
      <div style={{ fontWeight: 700, color: "#fff", fontSize: 17, marginBottom: 4 }}>Add a Friend</div>
      <div style={{ fontSize: 13, color: "#ffffff55", marginBottom: 16 }}>Enter their VoiceChat username</div>
      <form onSubmit={submit}>
        <div style={{ position: "relative", marginBottom: 10 }}>
          <span style={{ position: "absolute", left: 14, top: 12, color: "#ffffff55", fontSize: 16 }}>@</span>
          <TextInput autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="username"
            value={username} onChange={(e) => setUsername(e.target.value)} style={{ paddingLeft: 32 }} />
        </div>
        {error && <div style={{ color: "#FF6B6B", fontSize: 13, marginBottom: 10 }}>{error}</div>}
        <Button type="submit" disabled={busy || !username.trim()} style={{ width: "100%" }}>{busy ? "Sending…" : "Send Friend Request"}</Button>
      </form>
      <div style={{ height: 1, background: "#ffffff11", margin: "20px 0" }} />
      <div style={{ fontSize: 13, color: "#ffffff88", marginBottom: 10 }}>
        Your username is <span style={{ color: "#FF9F43", fontWeight: 700 }}>@{app.me.username}</span>
      </div>
      <Button variant="soft" style={{ width: "100%" }} onClick={share}>📤 Share my username</Button>
    </Sheet>
  );
}

const REPORT_REASONS = ["Harassment or bullying", "Hate speech", "Sexual content", "Spam or scam", "Threats or violence", "Something else"];

export function ReportModal({ target, onClose }) {
  const app = useApp();
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const user = target.user;

  const submit = async () => {
    setBusy(true);
    try {
      await app.report(user.id, `${reason}${details ? `: ${details}` : ""}`.slice(0, 500), target.message?.id ?? null);
      if (alsoBlock) await app.block(user.id);
      app.showToast("Thanks — we'll review this report", "🚩");
      onClose();
    } catch { app.showToast("Couldn't send the report", "⚠️"); }
    setBusy(false);
  };

  return (
    <Sheet onClose={onClose} z={320}>
      <div style={{ fontWeight: 700, color: "#fff", fontSize: 17, marginBottom: 4 }}>Report {user?.display_name || "user"}</div>
      <div style={{ fontSize: 13, color: "#ffffff55", marginBottom: 16 }}>
        {target.message ? "Reporting this voice message." : "What's going on?"} Reports are private.
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
        {REPORT_REASONS.map((r) => (
          <button key={r} onClick={() => setReason(r)} style={{
            textAlign: "left", padding: "11px 14px", borderRadius: 12, cursor: "pointer", fontSize: 14, fontFamily: FONT,
            background: reason === r ? "#FF6B6B22" : "#ffffff08", color: "#fff",
            border: `1px solid ${reason === r ? "#FF6B6B66" : "#ffffff11"}`,
          }}>{r}</button>
        ))}
      </div>
      <TextInput placeholder="Anything else? (optional)" value={details} maxLength={300} onChange={(e) => setDetails(e.target.value)} style={{ marginBottom: 12 }} />
      <label style={{ display: "flex", alignItems: "center", gap: 10, color: "#ffffffbb", fontSize: 14, marginBottom: 16 }}>
        <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#FF6B6B" }} />
        Also block {user?.display_name}
      </label>
      <Button variant="danger" style={{ width: "100%" }} disabled={!reason || busy} onClick={submit}>{busy ? "Sending…" : "Send Report"}</Button>
    </Sheet>
  );
}
