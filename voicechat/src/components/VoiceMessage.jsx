import { useEffect, useRef, useState } from "react";
import { useApp } from "../state";
import { FEATURES } from "../lib/supabase";
import { formatTime, formatUnlock } from "../lib/format";
import { Avatar, FONT, MONO, SERIF, GRADIENT } from "./ui";

export const EMOJI_REACTIONS = [
  { emoji: "👍", label: "Thumbs Up" },
  { emoji: "😂", label: "Laugh" },
  { emoji: "😢", label: "Cry" },
  { emoji: "🥹", label: "Sympathy" },
  { emoji: "😡", label: "Angry" },
  { emoji: "🤤", label: "Drool" },
  { emoji: "😲", label: "Shocked" },
  { emoji: "😕", label: "Confused" },
];

const SWIPE_THRESHOLD = 80;

function Waveform({ bars, progress = 0, playing = false, onSeek, disabled }) {
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (disabled) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek?.(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
      }}
      style={{ display: "flex", alignItems: "center", gap: 2, height: 36, cursor: "pointer", flex: 1, padding: "0 4px" }}
    >
      {(bars?.length ? bars : Array(40).fill(0.3)).map((h, i, arr) => {
        const active = i / arr.length <= progress && progress > 0;
        return (
          <div key={i} style={{
            flex: 1, borderRadius: 2, height: `${h * 100}%`,
            background: active ? `hsl(${120 - progress * 120}, 90%, 55%)` : "#ffffff33",
            transform: active && playing ? `scaleY(${1 + Math.sin(Date.now() / 100 + i) * 0.1})` : "scaleY(1)",
          }} />
        );
      })}
    </div>
  );
}

