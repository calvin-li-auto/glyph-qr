import { test } from "node:test";
import assert from "node:assert/strict";
import { isLink, normalizeLink, resolveResultContent, toExternalHref } from "../qr-text.js";

test("treats http(s) URLs as links", () => assert.equal(isLink("https://example.com/a"), true));

test("treats www. addresses as links and adds https", () => {
  assert.equal(isLink("www.example.com"), true);
  assert.equal(normalizeLink("www.example.com"), "https://www.example.com");
});

test("does not treat plain text as a link", () => assert.equal(isLink("hello world"), false));

test("uses an intent link on installed Android", () =>
  assert.equal(
    toExternalHref("https://a.com/x?y=1", { android: true, standalone: true }).href,
    "intent://a.com/x?y=1#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=https%3A%2F%2Fa.com%2Fx%3Fy%3D1;end",
  ));

test("keeps the link when not installed", () =>
  assert.equal(toExternalHref("https://a.com", { android: true, standalone: false }).href, "https://a.com"));

test("keeps the link off Android", () =>
  assert.equal(toExternalHref("https://a.com", { android: false, standalone: true }).href, "https://a.com"));

test("never rewrites mailto", () =>
  assert.equal(toExternalHref("mailto:a@b.c", { android: true, standalone: true }).href, "mailto:a@b.c"));

test("prefers URL content over scanned history state", () =>
  assert.equal(resolveResultContent("shared content", "private scan"), "shared content"));

test("uses scanned history state when the content parameter is absent", () =>
  assert.equal(resolveResultContent(undefined, "private scan"), "private scan"));

test("keeps an explicit empty parameter instead of falling back to scanned text", () =>
  assert.equal(resolveResultContent("", "private scan"), ""));

test("round-trips Unicode and URL punctuation through the query string", () => {
  const content = "日本語 👋 café\nhttps://example.com/?a=1&b=two+three#part %";
  const params = new URLSearchParams({ view: "results", content });
  assert.equal(new URLSearchParams(`?${params}`).get("content"), content);
});
