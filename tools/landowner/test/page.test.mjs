import test from 'node:test';
import { getPreview } from '../../../landowner-preview-client.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runCheck, render, describe, payHref, newReference, formatDate, start, lookupPostcode, LEAVES_OUT, MESSAGES, NO_FIGURE, NO_UNIT } from '../../../landowner-check.js';

const fixture = async (name) => JSON.parse(await readFile(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));
const assumed = { solarMw: 30, bessMw: 50, windMw: 20 };
const OK = { status: 'ok', asAt: '2026-12-20', grid: { km: 3.2, kv: 33, headroom: '5to20', headroomDate: '2026-10', headroomUnit: 'MW' },
  nearby: { count: 6, radiusKm: 5 }, land: { solar: 'fine', bess: 'look', wind: 'problem' }, assumed, credits: ['Test fixture. Not real data.'] };
const THIN = { ...OK, grid: null, nearby: null, land: { solar: null, bess: null, wind: null } };

// A fetch that answers postcodes.io and /live/data from the fixtures, and records every address asked for.
function fakeFetch({ lat = 53.962, lon = -1.082, country = 'England', status = 200, noData = false, calls = [] } = {}) {
  return async (url) => {
    calls.push(url);
    if (url.startsWith('https://api.postcodes.io/')) {
      return { ok: status === 200, status, json: async () => ({ result: { latitude: lat, longitude: lon, country } }) };
    }
    const body = noData ? null : await fixture(url.replace(/^\/live\/data\/|\.json$/g, '')).catch(() => null);
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404 };
  };
}

