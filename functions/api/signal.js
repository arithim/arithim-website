// Cloudflare Pages Function: POST /api/signal
// Adds one to a daily total in the SIGNALS_DB database (day, event, page, product, kind of referring site).
// Nothing about the visitor is stored or logged. The IP address is never read here, and the user agent is
// only tested for automated visitors. The reply is always an empty 204, so a missing binding (production
// has none until it is approved) or a database fault never reaches the page.
import { PAGES, PRODUCTS, PAGE_PRODUCTS } from "../_lib/signal-lists.generated.js";

const EVENTS = new Set(["page_view", "sample_open", "form_start", "form_sent"]);
const REFERRERS = new Set(["none", "search", "ai", "social", "other", "internal"]);
const KNOWN_PAGES = new Set(PAGES);
const KNOWN_PRODUCTS = new Set(PRODUCTS);
const PAGE_PATH = /^\/(?:[a-z0-9-]{1,100}(?:\.html)?)?$/;
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|httpclient|facebookexternalhit/i;
const MAX_BODY = 512;
export const KEEP_MONTHS = 25;

let purgedOn = "";

export function cutoffDay(day) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - KEEP_MONTHS, d)).toISOString().slice(0, 10);
}

export function pageKey(value) {
  if (typeof value !== "string") return null;
  const path = value.split(/[?#]/)[0];
  if (!PAGE_PATH.test(path)) return null;
  const key = path.replace(/\.html$/, "").replace(/^\/index$/, "/");
  return KNOWN_PAGES.has(key) ? key : null;
}

async function readSmall(request) {
  if (!request.body || Number(request.headers.get("content-length") || 0) > MAX_BODY) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Blob(chunks).text();
}

function wanted(request) {
  const h = request.headers;
  if (request.method !== "POST") return false;
  if (h.get("origin") !== new URL(request.url).origin) return false;
  if ((h.get("sec-fetch-site") || "same-origin") !== "same-origin") return false;
  if (h.get("sec-gpc") === "1" || h.get("dnt") === "1") return false;
  const agent = h.get("user-agent") || "";
  return agent !== "" && !BOTS.test(agent);
}

async function count(request, env) {
  const db = env && env.SIGNALS_DB;
  if (!db || !wanted(request)) return;
  const body = JSON.parse(await readSmall(request));
  const page = pageKey(body.page);
  const referrer = body.referrer || "none";
  if (!page || !EVENTS.has(body.event) || !REFERRERS.has(referrer)) return;
  // Only listed values are written, so the table cannot be filled with text a caller chose.
  const own = PAGE_PRODUCTS[page] || "";
  const product = body.event !== "page_view" && KNOWN_PRODUCTS.has(body.product) ? body.product : own;
  const day = new Date().toISOString().slice(0, 10);
  // Old rows go with the first count each worker instance handles in a day. No traffic means no deletion;
  // a scheduled job would be worth adding only if the site could go months without a visit.
  if (purgedOn !== day) {
    await db.prepare("DELETE FROM signals WHERE day < ?").bind(cutoffDay(day)).run();
    purgedOn = day;
  }
  await db
    .prepare("INSERT INTO signals (day, event, page, product, referrer_group, n) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (day, event, page, product, referrer_group) DO UPDATE SET n = n + 1")
    .bind(day, body.event, page, product, referrer)
    .run();
}

export async function onRequest({ request, env }) {
  try {
    await count(request, env);
  } catch {
    // Counting must never break a page, and the request is not logged.
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
