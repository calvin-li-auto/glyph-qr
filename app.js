// ---------- text helpers ----------

const URL_RE = /^(https?:\/\/|www\.)[^\s]+\.[^\s]+$/i;

function isLink(text) {
  return URL_RE.test(text.trim());
}

function normalizeLink(text) {
  const t = text.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

// Installed Android PWAs open plain links in an in-app view; an intent URL hands them to the real browser.
function toExternalHref(url, env) {
  const m = /^(https?):\/\/(.+)$/i.exec(url);
  if (!env.android || !env.standalone || !m) return { href: url, intent: false };
  const scheme = (m[1] ?? "https").toLowerCase();
  return {
    href:
      `intent://${m[2]}#Intent;scheme=${scheme};action=android.intent.action.VIEW;` +
      `category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(url)};end`,
    intent: true,
  };
}

// A ?content= link wins over privately scanned text (an explicit empty value included).
function resolveResultContent(content, scannedText) {
  return content ?? scannedText ?? "";
}

const $ = (id) => document.getElementById(id);
const TITLES = {
  scanner: ["Glyph — Offline QR Scanner & Maker", "Scan QR codes with your camera or a photo, and make new ones — works fully offline."],
  results: ["QR Results — Glyph", "Read, copy, and edit your QR code text with Glyph, fully offline."],
};

// ---------- views & navigation ----------
// Scanned text travels only in history state; the URL carries text only after "Move text to URL".

function wantsResults(params) {
  return params.has("content") || params.get("view") === "results";
}

function route() {
  const params = new URLSearchParams(location.search);
  const view = wantsResults(params) ? "results" : "scanner";
  $("scanner").hidden = view !== "scanner";
  $("results").hidden = view !== "results";
  $("back").hidden = view !== "results";
  const [title, description] = TITLES[view];
  document.title = title;
  document.querySelector('meta[name="description"]').content = description;
  if (view === "results") {
    camera.stop();
    showResults(resolveResultContent(params.get("content") ?? undefined, history.state?.qrText));
  } else {
    void camera.start();
  }
}

function openResults(text) {
  history.pushState({ qrText: text }, "", "?view=results");
  route();
}

// ---------- scanner ----------

function decode(ctx, w, h) {
  return window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" });
}

function setScanError(message) {
  $("scan-error").textContent = message ?? "";
  $("scan-error").hidden = !message;
}

const camera = (() => {
  const video = $("video");
  const canvas = $("frame");
  let stream = null;
  let raf = 0;
  let request = 0; // bumps on every start/stop so stale getUserMedia results are discarded

  function setActive(active) {
    $("scanning").hidden = !active;
    $("camera-off").hidden = active;
    $("start").hidden = active;
    $("stop").hidden = !active;
  }

  function stop() {
    request += 1;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    setActive(false);
  }

  function tick() {
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const code = decode(ctx, canvas.width, canvas.height);
      if (code?.data) {
        navigator.vibrate?.(60);
        stop();
        openResults(code.data);
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  }

  async function start() {
    if (stream) return;
    const current = ++request;
    setScanError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (current !== request) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = s;
      video.srcObject = s;
      await video.play();
      if (current !== request) return;
      setActive(true);
      raf = requestAnimationFrame(tick);
    } catch {
      if (current !== request) return;
      stop();
      setScanError("Couldn't open the camera. Check camera permission, or scan a saved image instead.");
    }
  }

  return { start, stop };
})();

async function scanFile(file) {
  setScanError(null);
  try {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bmp.close();
      setScanError("Couldn't read that image file.");
      return;
    }
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const code = decode(ctx, canvas.width, canvas.height);
    if (code?.data) {
      camera.stop();
      openResults(code.data);
    } else setScanError("No QR code found in that image.");
  } catch {
    setScanError("Couldn't read that image file.");
  }
}

// ---------- results ----------

const env = {
  android: /Android/i.test(navigator.userAgent),
  standalone: window.matchMedia("(display-mode: standalone)").matches,
};
let qrToken = 0;

function renderText(text) {
  const link = isLink(text) ? toExternalHref(normalizeLink(text), env) : null;
  const a = $("result-link");
  const p = $("result-text");
  a.hidden = !link;
  p.hidden = !!link;
  if (link) {
    a.href = link.href;
    if (link.intent) a.removeAttribute("target");
    else a.target = "_blank";
    $("result-link-text").textContent = text;
  } else if (text) {
    p.textContent = text;
  } else {
    p.innerHTML = '<span class="muted">(empty)</span>';
  }

  const token = ++qrToken;
  const img = $("qr-img");
  const showImg = (src) => {
    if (token !== qrToken) return;
    img.hidden = !src;
    $("qr-empty").hidden = !!src;
    if (src) img.src = src;
    else img.removeAttribute("src");
  };
  if (!text) return showImg("");
  window.QRCode.toDataURL(text, { margin: 2, width: 640, errorCorrectionLevel: "M" })
    .then(showImg)
    .catch(() => showImg(""));
}

function showResults(text) {
  $("qr-text").value = text;
  renderText(text);
}

// ---------- wiring ----------

$("start").addEventListener("click", () => void camera.start());
$("stop").addEventListener("click", () => camera.stop());
$("create").addEventListener("click", () => {
  camera.stop();
  openResults("");
});
$("file").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (f) void scanFile(f);
  e.target.value = "";
});
$("back").addEventListener("click", () => {
  history.pushState(null, "", location.pathname);
  route();
});
$("qr-text").addEventListener("input", (e) => renderText(e.target.value));

let copiedTimer = 0;
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("qr-text").value);
  } catch {
    return;
  }
  $("copy-label").textContent = "Copied";
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => ($("copy-label").textContent = "Copy text"), 1500);
});
$("to-url").addEventListener("click", () => {
  const params = new URLSearchParams(location.search);
  params.set("view", "results");
  params.set("content", $("qr-text").value);
  history.replaceState(history.state, "", `?${params}`);
});

window.addEventListener("popstate", route);
document.addEventListener("visibilitychange", () => {
  // Release the camera when the page is hidden; resume only if the scanner is showing.
  if (document.hidden) camera.stop();
  else if (!$("scanner").hidden) void camera.start();
});

route();

// ---------- offline support ----------

function swRefused() {
  if (window.self !== window.top) return true;
  return new URLSearchParams(location.search).get("sw") === "off";
}

if ("serviceWorker" in navigator) {
  if (swRefused()) {
    navigator.serviceWorker.getRegistrations().then((regs) =>
      regs.filter((r) => r.scope === new URL("./", location.href).href).forEach((r) => r.unregister()),
    );
  } else {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}
