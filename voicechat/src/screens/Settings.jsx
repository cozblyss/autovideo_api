import { useEffect, useRef, useState } from "react";
import { useApp } from "../state";
import { MSG_SOUNDS, DOORBELL_SOUNDS } from "../lib/sounds";
import { formatTime, AVATAR_COLORS } from "../lib/format";
import { imageFileToDataUrl } from "../lib/prefs";
import { pushStatus, pushSupported, registerPush } from "../lib/push";
import { PRIVACY_URL, SUPPORT_EMAIL } from "../lib/supabase";
import { SoundPickerModal, BgPickerModal, bgStyle } from "../components/modals";
import { Avatar, ScreenHeader, SectionLabel, glassCard, Button, Dialog, TextInput, FONT, SERIF, MONO } from "../components/ui";

export default function Settings({ onBack, openChat }) {
  const app = useApp();
  const [soundModal, setSoundModal] = useState(null);
  const [bgModal, setBgModal] = useState(false);
  const [editName, setEditName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [push, setPush] = useState("unsupported");
  const bgInput = useRef(null);
  const avatarInput = useRef(null);

  useEffect(() => { pushStatus().then(setPush); }, []);

  const rows = [
    { icon: "🖼️", label: "Chat Background", sub: app.prefs.chatBg?.label || "Midnight (default)", action: () => setBgModal(true),
      right: app.prefs.chatBg && <div style={{ width: 28, height: 28, borderRadius: 8, ...bgStyle(app.prefs.chatBg), border: "1px solid rgba(255,255,255,0.2)" }} /> },
    { icon: "🎵", label: "Message Sound", sub: MSG_SOUNDS.find((s) => s.id === app.prefs.msgSound)?.label, action: () => setSoundModal("message"),
      right: <span style={{ fontSize: 18 }}>{MSG_SOUNDS.find((s) => s.id === app.prefs.msgSound)?.icon}</span> },
    { icon: "🔔", label: "Doorbell Sound", sub: DOORBELL_SOUNDS.find((s) => s.id === app.prefs.doorbellSound)?.label, action: () => setSoundModal("doorbell"),
      right: <span style={{ fontSize: 18 }}>{DOORBELL_SOUNDS.find((s) => s.id === app.prefs.doorbellSound)?.icon}</span> },
  ];

  return (
    <>
      <ScreenHeader title="Settings" subtitle="preferences & data" onBack={onBack} />
      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 24px" }}>

        <Section label="MY PROFILE">
          <div style={{ ...glassCard, padding: "20px 16px", display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ position: "relative", flexShrink: 0 }}>
              <Avatar user={app.me} size={64} />
              <button onClick={() => avatarInput.current?.click()} aria-label="Change photo" style={{
                position: "absolute", bottom: -2, right: -2, width: 24, height: 24, borderRadius: "50%", background: "#FF9F43",
                border: "2px solid #13132a", cursor: "pointer", fontSize: 11, lineHeight: 1,
              }}>✎</button>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: "#fff", fontWeight: 700, fontSize: 16 }}>{app.me.display_name}</div>
              <div style={{ color: "#ffffff66", fontSize: 12, marginTop: 2 }}>@{app.me.username}</div>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                <SmallBtn onClick={() => setEditName(true)}>Edit Profile</SmallBtn>
                {app.me.avatar_url && <SmallBtn muted onClick={() => app.removeAvatar()}>Remove Photo</SmallBtn>}
              </div>
            </div>
          </div>
        </Section>

        <Section label="NOTIFICATIONS">
          <div style={{ ...glassCard, padding: 16, display: "flex", gap: 12, alignItems: "center" }}>
            <span style={{ fontSize: 24 }}>📲</span>
            <div style={{ flex: 1 }}>
              <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>Push notifications</div>
              <div style={{ color: "rgba(255,255,255,0.45)", fontSize: 12, lineHeight: 1.5, marginTop: 2 }}>
                {push === "granted" && "On — you'll get alerts for messages and doorbell rings."}
                {push === "denied" && "Off — turn them on in your phone's Settings › VoiceChat › Notifications."}
                {(push === "prompt" || push === "prompt-with-rationale") && "Get alerted when friends message or ring you."}
                {push === "unsupported" && "Available in the iPhone and Android apps. In the browser you'll hear sounds while VoiceChat is open."}
              </div>
            </div>
            {pushSupported() && push !== "granted" && push !== "denied" && (
              <SmallBtn onClick={async () => setPush(await registerPush(app.me.id, openChat))}>Turn on</SmallBtn>
            )}
          </div>
        </Section>

        <Section label="PREFERENCES">
          <div style={glassCard}>
            {rows.map((item, i) => (
              <div key={item.label} onClick={item.action} className="hover-row" style={{
                display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer",
                borderBottom: i < rows.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
              }}>
                <span style={{ fontSize: 20 }}>{item.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ color: "#fff", fontSize: 14, fontWeight: 500 }}>{item.label}</div>
                  <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 12 }}>{item.sub}</div>
                </div>
                {item.right}
                <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 16 }}>›</span>
              </div>
            ))}
          </div>
        </Section>

        <Section label="DELETED MESSAGES">
          <div style={glassCard}>
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px",
              borderBottom: app.trash.length ? "1px solid rgba(255,255,255,0.08)" : "none",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 22 }}>🗑️</span>
                <div>
                  <div style={{ color: "#fff", fontWeight: 600, fontSize: 14 }}>Trash</div>
                  <div style={{ color: "#ffffff55", fontSize: 12 }}>
                    {app.trash.length === 0 ? "Empty" : `${app.trash.length} deleted message${app.trash.length > 1 ? "s" : ""}`}
                  </div>
                </div>
              </div>
              {app.trash.length > 0 && <SmallBtn danger onClick={app.emptyTrash}>Empty Trash</SmallBtn>}
            </div>
            {app.trash.map((msg, i) => {
              const sender = msg.sender_id === app.me.id ? app.me : app.people[msg.sender_id];
              const other = app.people[msg.sender_id === app.me.id ? msg.recipient_id : msg.sender_id];
              return (
                <div key={msg.id} style={{
                  display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
                  borderBottom: i < app.trash.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none",
                }}>
                  <Avatar user={sender} size={36} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: "#ffffffbb", fontSize: 13, fontWeight: 600 }}>
                      {msg.sender_id === app.me.id ? `You → ${other?.display_name || "friend"}` : sender?.display_name}
                    </div>
                    <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, fontFamily: SERIF }}>
                      🎙 {formatTime(msg.duration)} · deleted {new Date(msg.hidden_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </div>
                  </div>
                  <SmallBtn muted onClick={() => app.restoreMessage(msg.id)}>Restore</SmallBtn>
                </div>
              );
            })}
          </div>
        </Section>

        {app.blocked.length > 0 && (
          <Section label="BLOCKED">
            <div style={glassCard}>
              {app.blocked.map((u, i) => (
                <div key={u.id} style={{
                  display: "flex", alignItems: "center", gap: 12, padding: "12px 16px",
                  borderBottom: i < app.blocked.length - 1 ? "1px solid rgba(255,255,255,0.05)" : "none",
                }}>
                  <Avatar user={u} size={34} />
                  <div style={{ flex: 1, color: "#ffffffbb", fontSize: 14 }}>{u.display_name}</div>
                  <SmallBtn muted onClick={() => app.unblock(u.id)}>Unblock</SmallBtn>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section label="ACCOUNT">
          <div style={glassCard}>
            <LinkRow icon="🔒" label="Privacy Policy" href={PRIVACY_URL} />
            {SUPPORT_EMAIL && <LinkRow icon="✉️" label="Contact Support" href={`mailto:${SUPPORT_EMAIL}`} />}
            <ActionRow icon="🚪" label="Sign Out" onClick={app.signOut} />
            <ActionRow icon="⚠️" label="Delete Account" danger onClick={() => setDeleting(true)} last />
          </div>
        </Section>
      </div>

      {soundModal && (
        <SoundPickerModal type={soundModal}
          current={soundModal === "message" ? app.prefs.msgSound : app.prefs.doorbellSound}
          onClose={() => setSoundModal(null)}
          onSelect={(id) => app.setPrefs(soundModal === "message" ? { msgSound: id } : { doorbellSound: id })} />
      )}
      {bgModal && (
        <BgPickerModal current={app.prefs.chatBg} onClose={() => setBgModal(false)}
          onSelect={(bg) => { app.setPrefs({ chatBg: bg }); setBgModal(false); }}
          onUpload={() => bgInput.current?.click()} />
      )}
      {editName && <EditProfileDialog onClose={() => setEditName(false)} />}
      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}

      <input ref={bgInput} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        try {
          app.setPrefs({ chatBg: { id: "custom", label: "Custom image", url: await imageFileToDataUrl(file) } });
          setBgModal(false);
        } catch { app.showToast("Couldn't use that image", "⚠️"); }
      }} />
      <input ref={avatarInput} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (!file) return;
        try { await app.uploadAvatar(file); app.showToast("Photo updated", "✓"); }
        catch { app.showToast("Upload failed", "⚠️"); }
      }} />
    </>
  );
}

