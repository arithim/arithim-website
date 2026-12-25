// assets/callus.js: the end-of-call summary poll, and the name shown after a transfer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../../assets/callus.js", import.meta.url), "utf8");
const block = (name) => src.match(new RegExp(`/\\* ${name}:start \\*/([\\s\\S]*?)/\\* ${name}:end \\*/`))[1];

function poll(answers) {
  let calls = 0;
  const fetch = async () => { const a = answers[Math.min(calls++, answers.length - 1)]; return { status: a[0], ok: a[0] >= 200 && a[0] < 300, json: async () => a[1] }; };
  const fetchSummary = new Function("S", "fetch", "MOCK_SUMMARY", "SUMMARY_POLL_MS", "SUMMARY_POLL_MAX", block("summary-poll") + "\nreturn fetchSummary;")({ mock: false }, fetch, "", 0, 24);
  return { run: () => fetchSummary("a".repeat(32)), calls: () => calls };
}

test("summary: pending answers first, then the text (what every normal call gets)", async () => {
  const p = poll([[202, { pending: true }], [202, { pending: true }], [200, { summary: "You called about invoices." }]]);
  assert.equal(await p.run(), "You called about invoices.");
  assert.equal(p.calls(), 3);
});
test("summary: ready at once", async () => assert.equal(await poll([[200, { summary: "Done." }]]).run(), "Done."));
test("summary: a server error is reported, and pending does not go on for ever", async () => {
  await assert.rejects(poll([[202, {}], [502, { error: "unavailable" }]]).run());
  const p = poll([[202, { pending: true }]]);
  await assert.rejects(p.run());
  assert.equal(p.calls(), 25);
});

function panel() {
  const S = { mode: "voice", agentName: "Hannah", roster: { a: "Hannah", b: "Oliver", c: "Charlotte", d: "Daniel" }, lastAgentLine: "", leftAgent: "" };
  const lines = [];
  const api = new Function("S", "T", "addLine", "setStatus", "setWho", block("who") + "\nreturn { onSdkMessage, onToolResponse };")(S, { agentMsgs: 0 }, (role, text) => lines.push([S.agentName, text]), () => {}, (n) => { S.agentName = n; });
  return { S, lines, agent: (t) => api.onSdkMessage({ role: "agent", message: t }), transfer: () => api.onToolResponse({ tool_name: "transfer_to_agent", is_error: false }) };
}
test("transfer: the name comes from the handover line", () => {
  const p = panel();
  p.agent("Oh dear. Let me bring in Daniel, he's the one for this.");
  p.transfer();
  assert.equal(p.S.agentName, "Daniel");
  p.agent("Hi Mark, Daniel here, Hannah says you're locked out.");
  assert.deepEqual(p.lines.at(-1)[0], "Daniel");
});
test("transfer: otherwise from the newcomer's greeting, never the agent who left", () => {
  const p = panel();
  p.agent("Let me find the right person.");
  p.transfer();
  assert.equal(p.S.agentName, "Colleague");
  p.agent("Hi Raj, Hannah says you'd like a look. Charlotte here.");
  assert.equal(p.S.agentName, "Charlotte");
});