// Just enough DOM for render() and start().
class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.text = ''; }
  set textContent(t) { this.text = t; this.children = []; }
  get textContent() { return this.text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  setAttribute(k, v) { this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  hasAttribute(k) { return k in this.attrs; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.text = ''; this.children = c; }
  find(fn) { if (fn(this)) return this; for (const c of this.children) { const f = c.find?.(fn); if (f) return f; } return null; }
}
const doc = () => ({ createElement: (t) => new Node(t) });
const config = { payLink: '', mail: 'mailto:hello@arithim.com?subject=x' };
const show = (outcome, cfg = config) => { const box = new Node('div'); render(box, outcome, cfg, doc()); return box; };
const payLink = (box) => box.find((n) => n.attrs && 'data-lc-pay' in n.attrs);

test('result: every line, the omissions, sizes, date, credits and one button', async () => {
  const outcome = await runCheck('yo1 7hh', fakeFetch());
  assert.equal(outcome.state, 'result');
  const box = show(outcome);
  const text = box.textContent;
  for (const part of ['About 3.2 km from your postcode, in a straight line, to a 33 kV substation.', '5 to 20 MW of generation headroom there.',
    'The register shows 6 schemes within 5 km that are applied for, consented or being built.', 'Likely fine.', 'Needs a closer look.', 'Likely a problem.', LEAVES_OUT, '30 MW of solar, a 50 MW battery and 20 MW of wind',
    'The grid point and headroom are those for a 30 MW solar farm. A battery or wind project may connect elsewhere.',
    'not for your field.', 'spare capacity to draw power', 'are not in it, so ask the council.',
    'is dated 20 December 2026.', 'Test fixture. Not real data.', 'Get the full report, £195']) assert.ok(text.includes(part), part);
  assert.equal(payLink(box).href, config.mail);
  // The result ends at the pay button, then a closed disclosure holding the credits.
  const [last, sources] = box.children[0].children.slice(-2);
  assert.ok('data-lc-pay' in last.attrs);
  assert.equal(sources.tag, 'details');
  assert.ok(!sources.open && !('open' in sources.attrs));
  assert.equal(sources.children[0].tag, 'summary');
  assert.equal(sources.children[0].textContent, 'Data sources and licences');
  assert.deepEqual(sources.children.slice(1).map((c) => c.textContent), OK.credits);
});

test('result: parts the data does not have say so', () => {
  const { rows } = describe(THIN);
  assert.deepEqual(rows.map((r) => r[1]), ['We have no grid point to show for this place.', 'Not assessed.', 'Not assessed.', 'Not assessed.', 'Not assessed.', 'Not assessed.']);
  const none = describe({ ...OK, grid: { km: 0, kv: null, headroom: 'none_published', headroomDate: null }, nearby: { count: 1, radiusKm: 5 } });
  assert.equal(none.rows[0][1], 'Less than 0.1 km from your postcode, in a straight line, to a grid point.');
  assert.equal(none.rows[1][1], NO_FIGURE);
  assert.equal(none.rows[2][1], 'The register shows 1 scheme within 5 km that is applied for, consented or being built.');
  assert.equal(describe({ ...OK, nearby: { count: 0, radiusKm: 5 } }).rows[2][1], 'The register shows no scheme within 5 km that is applied for, consented or being built.');
});

test('the headroom line prints the operator\'s unit, and says so where the file gives none', () => {
  const line = (headroomUnit) => describe({ ...OK, grid: { ...OK.grid, headroomUnit } }).rows[1][1];
  assert.equal(line('MVA'), 'The network operator publishes 5 to 20 MVA of generation headroom there.');
  assert.equal(line(null), `The network operator publishes 5 to 20 MW of generation headroom there. ${NO_UNIT}`);
});

test('a scheme with parts in several places is counted once if any part is within the radius', async () => {
  const tile = await fixture('lc_t_fixture_9_7');
  const near = [53962000, -1082000], far = [54500000, -1082000];
  const files = { lc_manifest: await fixture('lc_manifest'), lc_t_fixture_9_7: { ...tile, n: [], g: [[...far, ...near], [...near, ...near], [...far, ...far]] } };
  const p = await getPreview(53.962, -1.082, async (name) => files[name]);
  assert.equal(p.nearby.count, 2);
});

test('the grid sentence takes its size from the data', () => {
  assert.ok(describe({ ...OK, assumed: { ...assumed, solarMw: 12 } }).small.some((s) => s.includes('those for a 12 MW solar farm.')));
});

test('pay link carries a short random reference and never the postcode', () => {
  const href = payHref('https://buy.stripe.com/test_abc', 'mailto:x', newReference());
  assert.match(href, /^https:\/\/buy\.stripe\.com\/test_abc\?client_reference_id=lc-[0-9a-f]{8}$/);
  const box = show({ state: 'result', preview: OK }, { ...config, payLink: 'https://buy.stripe.com/test_abc' });
  assert.match(payLink(box).href, /client_reference_id=lc-/);
  assert.notEqual(newReference(), newReference());
});

test('outside Great Britain: by country, and by no data for the place', async () => {
  const calls = [];
  assert.deepEqual(await runCheck('BT1 5GS', fakeFetch({ country: 'Northern Ireland', calls })), { state: 'outside' });
  assert.equal(calls.length, 1, 'no preview file is asked for');
  assert.deepEqual(await runCheck('PL1 2AA', fakeFetch({ lat: 50.37, lon: -4.14 })), { state: 'outside' });
  const box = show({ state: 'outside' });
  assert.equal(box.textContent, 'We cover England, Scotland and Wales.');
  assert.equal(payLink(box), null);
});

test('postcode not found: a 404, and text that cannot be a postcode is not sent', async () => {
  assert.deepEqual(await runCheck('ZZ99 9ZZ', fakeFetch({ status: 404 })), { state: 'notfound' });
  const calls = [];
  for (const bad of ['', 'x', '../../etc', 'SW1A 1AA extra']) assert.deepEqual(await lookupPostcode(bad, fakeFetch({ calls })), { state: 'notfound' });
  assert.equal(calls.length, 0);
  assert.equal(show({ state: 'notfound' }).textContent, 'We could not find that postcode.');
});

test('lookup failed: server error, network error, missing file and unavailable data all offer the email', async () => {
  const failed = [
    fakeFetch({ status: 500 }),
    async () => { throw new TypeError('offline'); },
    fakeFetch({ noData: true }),
    fakeFetch({ lat: 51.482, lon: -3.179 }),
  ];
  for (const f of failed) assert.deepEqual(await runCheck('CF10 3NQ', f), { state: 'failed' });
  const box = show({ state: 'failed' });
  assert.equal(box.textContent, `${MESSAGES.failed} hello@arithim.com.`);
  assert.equal(box.find((n) => n.tag === 'a').href, 'mailto:hello@arithim.com');
});

test('the page counts a shown result and a pay click, and nothing else', async () => {
  const listeners = {};
  const box = new Node('div');
  const input = { value: 'YO1 7HH' };
  const page = { ...doc(), getElementById: (id) => (id === 'lc-result' ? box : input), addEventListener: (type, fn) => { listeners[type] = fn; } };
  const sent = [];
  const nav = { sendBeacon: (url, body) => sent.push([url, body]) };
  const form = new Node('form');
  form.setAttribute('data-lc-form', '');
  form.setAttribute('data-mail', config.mail);
  const submit = () => listeners.submit({ target: form, preventDefault() {} });

  start(page, fakeFetch({ status: 404 }), nav);
  await submit();
  assert.equal(sent.length, 0);

  start(page, fakeFetch(), nav);
  await submit();
  assert.deepEqual(sent, [['/api/count', '{"event":"check"}']]);
  listeners.click({ button: 0, target: { closest: () => true } });
  listeners.click({ button: 0, target: { closest: () => null } });
  listeners.auxclick({ button: 2, target: { closest: () => true } });
  assert.deepEqual(sent.map((s) => s[1]), ['{"event":"check"}', '{"event":"pay_click"}']);
});

test('a browser without sendBeacon still shows the result', async () => {
  const listeners = {};
  const box = new Node('div');
  const page = { ...doc(), getElementById: (id) => (id === 'lc-result' ? box : { value: 'YO1 7HH' }), addEventListener: (t, fn) => { listeners[t] = fn; } };
  const form = new Node('form');
  form.setAttribute('data-lc-form', '');
  start(page, fakeFetch(), {});
  await listeners.submit({ target: form, preventDefault() {} });
  assert.ok(box.textContent.includes('Grid point checked'));
});

test('dates', () => {
  assert.equal(formatDate('2026-10'), 'October 2026');
  assert.equal(formatDate('2026-01-05'), '5 January 2026');
  assert.equal(formatDate(null), '');
});

test('nothing is stored in the browser and no cookie is set', async () => {
  const src = await readFile(new URL('../../../landowner-check.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /localStorage|sessionStorage|document\.cookie|indexedDB/);
});
