// The human check in assets/callus.js: what the visitor is told, and that a tick box is never reset while they are looking at it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../../assets/callus.js", import.meta.url), "utf8");
const part = src.match(/\/\* human-check:start \*\/([\s\S]*?)\/\* human-check:end \*\//)[1];

function setup() {
  const S = { open: true, view: "connecting", token: "", tsReady: false, tsFailed: false, tsId: null, tsPending: false, tsAsk: false };
  const ctl = { resets: 0, opts: null, nodes: [], timers: [] };
  const window = { turnstile: { render: (el, o) => { ctl.opts = o; return "w1"; }, reset: () => { ctl.resets++; } } };
  const document = { documentElement: { getAttribute: () => "light" } };
  const h = (tag, attrs) => ({ tag, textContent: attrs.text });
  const bodyEl = { appendChild: (n) => ctl.nodes.push(n) };
  const api = new Function("S", "window", "document", "h", "bodyEl", "tsEl", "loadTurnstile", "updateStart", "tr", "isLocal", "TURNSTILE_SITEKEY", "setTimeout",
    part + "\nreturn { renderTurnstile, obtainToken };")(S, window, document, h, bodyEl, { ts: true }, () => Promise.resolve(), () => {}, () => {}, false, "key", (fn) => ctl.timers.push(fn));
  // Runs the 200 ms polling loop by hand.
  const tick = (n) => { for (let i = 0; i < n && ctl.timers.length; i++) ctl.timers.shift()(); };
  return { S, ctl, api, tick, note: () => ctl.nodes.find((n) => n.tag === "p") };
}
const settle = () => new Promise((r) => setImmediate(r));

test("a tick box is explained, is not reset, and leaves time to tick it", async () => {
  const { ctl, api, tick, note } = setup();
  const got = api.obtainToken();
  await settle();
  assert.equal(note().textContent, "Checking you are human…");
  ctl.opts["before-interactive-callback"]();
  tick(150); // 30 s, past the 8 s reset and the ordinary 20 s limit
  assert.equal(note().textContent, "Please tick the box above to continue.");
  assert.equal(ctl.resets, 0);
  ctl.opts.callback("tok");
  tick(1);
  assert.equal(await got, "tok");
});

test("with no tick box it still resets once at 8 s and gives up at 20 s", async () => {
  const { ctl, api, tick } = setup();
  const got = api.obtainToken();
  got.catch(() => {});
  await settle();
  tick(60);
  assert.equal(ctl.resets, 1);
  tick(60);
  await assert.rejects(got, (e) => e.kind === "tscheck");
});

test("a used token is never handed out twice", async () => {
  const { S, api } = setup();
  S.token = "one"; S.tsReady = true;
  assert.equal(await api.obtainToken(), "one");
  assert.equal(S.token, "");
  assert.equal(S.tsReady, false);
});
