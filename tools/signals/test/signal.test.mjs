import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { onRequest, cutoffDay, pageKey } from "../../../functions/api/signal.js";

const read = (p) => readFileSync(new URL("../../../" + p, import.meta.url), "utf8");
const SITE = "https://arithim.com";

function makeEnv() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(read("migrations-signals/0001_signals.sql"));
  const prepare = (sql) => {
    const stmt = raw.prepare(sql);
    return { bind: (...a) => ({ run: async () => stmt.run(...a) }) };
  };
  return { raw, env: { SIGNALS_DB: { prepare } } };
}

const rows = (raw) => raw.prepare("SELECT event, page, product, referrer_group, n FROM signals ORDER BY event, page").all().map((r) => ({ ...r }));

async function post(env, body, headers = {}, method = "POST") {
  const h = { origin: SITE, "user-agent": "Mozilla/5.0 (iPhone) Safari/605.1.15", ...headers };
  for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
  const init = { method, headers: h };
  if (method === "POST") init.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await onRequest({ request: new Request(SITE + "/api/signal", init), env });
  assert.equal(res.status, 204);
}

const view = { event: "page_view", page: "/contact", product: "", referrer: "search" };

test("each event is counted, and repeats add to the same row", async () => {
  const { raw, env } = makeEnv();
  await post(env, view);
  await post(env, view);
  await post(env, { event: "sample_open", page: "/", product: "portfolio-screen", referrer: "ai" });
  await post(env, { event: "form_start", page: "/product-portfolio-screen", product: "portfolio-screen", referrer: "internal" });
  await post(env, { event: "form_sent", page: "/contact.html", product: "", referrer: "none" });
  assert.deepEqual(rows(raw), [
    { event: "form_sent", page: "/contact", product: "", referrer_group: "none", n: 1 },
    { event: "form_start", page: "/product-portfolio-screen", product: "portfolio-screen", referrer_group: "internal", n: 1 },
    { event: "page_view", page: "/contact", product: "", referrer_group: "search", n: 2 },
    { event: "sample_open", page: "/", product: "portfolio-screen", referrer_group: "ai", n: 1 },
  ]);
});

test("a page view takes its product from the page, not from the caller", async () => {
  const { raw, env } = makeEnv();
  await post(env, { ...view, page: "/product-landowner-check", product: "data-api" });
  assert.equal(rows(raw)[0].product, "landowner-check");
});

test("only listed events, pages, products and referrer groups are written", async () => {
  const { raw, env } = makeEnv();
  await post(env, { ...view, event: "call_started" });
  await post(env, { ...view, page: "/jane.doe@example.com" });
  await post(env, { ...view, page: "/no-such-page" });
  await post(env, { ...view, page: "https://example.com/contact" });
  await post(env, { ...view, referrer: "https://example.com/private?q=1" });
  await post(env, { ...view, page: 7 });
  await post(env, "not json");
  await post(env, "null");
  assert.deepEqual(rows(raw), []);
  await post(env, { event: "form_sent", page: "/contact", product: "jane@example.com" });
  assert.deepEqual(rows(raw), [{ event: "form_sent", page: "/contact", product: "", referrer_group: "none", n: 1 }]);
});

test("query strings and fragments are dropped", () => {
  assert.equal(pageKey("/contact?email=a@b.com#x"), "/contact");
  assert.equal(pageKey("/index.html"), "/");
  assert.equal(pageKey("/404"), null);
});

test("the table holds no column for a person or a device", () => {
  const { raw } = makeEnv();
  const cols = raw.prepare("PRAGMA table_info(signals)").all().map((c) => c.name);
  assert.deepEqual(cols, ["day", "event", "page", "product", "referrer_group", "n"]);
});

test("oversized bodies are ignored, with or without a content length", async () => {
  const { raw, env } = makeEnv();
  await post(env, { ...view, pad: "x".repeat(600) });
  await post(env, view, { "content-length": "100000" });
  assert.deepEqual(rows(raw), []);
});

