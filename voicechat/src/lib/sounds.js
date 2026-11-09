let ctxRef = null;

export function getAudioCtx() {
  if (!ctxRef || ctxRef.state === "closed") {
    ctxRef = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctxRef.state === "suspended") ctxRef.resume();
  return ctxRef;
}

export const MSG_SOUNDS = [
  { id: "chime", label: "Chime", icon: "🎵", desc: "Soft two-tone chime" },
  { id: "ping", label: "Ping", icon: "🔔", desc: "Clean single ping" },
  { id: "pop", label: "Pop", icon: "💬", desc: "Friendly bubble pop" },
  { id: "ding", label: "Ding", icon: "✨", desc: "Bright bell ding" },
  { id: "whoosh", label: "Whoosh", icon: "🌊", desc: "Smooth incoming swoosh" },
  { id: "none", label: "Silent", icon: "🔕", desc: "No sound" },
];

export const DOORBELL_SOUNDS = [
  { id: "classic", label: "Classic", icon: "🏠", desc: "Ding-dong, warm tone" },
  { id: "modern", label: "Modern", icon: "🔷", desc: "Clean digital chime" },
  { id: "vintage", label: "Vintage", icon: "📻", desc: "Old-school ring" },
  { id: "gentle", label: "Gentle", icon: "🌸", desc: "Soft melodic tone" },
  { id: "bold", label: "Bold", icon: "⚡", desc: "Loud & clear" },
  { id: "none", label: "Silent", icon: "🔕", desc: "No doorbell sound" },
];

export function playMsgSound(id) {
  if (!id || id === "none") return;
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  if (id === "chime") {
    osc.type = "sine"; osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1100, now + 0.15);
    gain.gain.setValueAtTime(0.4, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.start(now); osc.stop(now + 0.55);
  } else if (id === "ping") {
    osc.type = "sine"; osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.3);
    gain.gain.setValueAtTime(0.5, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now); osc.stop(now + 0.4);
  } else if (id === "pop") {
    osc.type = "sine"; osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    gain.gain.setValueAtTime(0.6, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now); osc.stop(now + 0.12);
  } else if (id === "ding") {
    osc.type = "triangle"; osc.frequency.setValueAtTime(1760, now);
    gain.gain.setValueAtTime(0.5, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.start(now); osc.stop(now + 0.65);
  } else if (id === "whoosh") {
    osc.type = "sawtooth"; osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.2);
    gain.gain.setValueAtTime(0.01, now); gain.gain.linearRampToValueAtTime(0.3, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now); osc.stop(now + 0.4);
  }
}

function tone(ctx, freq, t, dur, type = "sine", vol = 0.5) {
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.connect(g); g.connect(ctx.destination);
  o.type = type; o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.7, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.2);
  o.start(t); o.stop(t + dur + 0.25);
}

function doorbellPattern(ctx, id, start) {
  if (id === "classic") { tone(ctx, 880, start, 0.25); tone(ctx, 660, start + 0.35, 0.25); }
  else if (id === "modern") { tone(ctx, 1320, start, 0.15); tone(ctx, 1100, start + 0.2, 0.15); tone(ctx, 880, start + 0.4, 0.2); }
  else if (id === "vintage") { tone(ctx, 440, start, 0.3, "square", 0.3); tone(ctx, 330, start + 0.4, 0.3, "square", 0.3); }
  else if (id === "gentle") { tone(ctx, 1047, start, 0.4); tone(ctx, 784, start + 0.5, 0.4); }
  else if (id === "bold") { tone(ctx, 523, start, 0.3); tone(ctx, 392, start + 0.35, 0.3); tone(ctx, 523, start + 0.7, 0.3); }
}

/** Preview = one ring. Incoming ring = several; urgent = rapid triple dings. */
export function playDoorbell(id, { rings = 1, urgent = false } = {}) {
  if (!id || id === "none") return;
  const ctx = getAudioCtx();
  const now = ctx.currentTime;
  if (urgent) {
    for (let round = 0; round < 5; round++) {
      for (let d = 0; d < 3; d++) tone(ctx, 1100, now + round * 1.1 + d * 0.18, 0.12, "sine", 0.6);
    }
    return;
  }
  for (let i = 0; i < rings; i++) doorbellPattern(ctx, id, now + i * 1.2);
}
