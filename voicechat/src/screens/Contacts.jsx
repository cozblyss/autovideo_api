import { useState } from "react";
import { useApp } from "../state";
import { Avatar, SearchBar, ScreenHeader, SectionLabel, Button, FONT, ACCENT } from "../components/ui";

export default function Contacts({ openChat, openOptions, openAddFriend, onBack }) {
  const app = useApp();
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const friends = app.friends.filter((f) => !term || f.display_name.toLowerCase().includes(term) || f.username?.includes(term));

  return (
    <>
      <ScreenHeader title="Friends" subtitle={`${app.friends.length} on VoiceChat`} onBack={onBack}
        right={<Button variant="soft" onClick={openAddFriend} style={{ padding: "8px 12px", fontSize: 13 }}>＋ Add</Button>} />
      <SearchBar value={q} onChange={setQ} placeholder="Search friends..." />

      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px" }}>
        {app.incoming.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <SectionLabel>FRIEND REQUESTS</SectionLabel>
            {app.incoming.map((p) => (
              <div key={p.friendshipId} style={rowStyle}>
                <Avatar user={p} size={44} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, color: "#fff", fontSize: 15 }}>{p.display_name}</div>
                  <div style={{ fontSize: 12, color: "#ffffff55" }}>@{p.username}</div>
                </div>
                <button onClick={() => app.removeFriendship(p.friendshipId)} style={pill("#ffffff0d", "#ffffffbb")}>Decline</button>
                <button onClick={async () => { await app.acceptFriend(p.friendshipId); app.showToast(`You and ${p.display_name} are now friends`, "🎉"); }}
                  style={pill("linear-gradient(135deg, #FF9F43, #FF6B6B)", "#fff")}>Accept</button>
              </div>
            ))}
          </div>
        )}

        <SectionLabel>FRIENDS</SectionLabel>
        {friends.length === 0 && (
          <div style={{ textAlign: "center", padding: "24px 16px", color: "#ffffff55", fontSize: 13, lineHeight: 1.6 }}>
            {term ? "No friends match your search." : <>No friends yet. Tap <b style={{ color: ACCENT }}>＋ Add</b> and enter their username.</>}
          </div>
        )}
        {friends.map((c, i) => (
          <div key={c.id} onClick={() => openChat(c.id)} className="hover-row" style={{
            ...rowStyle, cursor: "pointer", borderBottom: i < friends.length - 1 ? "1px solid #ffffff08" : "none",
          }}>
            <Avatar user={c} size={50} online={app.online.has(c.id)} onLongPress={() => openOptions(c)} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: "#fff", fontSize: 15 }}>{c.display_name}</div>
              <div style={{ fontSize: 12, color: app.online.has(c.id) ? "#2ecc71" : "#ffffff44", marginTop: 2 }}>
                {app.online.has(c.id) ? "● online now" : `@${c.username}`}
              </div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); openOptions(c); }} style={pill("#ffffff0d", "#ffffffbb")}>•••</button>
          </div>
        ))}

        {app.outgoing.length > 0 && (
          <div style={{ margin: "20px 0" }}>
            <SectionLabel>SENT REQUESTS</SectionLabel>
            {app.outgoing.map((p) => (
              <div key={p.friendshipId} style={{ ...rowStyle, opacity: 0.75 }}>
                <Avatar user={p} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: "#fff", fontSize: 14 }}>{p.display_name}</div>
                  <div style={{ fontSize: 12, color: "#ffffff55" }}>Waiting for them to accept</div>
                </div>
                <button onClick={() => app.removeFriendship(p.friendshipId)} style={pill("#ffffff0d", "#ffffffbb")}>Cancel</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const rowStyle = { display: "flex", alignItems: "center", gap: 12, padding: "12px 8px", borderRadius: 16 };

function pill(bg, color) {
  return {
    background: bg, border: "1px solid #ffffff11", borderRadius: 10, padding: "7px 12px", cursor: "pointer",
    color, fontSize: 12, fontWeight: 600, fontFamily: FONT, flexShrink: 0,
  };
}