export default function VoiceMessage({ msg, sender, other, onReport }) {
  const app = useApp();
  const isMe = msg.sender_id === app.me.id;
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [fullscreenReaction, setFullscreenReaction] = useState(null);
  const [transcribing, setTranscribing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const [swipeDone, setSwipeDone] = useState(false);
  const [playedOnce, setPlayedOnce] = useState(false);
  const [, tick] = useState(0);

  const audioRef = useRef(null);
  const rafRef = useRef(null);
  const press = useRef(null);
  const longPress = useRef(null);

  const now = Date.now();
  const locked = !isMe && msg.unlock_at && new Date(msg.unlock_at).getTime() > now;
  const selfDestructSpent = !isMe && msg.self_destruct_seconds && playedOnce && !playing;
  const destroyIn = msg.destroy_at ? Math.max(0, Math.ceil((new Date(msg.destroy_at) - now) / 1000)) : null;
  const reactions = app.reactions[msg.id] || [];

  // re-render for gift unlock / self-destruct countdowns
  useEffect(() => {
    if (!locked && destroyIn === null) return;
    const iv = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(iv);
  }, [locked, destroyIn]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    audioRef.current?.pause();
  }, []);

  const loop = () => {
    const a = audioRef.current;
    if (!a) return;
    setProgress(Math.min(1, a.currentTime / msg.duration));
    rafRef.current = requestAnimationFrame(loop);
  };

  const play = async (from = progress) => {
    if (locked || selfDestructSpent || msg._sending) return;
    try {
      if (!audioRef.current) {
        setLoadingAudio(true);
        const a = new Audio();
        a.preload = "auto";
        a.src = await app.audioUrl(msg.audio_path);
        a.onended = () => {
          cancelAnimationFrame(rafRef.current);
          setPlaying(false); setProgress(0); setPlayedOnce(true);
        };
        audioRef.current = a;
      }
      const a = audioRef.current;
      a.currentTime = from >= 0.99 ? 0 : from * msg.duration;
      await a.play();
      setLoadingAudio(false);
      setPlaying(true);
      rafRef.current = requestAnimationFrame(loop);
      app.markHeard(msg);
    } catch (e) {
      console.warn(e);
      setLoadingAudio(false);
      app.showToast("Couldn't play this message", "⚠️");
    }
  };

  const pause = () => {
    audioRef.current?.pause();
    cancelAnimationFrame(rafRef.current);
    setPlaying(false);
  };

  const togglePlay = () => (playing ? pause() : play());

  const handleReact = (emoji) => {
    setFullscreenReaction(emoji);
    setShowReactions(false);
    app.react(msg.id, emoji);
    setTimeout(() => setFullscreenReaction(null), 1800);
  };

  const handleTranscribe = async () => {
    setShowMenu(false);
    setTranscribing(true);
    try { await app.transcribe(msg.id); } catch { app.showToast("Transcription isn't available right now", "⚠️"); }
    setTranscribing(false);
  };

  const trash = () => {
    setSwipeDone(true);
    pause();
    setTimeout(() => {
      app.hideMessage(msg.id);
      app.showToast("Moved to Trash · restore it in Settings", "🗑️");
    }, 300);
  };

  // ── swipe-to-trash + long-press (pointer events cover touch and mouse) ──
  const onPointerDown = (e) => {
    press.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    if (e.pointerType === "touch") {
      longPress.current = setTimeout(() => {
        if (!press.current?.moved) { setConfirmDelete(true); setShowMenu(false); navigator.vibrate?.(15); }
      }, 650);
    }
  };
  const onPointerMove = (e) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) { p.moved = true; clearTimeout(longPress.current); }
    if (Math.abs(dy) > Math.abs(dx)) return;
    const raw = dx * (isMe ? -1 : 1);
    if (raw < 8) { if (swipeX) setSwipeX(0); return; }
    setSwiping(true);
    setSwipeX(Math.min(raw, SWIPE_THRESHOLD + 20));
  };
  const onPointerUp = () => {
    clearTimeout(longPress.current);
    if (swipeX >= SWIPE_THRESHOLD) trash();
    else { setSwipeX(0); setTimeout(() => setSwiping(false), 0); }
    press.current = null;
  };

  const grouped = [...new Set(reactions.map((r) => r.emoji))].map((emoji) => ({
    emoji,
    count: reactions.filter((r) => r.emoji === emoji).length,
    mine: reactions.some((r) => r.emoji === emoji && r.user_id === app.me.id),
  }));

  const menu = [
    !locked && !selfDestructSpent && { icon: playing ? "⏸" : "▶", label: playing ? "Pause" : "Play", action: () => { togglePlay(); setShowMenu(false); } },
    { icon: "😊", label: "React", action: () => { setShowReactions(true); setShowMenu(false); } },
    FEATURES.transcribe && !locked && !msg.transcription && { icon: "📝", label: "Transcribe", action: handleTranscribe },
    { icon: "🗑", label: "Move to Trash", action: () => { setShowMenu(false); trash(); } },
    isMe && { icon: "↩️", label: "Unsend for everyone", danger: true, action: () => { setShowMenu(false); app.unsend(msg); } },
    !isMe && { icon: "🚩", label: "Report", danger: true, action: () => { setShowMenu(false); onReport?.(msg); } },
  ].filter(Boolean);

  return (
    <>
      {fullscreenReaction && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center",
          background: "#00000088", pointerEvents: "none", animation: "fadeIn 0.2s ease",
        }}>
          <div style={{ fontSize: 140, animation: "popIn 0.4s cubic-bezier(.34,1.56,.64,1)" }}>{fullscreenReaction}</div>
        </div>
      )}

      <div style={{
        position: "relative", marginBottom: 16,
        opacity: swipeDone ? 0 : 1, transform: swipeDone ? "scaleY(0)" : "scaleY(1)",
        transition: swipeDone ? "opacity 0.3s ease, transform 0.3s ease" : "none",
        overflow: showMenu || showReactions ? "visible" : "hidden", borderRadius: 18,
        zIndex: showMenu || showReactions ? 20 : "auto",
      }}>
        <div style={{
          position: "absolute", top: 0, bottom: 0, [isMe ? "right" : "left"]: 0, width: swipeX,
          background: "linear-gradient(135deg, #FF4444, #cc1100)", display: "flex", alignItems: "center",
          justifyContent: "center", borderRadius: 18, transition: swiping ? "none" : "width 0.25s ease", overflow: "hidden",
        }}>
          {swipeX > 30 && <span style={{ fontSize: swipeX > 60 ? 22 : 16, transition: "font-size 0.15s" }}>🗑️</span>}
        </div>

        <div
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp} onPointerLeave={() => press.current && onPointerUp()}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            display: "flex", flexDirection: isMe ? "row-reverse" : "row", alignItems: "flex-end", gap: 8,
            transform: `translateX(${isMe ? -swipeX : swipeX}px)`,
            transition: swiping ? "none" : "transform 0.25s cubic-bezier(.34,1.2,.64,1)",
            userSelect: "none", WebkitUserSelect: "none", touchAction: "pan-y",
          }}
        >
          <Avatar user={isMe ? app.me : sender} size={32} />

          <div style={{ maxWidth: "75%", position: "relative" }}>
            {confirmDelete && (
              <div style={{
                position: "absolute", inset: 0, zIndex: 50, background: "#1a1a30ee", borderRadius: 18,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8,
                padding: 12, animation: "fadeIn 0.15s ease", border: "1px solid #FF6B6B44",
              }}>
                <span style={{ color: "#fff", fontSize: 12, fontWeight: 600 }}>🗑️ Move to Trash?</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => setConfirmDelete(false)} style={smallBtn("#ffffff0d", "#ffffffbb")}>Cancel</button>
                  <button onClick={() => { setConfirmDelete(false); trash(); }} style={smallBtn("#FF6B6B", "#fff")}>Delete</button>
                </div>
              </div>
            )}

            <div
              onClick={() => { if (!swiping && !confirmDelete) setShowMenu((s) => !s); }}
              style={{
                background: locked ? "linear-gradient(135deg, #3d2a6b, #6b2a4f)" : isMe ? GRADIENT : "#ffffff14",
                borderRadius: isMe ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                padding: "10px 14px", backdropFilter: "blur(10px)",
                border: msg.self_destruct_seconds ? "1px solid #FF6B6B55" : "1px solid #ffffff11",
                cursor: "pointer", position: "relative", opacity: msg._sending ? 0.6 : 1,
                boxShadow: isMe ? "0 4px 20px #FF9F4344" : "none",
              }}
            >
              {msg.self_destruct_seconds && (
                <div title={`Self-destructs ${msg.self_destruct_seconds}s after it's heard`} style={{
                  position: "absolute", top: -8, [isMe ? "left" : "right"]: -8, fontSize: 14, zIndex: 2,
                  filter: "drop-shadow(0 0 4px #FF6B6B)",
                }}>💣</div>
              )}
              {msg.unlock_at && (
                <div title="Gift-wrapped" style={{ position: "absolute", top: -8, [isMe ? "left" : "right"]: msg.self_destruct_seconds ? 12 : -8, fontSize: 14, zIndex: 2 }}>🎁</div>
              )}
              <div
                onClick={(e) => { e.stopPropagation(); app.react(msg.id, "🔔"); }}
                title="Doorbell ping"
                style={{ position: "absolute", top: -8, [isMe ? "right" : "left"]: -8, fontSize: 14, opacity: 0.7, zIndex: 2 }}
              >🔔</div>

              {locked ? (
                <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 190, padding: "4px 0" }}>
                  <span style={{ fontSize: 30, animation: "giftWiggle 2.4s ease-in-out infinite" }}>🎁</span>
                  <div>
                    <div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>Gift-wrapped message</div>
                    <div style={{ color: "#ffffffaa", fontSize: 11, marginTop: 2 }}>Unlocks {formatUnlock(new Date(msg.unlock_at))}</div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 190 }}>
                  <button
                    onClick={(e) => { e.stopPropagation(); togglePlay(); }}
                    disabled={selfDestructSpent}
                    style={{
                      width: 36, height: 36, borderRadius: "50%", background: isMe ? "#ffffff33" : "#ffffff22",
                      border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 14, flexShrink: 0, color: "#fff",
                    }}
                  >
                    {msg._sending || loadingAudio ? <span className="spinner" /> : selfDestructSpent ? "💥" : playing ? "⏸" : "▶"}
                  </button>
                  <Waveform
                    bars={msg.waveform} progress={progress} playing={playing} disabled={selfDestructSpent}
                    onSeek={(p) => { setProgress(p); play(p); }}
                  />
                  <div style={{ fontSize: 11, color: "#ffffffbb", fontFamily: MONO, flexShrink: 0 }}>
                    {playing ? formatTime(progress * msg.duration) : formatTime(msg.duration)}
                  </div>
                </div>
              )}

              {destroyIn !== null && (
                <div style={{ marginTop: 6, fontSize: 11, color: "#FFB3B3", fontFamily: MONO }}>
                  💣 self-destructs in {destroyIn}s
                </div>
              )}
              {transcribing && (
                <div style={{ marginTop: 8, fontSize: 12, color: "#ffffffaa", fontFamily: SERIF, animation: "pulse 1s infinite" }}>
                  Transcribing...
                </div>
              )}
              {msg.transcription && (
                <div style={{
                  marginTop: 8, fontSize: 12, color: "#ffffffcc", borderTop: "1px solid #ffffff22",
                  paddingTop: 8, lineHeight: 1.5, userSelect: "text", WebkitUserSelect: "text",
                }}>📝 {msg.transcription}</div>
              )}
              {grouped.length > 0 && (
                <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                  {grouped.map((r) => (
                    <span key={r.emoji}
                      onClick={(e) => { e.stopPropagation(); if (r.mine) app.unreact(msg.id, r.emoji); }}
                      style={{
                        background: r.mine ? "#ffffff26" : "#ffffff11", borderRadius: 20, padding: "2px 6px",
                        fontSize: 14, border: `1px solid ${r.mine ? "#ffffff55" : "#ffffff22"}`,
                      }}>
                      {r.emoji}{r.count > 1 ? ` ${r.count}` : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {isMe && msg.heard_at && other && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }} title={`Heard by ${other.display_name}`}>
                <Avatar user={other} size={16} />
              </div>
            )}

            {showMenu && (
              <>
                <div onClick={() => setShowMenu(false)} style={{ position: "fixed", inset: 0, zIndex: 90 }} />
                <div style={{
                  position: "absolute", [isMe ? "right" : "left"]: 0, top: "100%", marginTop: 6,
                  background: "#1e1e3a", border: "1px solid #ffffff22", borderRadius: 12, overflow: "hidden",
                  zIndex: 100, boxShadow: "0 8px 32px #00000088", minWidth: 190, animation: "slideUp 0.15s ease",
                }}>
                  {menu.map((item, i) => (
                    <button key={item.label} onClick={item.action} className="hover-row" style={{
                      display: "flex", alignItems: "center", gap: 10, padding: "11px 16px", background: "none",
                      border: "none", width: "100%", textAlign: "left", cursor: "pointer",
                      color: item.danger ? "#FF6B6B" : "#ffffffcc", fontFamily: FONT, fontSize: 13,
                      borderBottom: i < menu.length - 1 ? "1px solid #ffffff11" : "none",
                    }}>
                      <span>{item.icon}</span> {item.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {showReactions && (
              <>
                <div onClick={() => setShowReactions(false)} style={{ position: "fixed", inset: 0, zIndex: 90 }} />
                <div style={{
                  position: "absolute", [isMe ? "right" : "left"]: 0, top: "100%", marginTop: 6,
                  background: "#1e1e3a", border: "1px solid #ffffff22", borderRadius: 16, padding: "8px 10px",
                  display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, zIndex: 100,
                  boxShadow: "0 8px 32px #00000088", animation: "slideUp 0.15s ease",
                }}>
                  {EMOJI_REACTIONS.map(({ emoji, label }) => (
                    <button key={emoji} onClick={() => handleReact(emoji)} title={label} className="emoji-btn" style={{
                      background: "none", border: "none", cursor: "pointer", fontSize: 26, padding: 4, borderRadius: 8, lineHeight: 1,
                    }}>{emoji}</button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function smallBtn(bg, color) {
  return {
    padding: "5px 12px", borderRadius: 10, background: bg, border: "1px solid #ffffff22", color,
    cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: FONT,
  };
}
