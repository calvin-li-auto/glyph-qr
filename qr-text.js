// Pure helpers shared by the page and the tests. No DOM access here.
const URL_RE = /^(https?:\/\/|www\.)[^\s]+\.[^\s]+$/i;

export function isLink(text) {
  return URL_RE.test(text.trim());
}

export function normalizeLink(text) {
  const t = text.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

// Installed Android PWAs open plain links in an in-app view; an intent URL hands them to the real browser.
export function toExternalHref(url, env) {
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
export function resolveResultContent(content, scannedText) {
  return content ?? scannedText ?? "";
}
