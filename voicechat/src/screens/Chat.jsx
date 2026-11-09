import { useEffect, useRef, useState } from "react";
import { useApp } from "../state";
import { formatDateLabel, formatMsgTime, formatTime, formatUnlock, isSameDay } from "../lib/format";
import { startRecording, canRecord, MAX_SECONDS } from "../lib/recorder";
import VoiceMessage from "../components/VoiceMessage";
import { Avatar, FONT, MONO, SERIF, ACCENT } from "../components/ui";

// per-friend doorbell cooldown survives navigating away from the chat
const ringCooldown = new Map();

export default function Chat({ contact, onBack, openOptions, sendMode, setSendMode, onReport, onSpecial }) {
  const app = useApp();
  const msgs = app.byChat[contact.id] || [];
  const bottomRef = useRef(null);

  const [recording, setRecording] = useState(null); // { elapsed, level }
  const [toggleMode, setToggleMode] = useState(false);
  const handle = useRef(null);
  const pressedAt = useRef(0);
  const starting = useRef(false);

  const [bellHolding, setBellHolding] = useState(false);
  const [bellFiring, setBellFiring] = useState(null); // "normal" | "urgent"
  const [, tick] = useState(0);
  const bellTimer = useRef(null);
  const bellUrgent = useRef(false);
  const cooldownUntil = ringCooldown.get(contact.id) || 0;
  const onCooldown = cooldownUntil > Date.now();

  useEffect(() => { app.setActiveChat(contact.id); return () => app.setActiveChat(null); }, [contact.id]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length]);
  useEffect(() => {
    if (!onCooldown) return;
    const t = setTimeout(() => tick((x) => x + 1), cooldownUntil - Date.now() + 50);
    return () => clearTimeout(t);
  }, [onCooldown, cooldownUntil]);
  useEffect(() => () => handle.current?.cancel(), []);

  // ── recording: hold to record, release to send; quick tap = tap-to-stop mode ──
  const begin = async () => {
    if (starting.current || handle.current) return;
    if (!canRecord()) { app.showToast("Recording isn't supported on this device", "⚠️"); return; }
    starting.current = true;
    try {
      const h = await startRecording({
        onTick: (elapsed, level) => { if (handle.current === h) setRecording({ elapsed, level }); },
        onLimit: () => finish(),
      });
      handle.current = h;
      setRecording({ elapsed: 0, level: 0 });
      navigator.vibrate?.(10);
    } catch (e) {
      console.warn(e);
      app.showToast("Microphone access is off — allow it in your phone's Settings", "🎙");
      setToggleMode(false);
    }
    starting.current = false;
  };

  const finish = async () => {
    const h = handle.current;
    if (!h) return;
    handle.current = null;
    setRecording(null); setToggleMode(false);
    const result = await h.stop();
    if (result.duration < 0.7) { app.showToast("Hold the mic button to record", "🎙"); return; }
    const mode = sendMode?.contactId === contact.id ? sendMode : null;
    setSendMode(null);
    await app.sendVoice(contact.id, result, { selfDestruct: mode?.selfDestruct, unlockAt: mode?.unlockAt });
    if (mode?.unlockAt) app.showToast(`Gift wrapped! Unlocks ${formatUnlock(mode.unlockAt)}`, "🎁");
    if (mode?.selfDestruct) app.showToast("Message armed 💣", "💣");
  };

  const cancel = () => {
    handle.current?.cancel();
    handle.current = null;
    setRecording(null); setToggleMode(false);
  };

  const onMicDown = (e) => {
    e.preventDefault();
    if (toggleMode && handle.current) { finish(); return; }
    pressedAt.current = Date.now();
    begin();
  };
  const onMicUp = () => {
    if (toggleMode) return;
    if (Date.now() - pressedAt.current < 400) { setToggleMode(true); return; } // quick tap → keep recording
    if (handle.current) finish();
    else if (starting.current) setToggleMode(true); // permission prompt interrupted the hold
  };

  // ── doorbell: tap = ring, hold = urgent ring ──
  const bellDown = () => {
    if (onCooldown) { app.showToast("You can ring once a minute", "⏳"); return; }
    bellUrgent.current = false;
    bellTimer.current = setTimeout(() => { bellUrgent.current = true; setBellHolding(true); navigator.vibrate?.(20); }, 600);
  };
  const bellUp = async () => {
    if (onCooldown || !bellTimer.current) return;
    clearTimeout(bellTimer.current); bellTimer.current = null;
    const urgent = bellUrgent.current;
    setBellHolding(false);
    try {
      await app.ring(contact.id, urgent);
      ringCooldown.set(contact.id, Date.now() + 60_000);
      setBellFiring(urgent ? "urgent" : "normal");
      setTimeout(() => setBellFiring(null), urgent ? 2500 : 1500);
      app.showToast(urgent ? `Urgent ring sent to ${contact.display_name}` : `Rang ${contact.display_name}`, "🔔");
    } catch (e) { app.showToast(e.message, "⏳"); }
  };

  const mode = sendMode?.contactId === contact.id ? sendMode : null;
  const online = app.online.has(contact.id);

  return (
    <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "8px 16px 12px", display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid #ffffff0d", flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: ACCENT, fontSize: 14, fontWeight: 600, padding: 0, fontFamily: FONT, flexShrink: 0 }}>‹ Back</button>
        <div onClick={() => openOptions(contact)} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, cursor: "pointer" }}>
          <Avatar user={contact} size={38} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: "#fff", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{contact.display_name}</div>
            <div style={{ fontSize: 11, color: online ? "#2ecc71" : "#ffffff44", fontFamily: SERIF }}>{online ? "● online" : "● offline"}</div>
          </div>
        </div>
        <button
          onPointerDown={bellDown} onPointerUp={bellUp}
          onPointerLeave={() => { clearTimeout(bellTimer.current); bellTimer.current = null; setBellHolding(false); }}
          onContextMenu={(e) => e.preventDefault()}
          title="Tap: doorbell · Hold: urgent ring"
          style={{
            background: bellHolding ? "#FF6B6B" : bellFiring ? "#FF9F43" : onCooldown ? "#ffffff11" : "#FF9F4322",
            border: `1px solid ${onCooldown ? "#ffffff11" : bellHolding ? "#FF6B6B" : "#FF9F4344"}`,
            borderRadius: 10, padding: "6px 10px", cursor: onCooldown ? "not-allowed" : "pointer", fontSize: 16,
            transition: "all 0.2s", userSelect: "none", WebkitUserSelect: "none", minWidth: 40, opacity: onCooldown ? 0.5 : 1,
            animation: bellFiring === "normal" ? "doorbellRing 0.15s ease infinite alternate"
              : bellFiring === "urgent" ? "doorbellUrgentRing 0.1s ease infinite alternate"
              : bellHolding ? "doorbellPulse 0.5s ease infinite" : "none",
          }}
        >{bellHolding ? "🔔!" : "🔔"}</button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "16px 12px" }}>
        {msgs.length === 0 && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12, opacity: 0.6 }}>
            <div style={{ fontSize: 48 }}>🎙</div>
            <div style={{ color: "#ffffff88", fontSize: 14, textAlign: "center", lineHeight: 1.6 }}>
              No messages yet.<br />Hold the mic to record a voice message!
            </div>
          </div>
        )}
        {msgs.map((msg, i) => {
          const ts = new Date(msg.created_at);
          const prev = i > 0 ? new Date(msgs[i - 1].created_at) : null;
          const isMe = msg.sender_id === app.me.id;
          return (
            <div key={msg.id}>
              {(!prev || !isSameDay(prev, ts)) && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "8px 0 14px" }}>
                  <div style={{ flex: 1, height: 1, background: "#ffffff0d" }} />
                  <span style={{ fontSize: 11, color: "#ffffff44", fontFamily: SERIF }}>{formatDateLabel(ts)}</span>
                  <div style={{ flex: 1, height: 1, background: "#ffffff0d" }} />
                </div>
              )}
              <VoiceMessage msg={msg} sender={contact} other={contact} onReport={(m) => onReport({ user: contact, message: m })} />
              <div style={{
                display: "flex", justifyContent: isMe ? "flex-end" : "flex-start",
                paddingLeft: isMe ? 0 : 42, paddingRight: isMe ? 4 : 0, marginTop: -10, marginBottom: 6,
              }}>
                <span style={{ fontSize: 10, color: "#ffffff33", fontFamily: SERIF }}>
                  {msg._sending ? "sending…" : formatMsgTime(ts)}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {mode && (
        <div style={{
          margin: "0 12px 8px", padding: "8px 12px", borderRadius: 12, display: "flex", alignItems: "center", gap: 8,
          background: mode.selfDestruct ? "#FF6B6B1a" : "#FF9F431a", border: `1px solid ${mode.selfDestruct ? "#FF6B6B44" : "#FF9F4344"}`,
          animation: "slideUp 0.2s ease",
        }}>
          <span style={{ fontSize: 16 }}>{mode.selfDestruct ? "💣" : "🎁"}</span>
          <span style={{ flex: 1, fontSize: 12, color: "#ffffffcc" }}>
            {mode.selfDestruct
              ? `Next message self-destructs ${mode.selfDestruct}s after it's heard`
              : `Next message unlocks ${formatUnlock(mode.unlockAt)}`}
          </span>
          <button onClick={() => setSendMode(null)} style={{ background: "none", border: "none", color: "#ffffff88", cursor: "pointer", fontSize: 14 }}>✕</button>
        </div>
      )}

      <div style={{ padding: "12px 16px calc(14px + var(--sab))", borderTop: "1px solid #ffffff0d", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
        <div style={{ width: 44, display: "flex", justifyContent: "flex-start" }}>
          {recording ? (
            <button onClick={cancel} aria-label="Cancel recording" style={iconBtn}>✕</button>
          ) : (
            <button onClick={() => onSpecial(contact)} aria-label="Gift or self-destruct" style={iconBtn}>✨</button>
          )}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <button
            onPointerDown={onMicDown} onPointerUp={onMicUp} onContextMenu={(e) => e.preventDefault()}
            aria-label={recording ? "Stop and send" : "Hold to record"}
            style={{
              width: recording ? 68 : 58, height: recording ? 68 : 58, borderRadius: "50%",
              background: recording ? "linear-gradient(135deg, #FF6B6B, #FF3333)" : "linear-gradient(135deg, #FF9F43, #FF6B6B)",
              border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: recording ? 20 : 24, transition: "all 0.2s cubic-bezier(.34,1.56,.64,1)",
              animation: recording ? "recordPulse 1s infinite" : "none", touchAction: "none",
              boxShadow: recording ? `0 0 0 ${8 + (recording.level || 0) * 60}px #FF6B6B22` : "0 4px 20px #FF9F4344",
              userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
            }}
          >{recording ? (toggleMode ? "➤" : "⏹") : "🎙"}</button>
          <span style={{ fontSize: 10, color: "#ffffff44", fontFamily: SERIF, height: 12 }}>
            {recording ? (toggleMode ? "tap to send" : "release to send") : "hold to talk"}
          </span>
        </div>

        <div style={{ width: 44, display: "flex", justifyContent: "flex-end" }}>
          {recording && (
            <div style={{ fontFamily: MONO, fontSize: 13, color: "#FF6B6B", fontWeight: 600, width: 44 }}>
              {formatTime(recording.elapsed)}
              <div style={{ height: 2, background: "#FF6B6B", width: `${(recording.elapsed / MAX_SECONDS) * 100}%`, borderRadius: 1, marginTop: 2 }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const iconBtn = {
  background: "#ffffff0d", border: "1px solid #ffffff11", borderRadius: 12, width: 40, height: 40,
  display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 16, color: "#ffffffbb",
};
