import { useMemo, useState } from "react";
import { useApp } from "../state";
import { formatTime, relativeShort } from "../lib/format";
import { Avatar, Button, SearchBar, MONO, ACCENT } from "../components/ui";

export default function ChatList({ openChat, openOptions, openAddFriend }) {
  const app = useApp();
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return app.friends
      .filter((f) => !term || f.display_name.toLowerCase().includes(term) || f.username?.includes(term))
      .map((f) => {
        const msgs = app.byChat[f.id] || [];
        const last = msgs[msgs.length - 1];
        const unread = msgs.filter((m) => m.recipient_id === app.me.id && !m.heard_at
          && (!m.unlock_at || new Date(m.unlock_at) <= new Date())).length;
        return { f, last, unread };
      })
      .sort((a, b) => (b.last ? new Date(b.last.created_at) : 0) - (a.last ? new Date(a.last.created_at) : 0));
  }, [app.friends, app.byChat, app.me.id, q]);

  return (
    <>
      <div style={{ padding: "8px 20px 16px", flexShrink: 0, display: "flex", alignItems: "flex-end" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: -1, lineHeight: 1 }}>VoiceChat</div>
          <div style={{ fontSize: 12, color: ACCENT, fontWeight: 500, marginTop: 2 }}>voice-first messaging</div>
        </div>
        <button onClick={openAddFriend} aria-label="Add friend" style={{
          width: 38, height: 38, borderRadius: 12, background: "#FF9F4322", border: "1px solid #FF9F4344",
          color: ACCENT, fontSize: 20, cursor: "pointer",
        }}>＋</button>
      </div>

      <SearchBar value={q} onChange={setQ} placeholder="Search friends..." />

      {app.friends.length > 0 && (
        <div style={{ padding: "0 20px 16px", flexShrink: 0 }}>
          <div className="no-scrollbar" style={{ overflowX: "auto", display: "flex", gap: 12, paddingBottom: 4 }}>
            {app.friends.map((c) => (
              <div key={c.id} onClick={() => openChat(c.id)}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, cursor: "pointer", flexShrink: 0 }}>
                <Avatar user={c} size={48} online={app.online.has(c.id)} onLongPress={() => openOptions(c)} />
                <span style={{ fontSize: 11, color: "#ffffffbb", fontWeight: 500, maxWidth: 56, textAlign: "center", lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {c.display_name.split(" ")[0]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px" }}>
        {!app.loading && app.friends.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 24px", color: "#ffffff66" }}>
            <div style={{ fontSize: 52, marginBottom: 12 }}>👋</div>
            <div style={{ color: "#fff", fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Add your friends</div>
            <div style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 18 }}>
              Share your username <b style={{ color: ACCENT }}>@{app.me.username}</b> or add theirs to start sending voice messages.
            </div>
            <Button onClick={openAddFriend}>Add a friend</Button>
          </div>
        )}
        {app.loading && <div style={{ textAlign: "center", padding: 40 }}><span className="spinner" /></div>}
        {rows.map(({ f, last, unread }) => (
          <div key={f.id} onClick={() => openChat(f.id)} className="hover-row" style={{
            display: "flex", alignItems: "center", gap: 12, padding: "12px 8px", borderRadius: 16, cursor: "pointer", marginBottom: 2,
          }}>
            <Avatar user={f} size={50} online={app.online.has(f.id)} onLongPress={() => openOptions(f)} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                <span style={{ fontWeight: 700, color: "#fff", fontSize: 15 }}>
                  {f.display_name} {app.mutes.has(f.id) && <span style={{ fontSize: 11 }}>🔇</span>}
                </span>
                {last && <span style={{ fontSize: 11, color: "#ffffff44", fontFamily: MONO }}>{relativeShort(new Date(last.created_at))}</span>}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 14 }}>{last?.unlock_at ? "🎁" : last?.self_destruct_seconds ? "💣" : "🎙"}</span>
                <span style={{ flex: 1, fontSize: 13, color: unread ? "#fff" : "#ffffff55", fontWeight: unread ? 600 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {last ? `${last.sender_id === app.me.id ? "You" : f.display_name.split(" ")[0]}: voice message · ${formatTime(last.duration)}` : "No messages yet"}
                </span>
                {unread > 0 && (
                  <span style={{
                    minWidth: 20, height: 20, borderRadius: 10, background: "#FF6B6B", color: "#fff", fontSize: 11,
                    fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 6px",
                  }}>{unread}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
