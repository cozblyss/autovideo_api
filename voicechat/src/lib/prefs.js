// Per-device preferences (background, sounds). Wrapped in try/catch because
// storage can be unavailable (private mode, cleared data).
const KEY = "voicechat.prefs.v1";

export function loadPrefs() {
  try { return { msgSound: "chime", doorbellSound: "classic", chatBg: null, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { msgSound: "chime", doorbellSound: "classic", chatBg: null }; }
}

export function savePrefs(prefs) {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* quota or disabled */ }
}

/** Downscale an image file to a JPEG data URL so it fits in local storage. */
export function imageFileToDataUrl(file, maxSize = 1080, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function imageFileToBlob(file, maxSize = 512, quality = 0.85) {
  return imageFileToDataUrl(file, maxSize, quality).then((d) => fetch(d).then((r) => r.blob()));
}
