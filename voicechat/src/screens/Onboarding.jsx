import { useState } from "react";
import { supabase } from "../lib/supabase";
import { AVATAR_COLORS } from "../lib/format";
import { Avatar, Button, TextInput, SERIF } from "../components/ui";
import { Brand } from "./Auth";

export default function Onboarding({ userId, email, onDone }) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState(() => (email || "").split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20));
  const [color, setColor] = useState(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const validUser = /^[a-z0-9_]{3,20}$/.test(username);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const { data, error } = await supabase.from("profiles")
      .insert({ id: userId, username, display_name: name.trim(), color }).select().single();
    setBusy(false);
    if (error) setError(error.code === "23505" ? "That username is taken — try another." : error.message);
    else onDone(data);
  };

  return (
    <form onSubmit={submit} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "24px 28px", overflowY: "auto" }}>
      <Brand />
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
        <Avatar user={{ display_name: name || "?", color }} size={72} />
      </div>
      <Label>YOUR NAME</Label>
      <TextInput autoFocus required maxLength={40} placeholder="e.g. Jordan Lee" value={name}
        onChange={(e) => setName(e.target.value)} style={{ marginBottom: 14 }} />
      <Label>USERNAME — friends add you with this</Label>
      <div style={{ position: "relative", marginBottom: 4 }}>
        <span style={{ position: "absolute", left: 14, top: 12, color: "#ffffff55", fontSize: 16 }}>@</span>
        <TextInput required autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} style={{ paddingLeft: 32 }} />
      </div>
      <div style={{ fontSize: 11, color: validUser || !username ? "#ffffff44" : "#FF6B6B", marginBottom: 14, paddingLeft: 4 }}>
        3–20 characters: letters, numbers, underscores
      </div>
      <Label>COLOR</Label>
      <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap" }}>
        {AVATAR_COLORS.map((c) => (
          <button type="button" key={c} onClick={() => setColor(c)} aria-label={c} style={{
            width: 32, height: 32, borderRadius: "50%", background: c, cursor: "pointer",
            border: color === c ? "3px solid #fff" : "3px solid transparent",
          }} />
        ))}
      </div>
      {error && <div style={{ color: "#FF6B6B", fontSize: 13, marginBottom: 12 }}>{error}</div>}
      <Button type="submit" disabled={busy || !name.trim() || !validUser}>{busy ? "Creating…" : "Let's go"}</Button>
    </form>
  );
}

function Label({ children }) {
  return <div style={{ color: "#ffffffbb", fontSize: 11, fontFamily: SERIF, marginBottom: 8, letterSpacing: 0.5 }}>{children}</div>;
}
