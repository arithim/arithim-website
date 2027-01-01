// The free check on product-landowner-check.html. The markup comes from tools/build_product_pages.py.
// support.js re-renders the page with React after this module loads, so listeners sit on the document and
// elements are looked up when an event happens. No cookie, no storage, and the postcode stays in the page.
import { getPreview } from './landowner-preview-client.js';

const MAIL = 'hello@arithim.com';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GB = ['England', 'Scotland', 'Wales'];
// The paid report's labels (VERDICT_LABEL in the Site Finder's web/lib/journeys/types.ts), so the two agree.
const VERDICT = { fine: 'Likely fine', look: 'Needs a closer look', problem: 'Likely a problem' };
const HEADROOM = { lt5: 'less than 5', '5to20': '5 to 20', '20to50': '20 to 50', gt50: 'more than 50' };
// Said where the operator's file gives no unit, in the words the paid report uses.
export const NO_UNIT = 'The operator\'s file gives no unit and we read it as MW.';
// The preview files give one band, `none_published`, to three different cases, so the sentence names all three. Northern Powergrid's figure is published
// and withheld (HEADROOM_WITHHELD_NOTE in the Site Finder).
export const NO_FIGURE = 'We show no figure here. Either we could not match a published figure to this substation, or it is a Northern Powergrid figure, which we are not printing while we check it, or the published figure did not count for a project of the size we assumed. The full report says which.';
export const LEAVES_OUT = 'This check leaves out the search for the developer\'s name, the reasons behind each verdict, the consent route, the terms in your letter, published rents and the days we read each source.';
export const MESSAGES = {
  outside: 'We cover England, Scotland and Wales.',
  notfound: 'We could not find that postcode.',
  failed: 'The check did not work just now. Try again, or email us at',
};

export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso || '');
  if (!m || !MONTHS[m[2] - 1]) return '';
  return `${m[3] ? Number(m[3]) + ' ' : ''}${MONTHS[m[2] - 1]} ${m[1]}`;
}

