import { useState } from "react";
import { supabase, PRIVACY_URL } from "../lib/supabase";
import { Button, TextInput, FONT, ACCENT } from "../components/ui";

export function Brand({ big }) {
  return (
    <div style={{ textAlign: "center", marginBottom: big ? 36 : 20 }}>
      <div style={{
        width: 84, height: 84, borderRadius: 26, margin: "0 auto 18px", fontSize: 40,
        background: "linear-gradient(135deg, #FF9F43, #FF6B6B)", display: "flex", alignItems: "center",
        justifyContent: "center", boxShadow: "0 12px 40px #FF9F4355",
      }}>🎙</div>
      <div style={{ fontSize: 32, fontWeight: 800, color: "#fff", letterSpacing: -1 }}>VoiceChat</div>
      <div style={{ fontSize: 13, color: ACCENT, fontWeight: 500, marginTop: 4 }}>voice-first messaging with your friends</div>
    </div>
  );
}

export default function Auth() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState("email"); // email | code | password
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const sendCode = async (e) => {
    e?.preventDefault();
    setBusy(true); setError("");
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(error.message); else setStep("code");
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError("That code didn't work. Check it, or send a new one.");
  };

  const signInPassword = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(error.message);
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "24px 28px" }}>
      <Brand big />
      {step === "email" && (
        <form onSubmit={sendCode}>
          <TextInput type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com"
            value={email} onChange={(e) => setEmail(e.target.value)} style={{ marginBottom: 12 }} />
          <Button type="submit" disabled={busy || !email.includes("@")} style={{ width: "100%" }}>
            {busy ? "Sending…" : "Continue with email"}
          </Button>
          <p style={{ color: "#ffffff55", fontSize: 12, textAlign: "center", marginTop: 14, lineHeight: 1.6 }}>
            We'll email you a 6-digit code. No password needed.
          </p>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={verify}>
          <p style={{ color: "#ffffffbb", fontSize: 14, textAlign: "center", marginBottom: 14, lineHeight: 1.6 }}>
            Enter the code we sent to<br /><b style={{ color: "#fff" }}>{email}</b>
          </p>
          <TextInput autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="123456"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            style={{ marginBottom: 12, textAlign: "center", fontSize: 24, letterSpacing: 8 }} />
          <Button type="submit" disabled={busy || code.length < 6} style={{ width: "100%" }}>{busy ? "Checking…" : "Sign in"}</Button>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
            <LinkBtn onClick={() => { setStep("email"); setCode(""); }}>‹ Change email</LinkBtn>
            <LinkBtn onClick={sendCode}>Resend code</LinkBtn>
          </div>
        </form>
      )}
      {step === "password" && (
        <form onSubmit={signInPassword}>
          <TextInput type="email" autoComplete="email" placeholder="Email" value={email}
            onChange={(e) => setEmail(e.target.value)} style={{ marginBottom: 10 }} />
          <TextInput type="password" autoComplete="current-password" placeholder="Password" value={password}
            onChange={(e) => setPassword(e.target.value)} style={{ marginBottom: 12 }} />
          <Button type="submit" disabled={busy || !password} style={{ width: "100%" }}>{busy ? "Signing in…" : "Sign in"}</Button>
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <LinkBtn onClick={() => setStep("email")}>Use an email code instead</LinkBtn>
          </div>
        </form>
      )}
      {error && <div style={{ color: "#FF6B6B", fontSize: 13, textAlign: "center", marginTop: 12 }}>{error}</div>}

      <div style={{ marginTop: "auto", paddingTop: 32, textAlign: "center", fontSize: 11, color: "#ffffff44", lineHeight: 1.8 }}>
        By continuing you agree to our <a href={PRIVACY_URL} target="_blank" rel="noreferrer" style={{ color: "#ffffff88" }}>Privacy Policy</a>.
        {step === "email" && (<><br /><LinkBtn small onClick={() => setStep("password")}>Sign in with password</LinkBtn></>)}
      </div>
    </div>
  );
}

function LinkBtn({ children, onClick, small }) {
  return (
    <button type="button" onClick={onClick} style={{
      background: "none", border: "none", color: small ? "#ffffff66" : ACCENT, fontSize: small ? 11 : 13,
      fontWeight: 600, cursor: "pointer", fontFamily: FONT, padding: 0,
    }}>{children}</button>
  );
}
