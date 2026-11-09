import { getAudioCtx } from "./sounds";

export const MAX_SECONDS = 30;

// iOS records AAC/MP4; Chrome/Android support MP4 too on recent versions.
// Prefer MP4 so every device can play every message.
function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
  return candidates.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? "";
}

export function canRecord() {
  return Boolean(navigator.mediaDevices?.getUserMedia) && pickMime() !== null;
}

function downsample(levels, bars = 40) {
  if (!levels.length) return Array(bars).fill(0.2);
  const out = [];
  for (let i = 0; i < bars; i++) {
    const from = Math.floor((i / bars) * levels.length);
    const to = Math.max(from + 1, Math.floor(((i + 1) / bars) * levels.length));
    out.push(Math.max(...levels.slice(from, to)));
  }
  const peak = Math.max(...out, 0.01);
  return out.map((v) => Math.round(Math.min(1, Math.max(0.12, v / peak)) * 100) / 100);
}

/**
 * Starts recording from the microphone.
 * Returns { stop(): Promise<{ blob, mime, duration, waveform }>, cancel() }.
 */
export async function startRecording({ onTick, onLimit } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const mime = pickMime();
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

  // live level meter → waveform bars
  const ctx = getAudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  const levels = [];
  const started = performance.now();
  let limited = false;

  const iv = setInterval(() => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    const level = Math.sqrt(sum / buf.length);
    levels.push(level);
    const elapsed = (performance.now() - started) / 1000;
    onTick?.(elapsed, level);
    if (elapsed >= MAX_SECONDS && !limited) { limited = true; onLimit?.(); }
  }, 80);

  rec.start(250);

  const cleanup = () => {
    clearInterval(iv);
    try { source.disconnect(); } catch { /* already gone */ }
    stream.getTracks().forEach((t) => t.stop());
  };

  return {
    stop: () => new Promise((resolve) => {
      clearInterval(iv); // no more ticks once the user lets go
      const duration = Math.min(MAX_SECONDS, (performance.now() - started) / 1000);
      rec.onstop = () => {
        cleanup();
        const type = (rec.mimeType || mime || "audio/webm").split(";")[0];
        resolve({ blob: new Blob(chunks, { type }), mime: type, duration, waveform: downsample(levels) });
      };
      rec.stop();
    }),
    cancel: () => { clearInterval(iv); rec.onstop = cleanup; if (rec.state !== "inactive") rec.stop(); else cleanup(); },
  };
}