/** Postcode to {lat, lon}. Returns {state: 'notfound' | 'outside'} or throws when the lookup itself fails. */
export async function lookupPostcode(postcode, fetchFn) {
  const code = String(postcode || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9]{5,7}$/.test(code)) return { state: 'notfound' };
  const res = await fetchFn(`https://api.postcodes.io/postcodes/${code}`, { signal: AbortSignal.timeout(10000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (res.status === 404) return { state: 'notfound' };
  if (!res.ok) throw new Error('postcode lookup ' + res.status);
  const { result } = await res.json();
  if (!GB.includes(result.country)) return { state: 'outside' };
  if (result.latitude == null || result.longitude == null) return { state: 'notfound' };
  return { lat: result.latitude, lon: result.longitude };
}

export function fetchJsonWith(fetchFn) {
  return async (name) => {
    const res = await fetchFn(`/live/data/${name}.json`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(name + ' ' + res.status);
    return res.json();
  };
}

/** The whole check: {state: 'result', preview} or {state: 'outside' | 'notfound' | 'failed'}. */
export async function runCheck(postcode, fetchFn, preview = getPreview) {
  try {
    const at = await lookupPostcode(postcode, fetchFn);
    if (at.state) return at;
    const p = await preview(at.lat, at.lon, fetchJsonWith(fetchFn));
    if (p.status === 'ok') return { state: 'result', preview: p };
    return { state: p.status === 'outside' ? 'outside' : 'failed' };
  } catch {
    return { state: 'failed' };
  }
}

/** The words of a result: [label, sentence] rows and the small print. */
export function describe(p) {
  const g = p.grid;
  let grid = 'We have no grid point to show for this place.';
  let headroom = 'Not assessed.';
  if (g) {
    const km = g.km < 0.1 ? 'Less than 0.1 km' : `About ${g.km} km`;
    grid = `${km} from your postcode, in a straight line, to ${g.kv ? `a ${g.kv} kV substation` : 'a grid point'}.`;
    headroom = HEADROOM[g.headroom]
      ? `The network operator publishes ${HEADROOM[g.headroom]} ${g.headroomUnit || 'MW'} of generation headroom there.${g.headroomUnit ? '' : ` ${NO_UNIT}`}`
      : NO_FIGURE;
  }
  const n = p.nearby;
  // The files count applications that are consented, applied for or being built, not operating ones (liveSchemes in the Site Finder).
  const others = !n ? 'Not assessed.'
    : n.count === 0 ? `The register shows no scheme within ${n.radiusKm} km that is applied for, consented or being built.`
    : `The register shows ${n.count} ${n.count === 1 ? 'scheme' : 'schemes'} within ${n.radiusKm} km ${n.count === 1 ? 'that is' : 'that are'} applied for, consented or being built.`;
  const a = p.assumed;
  return {
    rows: [
      ['Grid point checked', grid],
      ['Published headroom', headroom],
      ['Other schemes nearby', others],
      ['Land for solar', (VERDICT[p.land.solar] || 'Not assessed') + '.'],
      ['Land for battery storage', (VERDICT[p.land.bess] || 'Not assessed') + '.'],
      ['Land for wind', (VERDICT[p.land.wind] || 'Not assessed') + '.'],
    ],
    small: [
      'The land verdicts and the choice of grid point are for one map cell of about 0.7 square km at the centre of your postcode, not for your field. Distances are in a straight line from the centre of your postcode.',
      `The land verdicts assume ${a.solarMw} MW of solar, a ${a.bessMw} MW battery and ${a.windMw} MW of wind.`,
      `The grid point and headroom are those for a ${a.solarMw} MW solar farm. A battery or wind project may connect elsewhere. It is not a connection offer and need not be the nearest one.`,
      'Where the operator also gives a figure after contracted schemes, the band is for the lower one. A figure can be shared by several substations and may not allow for capacity already promised to other schemes.',
      'A battery needs spare capacity to draw power, which this check does not show.',
      'The scheme count is of solar and battery schemes, leaving out rooftop solar, and wind farms of 1 MW or more only once they are consented. A scheme is left out once all of it is operating. Wind applications and refusals near the site, and wind turbines under 1 MW, are not in it, so ask the council.',
      `The planning register behind the scheme count is dated ${formatDate(p.asAt)}.`,
    ],
    credits: p.credits,
  };
}

/** A short random reference so an order in Stripe can be told apart. It holds nothing about the visitor. */
export function newReference(cryptoObj = globalThis.crypto) {
  return 'lc-' + Array.from(cryptoObj.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The pay button's target. With no Stripe link set, the email order. */
export function payHref(link, mail, reference) {
  if (!link) return mail;
  const url = new URL(link);
  url.searchParams.set('client_reference_id', reference);
  return url.href;
}

export function render(box, outcome, config, doc) {
  const el = (tag, cls, text) => {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  if (outcome.state !== 'result') {
    const p = el('p', 'ah-lc-msg', outcome.state === 'checking' ? 'Checking.' : MESSAGES[outcome.state]);
    if (outcome.state === 'failed') {
      const a = el('a', 'tsg-link', MAIL);
      a.href = 'mailto:' + MAIL;
      p.append(' ', a, '.');
    }
    box.replaceChildren(p);
    return;
  }
  const { rows, small, credits } = describe(outcome.preview);
  const card = el('div', 'tsg-card ah-lc-card');
  const list = el('dl', 'ah-lc-rows');
  for (const [label, text] of rows) list.append(el('dt', '', label), el('dd', '', text));
  const pay = el('a', 'ah-btn-ring');
  pay.href = payHref(config.payLink, config.mail, newReference());
  pay.setAttribute('data-lc-pay', '');
  pay.append(el('span', 'ah-ring-spin'), el('span', 'ah-btn-face', 'Get the full report, £195'));
  card.append(el('h2', 'ah-lc-h', 'What does the free check say about this area?'), list,
    ...small.map((t) => el('p', 'ah-lc-small', t)), el('p', 'ah-lc-out', LEAVES_OUT), pay);
  const sources = el('details', 'ah-lc-credits');
  sources.append(el('summary', '', 'Data sources and licences'), ...credits.map((t) => el('p', 'ah-lc-small', t)));
  card.append(sources);
  box.replaceChildren(card);
}

/** Counting must never affect the visitor, so every failure is swallowed. */
export function count(event, nav = globalThis.navigator) {
  try {
    nav.sendBeacon('/api/count', JSON.stringify({ event }));
  } catch { /* not counted */ }
}

export function start(doc, fetchFn, nav) {
  let latest = 0;
  doc.addEventListener('submit', async (ev) => {
    const form = ev.target;
    if (!form.hasAttribute || !form.hasAttribute('data-lc-form')) return;
    ev.preventDefault();
    const box = doc.getElementById('lc-result');
    const config = { payLink: form.getAttribute('data-pay-link') || '', mail: form.getAttribute('data-mail') };
    const mine = ++latest;
    render(box, { state: 'checking' }, config, doc);
    const outcome = await runCheck(doc.getElementById('lc-postcode').value, fetchFn);
    if (mine !== latest) return; // a later check has started
    render(box, outcome, config, doc);
    if (outcome.state === 'result') count('check', nav);
  });
  const clicked = (ev) => {
    if (ev.button <= 1 && ev.target.closest && ev.target.closest('[data-lc-pay]')) count('pay_click', nav);
  };
  doc.addEventListener('click', clicked);
  doc.addEventListener('auxclick', clicked);
}

if (typeof document !== 'undefined') start(document, (...args) => fetch(...args), navigator);
