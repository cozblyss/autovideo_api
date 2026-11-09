import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { supabase, isConfigured } from "./lib/supabase";
import { registerPush } from "./lib/push";
import { AppProvider, useApp } from "./state";
import Auth from "./screens/Auth";
import Onboarding from "./screens/Onboarding";
import ChatList from "./screens/ChatList";
import Chat from "./screens/Chat";
import Contacts from "./screens/Contacts";
import Settings from "./screens/Settings";
import { BottomNav, Avatar, Sheet, ListButton } from "./components/ui";
import {
  ContactOptionsModal, GiftMessageModal, SelfDestructModal, AddFriendModal, ReportModal, bgStyle,
} from "./components/modals";

export default function App() {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(undefined);

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) { setProfile(undefined); return; }
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle()
      .then(({ data }) => setProfile(data ?? null));
  }, [userId]);

  if (!isConfigured) return <Frame><NotConfigured /></Frame>;
  if (session === undefined || (session && profile === undefined)) {
    return <Frame><div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}><span className="spinner" /></div></Frame>;
  }
  if (!session) return <Frame><Auth /></Frame>;
  if (!profile) return <Frame><Onboarding userId={userId} email={session.user.email} onDone={setProfile} /></Frame>;

  return (
    <AppProvider key={userId} profile={profile} setProfile={setProfile}>
      <Shell />
    </AppProvider>
  );
}

function Frame({ children, style }) {
  return (
    <div className="app-outer">
      <div className="app-frame" style={style || { background: "#13132a" }}>{children}</div>
    </div>
  );
}

