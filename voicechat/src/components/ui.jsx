import { useRef } from "react";
import { initials } from "../lib/format";

export const FONT = "'Plus Jakarta Sans', sans-serif";
export const MONO = "'DM Mono', monospace";
export const SERIF = "'Lora', serif";
export const ACCENT = "#FF9F43";
export const GRADIENT = "linear-gradient(135deg, #FF9F43, #FF6B6B)";

export function Avatar({ user, size = 36, onLongPress, online }) {
  const timer = useRef(null);
  const start = () => { if (onLongPress) timer.current = setTimeout(onLongPress, 500); };
  const end = () => clearTimeout(timer.current);
  const color = user?.color || "#888";
  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <div
        onPointerDown={start} onPointerUp={end} onPointerLeave={end} onPointerCancel={end}
        onContextMenu={(e) => { if (onLongPress) e.preventDefault(); }}
        style={{
          width: size, height: size, borderRadius: "50%",
          background: user?.avatar_url ? `center / cover no-repeat url("${user.avatar_url}")` : color,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: size * 0.33, fontWeight: 700, color: "#1a1a2e", fontFamily: MONO,
          boxShadow: `0 0 0 2px #1a1a2e, 0 0 0 3px ${color}44`,
          userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
        }}>
        {!user?.avatar_url && initials(user?.display_name)}
      </div>
      {online && (
        <div style={{
          position: "absolute", bottom: 1, right: 1,
          width: Math.max(9, size * 0.22), height: Math.max(9, size * 0.22), borderRadius: "50%",
          background: "#2ecc71", border: "2px solid #13132a",
        }} />
      )}
    </div>
  );
}

export function Sheet({ onClose, children, z = 200 }) {
  return (
    <div onClick={onClose} style={{
      position: "absolute", inset: 0, zIndex: z, display: "flex", alignItems: "flex-end",
      background: "#00000099", animation: "fadeIn 0.2s ease",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: "100%", background: "#1a1a30", borderRadius: "24px 24px 0 0",
        padding: "20px 20px calc(28px + var(--sab))", border: "1px solid #ffffff11",
        animation: "slideUp 0.25s cubic-bezier(.34,1.2,.64,1)", maxHeight: "88%", overflowY: "auto",
      }}>
        <div style={{ width: 36, height: 4, borderRadius: 2, background: "#ffffff22", margin: "-8px auto 16px" }} />
        {children}
      </div>
    </div>
  );
}

export function Dialog({ onClose, children, danger, z = 210 }) {
  return (
    <div onClick={onClose} style={{
      position: "absolute", inset: 0, zIndex: z, display: "flex", alignItems: "center", justifyContent: "center",
      background: "#00000099", animation: "fadeIn 0.2s ease", padding: 24,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: "100%", maxWidth: 380, background: "#1a1a30", borderRadius: 24, padding: 24,
        border: `1px solid ${danger ? "#FF6B6B33" : "#ffffff11"}`,
        boxShadow: danger ? "0 0 40px #FF6B6B22" : "none",
        animation: "popIn 0.3s cubic-bezier(.34,1.56,.64,1)",
      }}>{children}</div>
    </div>
  );
}

export function Button({ children, variant = "primary", style, disabled, ...rest }) {
  const variants = {
    primary: { background: disabled ? "#ffffff11" : GRADIENT, color: disabled ? "#ffffff44" : "#fff", border: "none" },
    ghost: { background: "#ffffff0d", color: "#ffffffbb", border: "1px solid #ffffff11" },
    danger: { background: "linear-gradient(135deg, #FF6B6B, #cc2200)", color: "#fff", border: "none" },
    soft: { background: "rgba(255,159,67,0.15)", color: ACCENT, border: "1px solid rgba(255,159,67,0.35)" },
  };
  return (
    <button disabled={disabled} {...rest} style={{
      padding: "12px 16px", borderRadius: 14, fontSize: 14, fontWeight: 700, fontFamily: FONT,
      cursor: disabled ? "not-allowed" : "pointer", transition: "all 0.15s", ...variants[variant], ...style,
    }}>{children}</button>
  );
}

export function TextInput({ style, ...rest }) {
  return (
    <input {...rest} style={{
      width: "100%", background: "#ffffff0d", border: "1px solid #ffffff22", borderRadius: 12,
      padding: "12px 14px", color: "#fff", fontSize: 16, fontFamily: FONT, outline: "none", ...style,
    }} />
  );
}

