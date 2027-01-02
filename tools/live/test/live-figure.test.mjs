import test from "node:test";
import assert from "node:assert/strict";

import { FIGURES, figureSentence, readFigure, serveLiveFigure } from "../../../functions/_lib/live-figure.js";

// Enough of Cloudflare's HTMLRewriter for one [attribute="value"] selector and setInnerContent.
globalThis.HTMLRewriter = class {
  on(selector, handler) { this.selector = selector; this.handler = handler; return this; }
  transform(response) {
    const attr = this.selector.slice(1, -1);
    const handler = this.handler;
    const body = new ReadableStream({
      async start(controller) {
        const html = await response.text();
        const out = html.replace(new RegExp(`(<p[^>]*${attr}[^>]*>)[^<]*(</p>)`), (_, open, close) => {
          let text;
          handler.element({ setInnerContent: (t) => { text = t; } });
          return open + text + close;
        });
        controller.enqueue(new TextEncoder().encode(out));
        controller.close();
      },
    });
    return new Response(body, response);
  }
};

const NOW = Date.parse("2027-01-02T15:00:00Z");
const DATA = {
  "gb-batteries": [
    { time: "2027-01-02T14:00:00Z", discharge_mw: 5, charge_mw: -5 },
    { time: "2027-01-02T14:30:00Z", discharge_mw: 812.4, charge_mw: -1203 },
  ],
  "gb-solar": [{ time: "2027-01-02T14:30:00Z", mw: 2104.6 }],
  "gb-wind": [
    { time: "2027-01-02T14:30:00Z", fuel: "WIND", mw: 9054 },
    { time: "2027-01-02T14:30:00Z", fuel: "CCGT", mw: 2878 },
    { time: "2027-01-02T14:00:00Z", fuel: "WIND", mw: 1 },
  ],
};

test("fresh data: one dated sentence per figure, from the latest reading", () => {
  const say = (k) => figureSentence(k, readFigure(k, DATA[k]), NOW);
  assert.match(say("gb-batteries"), /^At 14:30 on 2 January 2027 \(UK time\).*discharge 812 MW and charge 1,203 MW/);
  assert.match(say("gb-solar"), /half hour to 14:30 on 2 January 2027.*2,105 MW/);
  assert.match(say("gb-wind"), /half hour from 14:30 on 2 January 2027.*9,054 MW/);
  for (const k of Object.keys(FIGURES)) assert.doesNotMatch(say(k), /No newer reading/);
});

test("British Summer Time is given as UK time", () => {
  const r = readFigure("gb-solar", [{ time: "2027-07-01T12:00:00Z", mw: 1 }]);
  assert.match(figureSentence("gb-solar", r, Date.parse("2027-07-01T13:00:00Z")), /13:00 on 1 July 2027/);
});

test("stale data keeps its date and says nothing newer has arrived", () => {
  const s = figureSentence("gb-solar", readFigure("gb-solar", DATA["gb-solar"]), NOW + 48 * 3600e3);
  assert.match(s, /14:30 on 2 January 2027/);
  assert.match(s, /No newer reading has arrived since\.$/);
});

test("missing or broken rows give no reading", () => {
  for (const key of Object.keys(FIGURES)) {
    for (const rows of [undefined, null, [], {}, [{}], [{ time: "soon", mw: 1, discharge_mw: 1, charge_mw: 1, fuel: "WIND" }], [{ time: "2027-01-02T14:30:00Z", fuel: "WIND", mw: "lots" }]]) {
      assert.equal(readFigure(key, rows), null, `${key} ${JSON.stringify(rows)}`);
    }
  }
});

const PAGE = '<html><p class="live-figure" data-live-figure="gb-solar">Built-in sentence.</p></html>';

function setup(get) {
  const asked = [];
  const env = {
    LIVE_DATA: { get },
    ASSETS: {
      async fetch(request) {
        asked.push(request);
        if (request.headers.get("if-none-match")) return new Response(null, { status: 304 });
        return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", etag: '"a"', "x-content-type-options": "nosniff", "cache-control": "public, max-age=0, must-revalidate" } });
      },
    },
  };
  return { env, asked };
}
const object = (rows) => async () => ({ json: async () => rows });
const call = (env, init) => serveLiveFigure({ request: new Request("https://arithim.com/live-solar-uk", init), env }, "gb-solar");

test("the page comes back with the sentence filled in and its other headers unchanged", async () => {
  let keys = [];
  const { env } = setup(async (key) => { keys.push(key); return { json: async () => DATA["gb-solar"] }; });
  const res = await call(env, { headers: { "if-none-match": '"a"' } });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /data-live-figure="gb-solar">In the half hour to 14:30/);
  assert.equal(res.headers.get("etag"), null);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("cache-control"), "public, max-age=0, must-revalidate");
  await (await call(env)).text();
  assert.deepEqual(keys, ["public/uk_national.json"], "the reading is cached for a few minutes");
});

test("missing, broken or failing data serves the page as built", async () => {
  const cases = {
    "no binding": undefined,
    "no file": async () => null,
    "empty file": object([]),
    "not JSON": async () => ({ json: async () => { throw new SyntaxError("bad"); } }),
    "R2 error": async () => { throw new Error("down"); },
  };
  for (const [name, get] of Object.entries(cases)) {
    const { env } = setup(get);
    if (!get) delete env.LIVE_DATA;
    const res = await call(env);
    assert.equal(res.status, 200, name);
    assert.equal(await res.text(), PAGE, name);
    assert.equal(res.headers.get("etag"), '"a"', name);
  }
});

test("other methods pass straight through", async () => {
  const { env } = setup(async () => assert.fail("no data read"));
  assert.equal(await (await call(env, { method: "HEAD" })).status, 200);
});