function EditProfileDialog({ onClose }) {
  const app = useApp();
  const [name, setName] = useState(app.me.display_name);
  const [color, setColor] = useState(app.me.color);
  const save = async () => {
    try { await app.updateProfile({ display_name: name.trim(), color }); onClose(); }
    catch { app.showToast("Couldn't save", "⚠️"); }
  };
  return (
    <Dialog onClose={onClose}>
      <div style={{ color: "#fff", fontWeight: 700, fontSize: 17, marginBottom: 16 }}>Edit Profile</div>
      <TextInput value={name} maxLength={40} onChange={(e) => setName(e.target.value)} style={{ marginBottom: 14 }} />
      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
        {AVATAR_COLORS.map((c) => (
          <button key={c} onClick={() => setColor(c)} aria-label={c} style={{
            width: 30, height: 30, borderRadius: "50%", background: c, cursor: "pointer",
            border: color === c ? "3px solid #fff" : "3px solid transparent",
          }} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</Button>
        <Button style={{ flex: 2 }} disabled={!name.trim()} onClick={save}>Save</Button>
      </div>
    </Dialog>
  );
}

function DeleteAccountDialog({ onClose }) {
  const app = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog onClose={onClose} danger>
      <div style={{ color: "#FF6B6B", fontWeight: 700, fontSize: 17, marginBottom: 10 }}>Delete your account?</div>
      <p style={{ color: "#ffffff99", fontSize: 13, lineHeight: 1.6, marginBottom: 14 }}>
        This permanently deletes your profile, friends list and every voice message you've sent. It can't be undone.
        Type <b style={{ color: "#fff", fontFamily: MONO }}>DELETE</b> to confirm.
      </p>
      <TextInput value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" style={{ marginBottom: 16 }} />
      <div style={{ display: "flex", gap: 10 }}>
        <Button variant="ghost" style={{ flex: 1 }} onClick={onClose}>Cancel</Button>
        <Button variant="danger" style={{ flex: 2 }} disabled={text !== "DELETE" || busy} onClick={async () => {
          setBusy(true);
          try { await app.deleteAccount(); } catch { app.showToast("Couldn't delete account — try again", "⚠️"); setBusy(false); }
        }}>{busy ? "Deleting…" : "Delete Forever"}</Button>
      </div>
    </Dialog>
  );
}

function Section({ label, children }) {
  return <div style={{ marginBottom: 24 }}><SectionLabel>{label}</SectionLabel>{children}</div>;
}

function SmallBtn({ children, onClick, danger, muted }) {
  return (
    <button onClick={onClick} style={{
      padding: "6px 12px", borderRadius: 10, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: FONT, flexShrink: 0,
      background: danger ? "rgba(255,107,107,0.15)" : muted ? "rgba(255,255,255,0.07)" : "rgba(255,159,67,0.15)",
      border: `1px solid ${danger ? "rgba(255,107,107,0.3)" : muted ? "rgba(255,255,255,0.15)" : "rgba(255,159,67,0.35)"}`,
      color: danger ? "#FF6B6B" : muted ? "#ffffffbb" : "#FF9F43",
    }}>{children}</button>
  );
}

function LinkRow({ icon, label, href }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="hover-row" style={{
      display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", textDecoration: "none",
      borderBottom: "1px solid rgba(255,255,255,0.07)",
    }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <span style={{ flex: 1, color: "#fff", fontSize: 14 }}>{label}</span>
      <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 16 }}>›</span>
    </a>
  );
}

function ActionRow({ icon, label, onClick, danger, last }) {
  return (
    <div onClick={onClick} className="hover-row" style={{
      display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer",
      borderBottom: last ? "none" : "1px solid rgba(255,255,255,0.07)",
    }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <span style={{ flex: 1, color: danger ? "#FF6B6B" : "#fff", fontSize: 14 }}>{label}</span>
    </div>
  );
}