export function SectionLabel({ children }) {
  return (
    <div style={{ fontSize: 11, color: "#ffffffaa", fontFamily: SERIF, letterSpacing: 1, marginBottom: 10, paddingLeft: 4 }}>
      {children}
    </div>
  );
}

export const glassCard = {
  background: "rgba(255,255,255,0.08)",
  backdropFilter: "blur(24px) saturate(180%)",
  WebkitBackdropFilter: "blur(24px) saturate(180%)",
  borderRadius: 18,
  border: "1px solid rgba(255,255,255,0.18)",
  boxShadow: "0 4px 24px rgba(0,0,0,0.18)",
  overflow: "hidden",
};

export function ScreenHeader({ title, subtitle, onBack, right }) {
  return (
    <div style={{ padding: "8px 20px 16px", flexShrink: 0, display: "flex", alignItems: "flex-end", gap: 12 }}>
      <div style={{ flex: 1 }}>
        {onBack && (
          <button onClick={onBack} style={{
            background: "none", border: "none", cursor: "pointer", color: ACCENT, fontSize: 14,
            fontWeight: 600, padding: 0, marginBottom: 8, fontFamily: FONT,
          }}>‹ Back</button>
        )}
        <div style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: -1, lineHeight: 1 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: ACCENT, fontWeight: 500, marginTop: 4 }}>{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder }) {
  return (
    <div style={{ padding: "0 20px 12px", flexShrink: 0 }}>
      <div style={{
        background: "#ffffff0d", borderRadius: 14, padding: "0 14px", display: "flex",
        alignItems: "center", gap: 8, border: "1px solid #ffffff11",
      }}>
        <span style={{ color: "#ffffff44", fontSize: 14 }}>🔍</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{
          flex: 1, background: "none", border: "none", outline: "none", color: "#fff",
          fontSize: 15, padding: "10px 0", fontFamily: FONT,
        }} />
        {value && <button onClick={() => onChange("")} style={{ background: "none", border: "none", color: "#ffffff55", fontSize: 14, cursor: "pointer" }}>✕</button>}
      </div>
    </div>
  );
}

export function BottomNav({ screen, setScreen, badge }) {
  const items = [
    { icon: "💬", label: "Chats", key: "chats" },
    { icon: "👥", label: "Friends", key: "contacts" },
    { icon: "⚙️", label: "Settings", key: "settings" },
  ];
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-around",
      padding: "10px 20px calc(8px + var(--sab))", borderTop: "1px solid #ffffff0d", flexShrink: 0,
    }}>
      {items.map((item) => (
        <button key={item.key} onClick={() => setScreen(item.key)} style={{
          background: "none", border: "none", cursor: "pointer", position: "relative",
          display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
        }}>
          <span style={{ fontSize: 22 }}>{item.icon}</span>
          {badge?.[item.key] > 0 && (
            <span style={{
              position: "absolute", top: -4, right: -8, minWidth: 18, height: 18, borderRadius: 9,
              background: "#FF6B6B", color: "#fff", fontSize: 10, fontWeight: 700, display: "flex",
              alignItems: "center", justifyContent: "center", padding: "0 5px",
            }}>{badge[item.key]}</span>
          )}
          <span style={{
            fontSize: 10, fontFamily: SERIF, color: screen === item.key ? ACCENT : "#ffffff44",
            fontWeight: screen === item.key ? 600 : 400,
          }}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ListButton({ icon, label, sub, onClick, danger, right }) {
  return (
    <button onClick={onClick} className="hover-row" style={{
      width: "100%", display: "flex", alignItems: "center", gap: 14, background: "none", border: "none",
      cursor: "pointer", padding: "9px 12px", borderRadius: 14, marginBottom: 2, textAlign: "left",
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: 12, flexShrink: 0, fontSize: 18,
        background: danger ? "#FF6B6B22" : "#ffffff0d", border: `1px solid ${danger ? "#FF6B6B44" : "#ffffff11"}`,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>{icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ color: danger ? "#FF6B6B" : "#fff", fontWeight: 600, fontSize: 14 }}>{label}</div>
        {sub && <div style={{ color: "#ffffff55", fontSize: 12, marginTop: 1 }}>{sub}</div>}
      </div>
      {right}
    </button>
  );
}