function Shell() {
  const app = useApp();
  const [screen, setScreen] = useState("chats");
  const [chatId, setChatId] = useState(null);
  const [contactModal, setContactModal] = useState(null);
  const [giftModal, setGiftModal] = useState(null);
  const [selfDestructModal, setSelfDestructModal] = useState(null);
  const [specialModal, setSpecialModal] = useState(null);
  const [addFriend, setAddFriend] = useState(false);
  const [report, setReport] = useState(null);
  const [sendMode, setSendMode] = useState(null); // { contactId, selfDestruct?, unlockAt? }

  const openChat = (id) => { setChatId(id); setScreen("chat"); setContactModal(null); };
  const contact = chatId ? app.friends.find((f) => f.id === chatId) || app.people[chatId] : null;

  // Ask for notification permission once signed in (native builds only).
  useEffect(() => { registerPush(app.me.id, openChat); }, [app.me.id]);

  // Android hardware back button
  useEffect(() => {
    if (Capacitor.getPlatform() !== "android") return;
    let handle;
    import("@capacitor/app").then(({ App }) => {
      handle = App.addListener("backButton", () => {
        if (screen === "chat" || screen === "contacts" || screen === "settings") setScreen("chats");
        else App.minimizeApp();
      });
    });
    return () => { handle?.then((h) => h.remove()); };
  }, [screen]);

  const ringFrom = app.ringing ? app.people[app.ringing.from] : null;

  return (
    <Frame style={bgStyle(app.prefs.chatBg)}>
      {screen === "chat" && contact ? (
        <Chat
          contact={contact}
          onBack={() => setScreen("chats")}
          openOptions={setContactModal}
          sendMode={sendMode}
          setSendMode={setSendMode}
          onReport={setReport}
          onSpecial={setSpecialModal}
        />
      ) : (
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
          {screen === "chats" && (
            <ChatList openChat={openChat} openOptions={setContactModal} openAddFriend={() => setAddFriend(true)} />
          )}
          {screen === "contacts" && (
            <Contacts openChat={openChat} openOptions={setContactModal} openAddFriend={() => setAddFriend(true)} onBack={() => setScreen("chats")} />
          )}
          {screen === "settings" && <Settings onBack={() => setScreen("chats")} openChat={openChat} />}
          <BottomNav screen={screen} setScreen={setScreen} badge={{ contacts: app.incoming.length }} />
        </div>
      )}

      {ringFrom && (
        <div onClick={() => { openChat(ringFrom.id); app.setRinging(null); }} style={{
          position: "absolute", top: "calc(10px + var(--sat))", left: 12, right: 12, zIndex: 400,
          background: app.ringing.urgent ? "linear-gradient(135deg, #FF6B6B, #cc2200)" : "linear-gradient(135deg, #FF9F43, #FF6B6B)",
          borderRadius: 18, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer",
          boxShadow: "0 12px 40px #00000088", animation: "slideDown 0.3s cubic-bezier(.34,1.4,.64,1)",
        }}>
          <span style={{ fontSize: 26, animation: `${app.ringing.urgent ? "doorbellUrgentRing 0.1s" : "doorbellRing 0.15s"} ease infinite alternate` }}>🔔</span>
          <Avatar user={ringFrom} size={34} />
          <div style={{ flex: 1, color: "#fff" }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>{ringFrom.display_name} is at the door{app.ringing.urgent ? "!" : ""}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>{app.ringing.urgent ? "Urgent ring — tap to reply" : "Are you there? Tap to reply"}</div>
          </div>
        </div>
      )}

      {app.toast && (
        <div key={app.toast.id} style={{
          position: "absolute", bottom: "calc(96px + var(--sab))", left: "50%", transform: "translateX(-50%)", zIndex: 500,
          background: "#1e1e3aee", border: "1px solid #ffffff22", borderRadius: 14, padding: "10px 16px",
          color: "#fff", fontSize: 13, display: "flex", gap: 8, alignItems: "center", maxWidth: "88%",
          boxShadow: "0 8px 32px #00000088", animation: "slideUp 0.2s ease", backdropFilter: "blur(12px)",
        }}>
          <span>{app.toast.icon}</span><span>{app.toast.text}</span>
        </div>
      )}

      {contactModal && (
        <ContactOptionsModal
          contact={contactModal}
          onClose={() => setContactModal(null)}
          onOpenChat={() => openChat(contactModal.id)}
          onGift={(c) => { setContactModal(null); setGiftModal(c); }}
          onSelfDestruct={(c) => { setContactModal(null); setSelfDestructModal(c); }}
          onReport={(t) => { setContactModal(null); setReport(t); }}
        />
      )}
      {specialModal && (
        <Sheet onClose={() => setSpecialModal(null)}>
          <div style={{ fontWeight: 700, color: "#fff", fontSize: 17, marginBottom: 12 }}>Special delivery</div>
          <ListButton icon="🎁" label="Gift-Wrapped Message" sub="Locked until a time you choose"
            onClick={() => { setGiftModal(specialModal); setSpecialModal(null); }} />
          <ListButton icon="💣" label="Self-Destructing Message" sub="Gone after it's heard" danger
            onClick={() => { setSelfDestructModal(specialModal); setSpecialModal(null); }} />
        </Sheet>
      )}
      {giftModal && (
        <GiftMessageModal contact={giftModal} onClose={() => setGiftModal(null)}
          onWrap={(unlockAt) => { setSendMode({ contactId: giftModal.id, unlockAt }); openChat(giftModal.id); setGiftModal(null); }} />
      )}
      {selfDestructModal && (
        <SelfDestructModal contact={selfDestructModal} onClose={() => setSelfDestructModal(null)}
          onArm={(secs) => { setSendMode({ contactId: selfDestructModal.id, selfDestruct: secs }); openChat(selfDestructModal.id); setSelfDestructModal(null); }} />
      )}
      {addFriend && <AddFriendModal onClose={() => setAddFriend(false)} />}
      {report && <ReportModal target={report} onClose={() => setReport(null)} />}
    </Frame>
  );
}

function NotConfigured() {
  return (
    <div style={{ flex: 1, padding: 28, display: "flex", flexDirection: "column", justifyContent: "center", color: "#ffffffcc", fontSize: 14, lineHeight: 1.7 }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>🔧</div>
      <div style={{ color: "#fff", fontWeight: 800, fontSize: 20, marginBottom: 8 }}>Almost there</div>
      Copy <code>.env.example</code> to <code>.env</code> and fill in <code>VITE_SUPABASE_URL</code> and{" "}
      <code>VITE_SUPABASE_ANON_KEY</code> from your Supabase project, then restart the dev server.
    </div>
  );
}