test("other origins, missing origin, other methods, privacy signals and bots are not counted", async () => {
  const { raw, env } = makeEnv();
  await post(env, view, { origin: "https://example.com" });
  await post(env, view, { origin: null });
  await post(env, view, { "sec-fetch-site": "cross-site" });
  await post(env, view, { dnt: "1" });
  await post(env, view, { "sec-gpc": "1" });
  await post(env, view, { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" });
  await post(env, view, { "user-agent": null });
  await post(env, view, {}, "GET");
  assert.deepEqual(rows(raw), []);
});

test("no binding and a failing database both answer 204", async () => {
  await post({}, view);
  await post({ SIGNALS_DB: { prepare: () => { throw new Error("D1 down"); } } }, view);
});

test("rows older than 25 months are deleted", async () => {
  assert.equal(cutoffDay("2027-01-02"), "2024-12-02");
  // A fresh copy of the module, so that it has not yet purged today.
  const fresh = await import("../../../functions/api/signal.js?purge");
  const { raw, env } = makeEnv();
  raw.prepare("INSERT INTO signals VALUES ('2000-01-01','page_view','/','','none',1)").run();
  const request = new Request(SITE + "/api/signal", { method: "POST", headers: { origin: SITE, "user-agent": "Mozilla/5.0" }, body: JSON.stringify(view) });
  await fresh.onRequest({ request, env });
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM signals WHERE day = '2000-01-01'").get().n, 0);
});

// ---- the page script ----
function browser({ navigator = {}, referrer = "", pathname = "/contact" } = {}) {
  const sent = [], on = {};
  const document = { referrer, body: {}, addEventListener: (type, fn) => (on[type] ||= []).push(fn) };
  const window = { navigator: { sendBeacon: (url, body) => (sent.push({ url, ...JSON.parse(body) }), true), ...navigator } };
  vm.runInNewContext(read("signal.js"), { window, document, location: { pathname, hostname: "arithim.com" }, URL, WeakSet });
  const fire = (type, e) => (on[type] || []).forEach((fn) => fn({ type, ...e }));
  return { sent, fire };
}

// An element that matches the given selectors and belongs to the given product.
function el(selectors, product) {
  const node = { getAttribute: () => product };
  node.closest = (s) => (s === "[data-product]" ? (product === undefined ? null : node) : selectors.includes(s) ? node : null);
  return node;
}

test("the script counts a view, a sample open, one start for each form and a sent form", () => {
  const { sent, fire } = browser();
  fire("click", { target: el(['[data-signal="sample_open"]'], "portfolio-screen") });
  fire("click", { target: el([], "x") });
  const form = el(["form[data-enquiry], form[data-demo-form]"], "market-watch");
  fire("input", { target: form });
  fire("input", { target: form });
  fire("arithim:form-sent", { detail: { path: "energy", product: "market-watch" } });
  fire("arithim:form-sent", {});
  assert.deepEqual(sent.map((s) => [s.event, s.product]), [
    ["page_view", ""], ["sample_open", "portfolio-screen"], ["form_start", "market-watch"], ["form_sent", "market-watch"], ["form_sent", ""],
  ]);
  assert.equal(sent[0].url, "/api/signal");
  assert.equal(sent[0].page, "/contact");
});

test("the script sends the kind of referring site, never the address", () => {
  const group = (referrer) => browser({ referrer }).sent[0].referrer;
  assert.equal(group(""), "none");
  assert.equal(group("https://www.google.co.uk/"), "search");
  assert.equal(group("https://gemini.google.com/app"), "ai");
  assert.equal(group("https://chatgpt.com/c/abc"), "ai");
  assert.equal(group("https://www.linkedin.com/feed/"), "social");
  assert.equal(group("https://mail.google.com/"), "other");
  assert.equal(group("https://www.arithim.com/about"), "internal");
  assert.equal(group("not a url"), "none");
});

test("the script sends nothing under Global Privacy Control or Do Not Track", () => {
  assert.deepEqual(browser({ navigator: { globalPrivacyControl: true } }).sent, []);
  assert.deepEqual(browser({ navigator: { doNotTrack: "1" } }).sent, []);
});
