// Cloudflare Pages Function: POST /api/contact
// Receives the contact form, verifies Turnstile, emails Arithim via Resend.
//
// Required env vars (set via `wrangler pages secret put` or Pages dashboard):
//   RESEND_API_KEY     - API key from resend.com
//   TO_EMAIL           - destination inbox, e.g. hello@arithim.com
//   FROM_EMAIL         - verified sender on arithim.com, e.g. enquiries@arithim.com
//   TURNSTILE_SECRET   - Cloudflare Turnstile widget secret key

const TURNSTILE_ACTION = "contact-form";
const TURNSTILE_HOSTNAMES = new Set([
  "arithim.com",
  "www.arithim.com",
]);

const PRICE_VIEWS = new Set(["yes", "too high", "would pay more"]);

export const PATHS = {
  energy: "Energy",
  chemicals: "Chemicals",
  advisory: "Advisory",
  concept: "Not built yet",
  general: "General",
};

// The keys contact.html?topic=<key> uses.
export const TOPICS = {
  "three-sites": "Check three energy sites",
  "portfolio-screen": "Portfolio screen",
  "site-report": "Site, land or grid report",
  "site-finder-demo": "Site Finder demo",
  "sales-guide-demo": "Technical Sales Guide demo",
  "programme-review": "Independent review of a technology or AI programme",
  "ai-governance": "AI governance",
  consulting: "Consulting or a build",
  saas: "Find Me A Job or Unrejectable",
  research: "Research collaboration",
  other: "Something else",
};
// The label of the free check's box on product-portfolio-screen.html and contact.html. A test compares all three.
export const THREE_SITES_LABEL = "Three sites, with what the seller says about grid and planning";

const ADVISORY_TOPICS = new Set(["programme-review", "ai-governance", "consulting"]);

// Shortcut: a copy of the names in content/products.json plus the products without an entry there, because the
// function does not read the site's content. tools/contact/test fails when a new product is missing from it.
// Worth generating this list if that test starts failing often.
export const PRODUCTS = {
  "agent-register": "Agent register",
  "ai-model-inventory": "AI model inventory",
  "ai-vendor-check": "AI vendor check",
  "approval-desk": "Approval desk",
  "battery-siting-report": "Battery storage siting report",
  "bid-desk": "Bid desk",
  "data-api": "Data API and MCP",
  "demand-connection-screen": "Demand connection screen",
  "developer-check": "Developer check",
  estate: "Arithim Estate",
  "find-me-a-job": "Find Me A Job",
  "find-me-a-tender": "Find me a tender",
  "front-desk": "Front desk",
  "grid-claim-check": "Grid claim check",
  "grid-pre-screen": "Grid pre-screen",
  "home-energy-check": "Home energy check",
  "landowner-check": "Landowner check",
  "market-watch": "Market Watch",
  "planning-risk-screen": "Planning risk screen",
  "portfolio-screen": "Portfolio screen",
  "portfolio-watch": "Portfolio watch",
  "project-office": "Project office",
  "restriction-exposure-check": "Restriction exposure check",
  "service-desk-review": "Service desk review",
  "site-feasibility-report": "Site feasibility report",
  "site-finder": "Site Finder",
  "solar-suitability-api": "Solar suitability check",
  "technical-sales-guide": "Technical Sales Guide",
  "uk-cbam-check": "UK CBAM check",
  "uk-company-check": "UK company check",
  "uk-reach-position-report": "UK REACH position report",
  unrejectable: "Unrejectable",
};

const WANTS = { check: "Check three sites free", full: "Order a full screen" };
const ORDER_ITEMS = { platform: "Site Finder platform", enterprise: "Enterprise terms" };

// [form field, label in the email, keeps line breaks, length limit]. The order is the order in the email.
const FIELDS = [
  ["sites", THREE_SITES_LABEL, true],
  ["number_of_sites", "Number of sites", false],
  ["location", "Location", true],
  ["developer", "Developer", false],
  ["technology", "Technology", false],
  ["size_mw", "Size in MW", false],
  ["users", "Number of users", false],
  ["tools", "Tools or assistants to connect", true],
  ["seats", "Number of seats", false],
  ["enterprise", "Seats, redistribution or support", true],
  ["start_date", "Preferred start date", false],
  ["demo_first", "Demo first", false],
  ["deadline", "Deadline", false],
  ["message", "Message", true, 5000],
  ["by_when", "By when", false],
  ["country", "Country", false],
  ["role", "Role", false],
  ["note", "Note", true, 5000],
  // from pages cached before /enquiry.js
  ["industry", "Industry", false],
  ["timeline", "Timeline", false],
  ["challenge", "Challenge", true, 5000],
  ["success", "Success looks like", true, 5000],
];

// Products not built yet that have no published price, so their form does not ask about one. A test compares this with content/products.json.
export const NO_PRICE = new Set(["ai-model-inventory", "solar-suitability-api", "uk-company-check"]);

// What each product's own form must have filled in, beyond name and email.
const PRODUCT_NEEDS = {
  "landowner-check": ["location", "developer"],
  "site-feasibility-report": ["location", "technology", "size_mw"],
  "battery-siting-report": ["location", "size_mw"],
  "market-watch": ["users"],
  "data-api": ["tools"],
  "technical-sales-guide": ["country", "role"],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const raw = (v) => (v || "").toString();
// Strip control characters (newlines, tabs and so on) from single-line fields.
const clean = (v) => raw(v).replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim();
// Multi-line fields keep tabs and newlines and nothing else from that range.
const lines = (v) => raw(v).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, " ").trim();
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function buildMessage(form) {
  const given = clean(form.path);
  const legacy = !given;
  const isDemo = raw(form.type) === "demo";
  const product = clean(form.product);
  const path = given || (isDemo ? "chemicals" : product ? "concept" : "general");
  if (!own(PATHS, path)) return { error: "unknown path" };
  if (product && !own(PRODUCTS, product) && !(legacy && /^[a-z0-9-]{1,60}$/.test(product))) return { error: "unknown product" };
  // Old contact pages send the topic's readable name as free text; new ones send a key.
  const topicKey = legacy ? "" : clean(form.topic);
  if (topicKey && !own(TOPICS, topicKey)) return { error: "unknown topic" };
  const topic = legacy ? clean(form.topic).slice(0, 100) : topicKey ? TOPICS[topicKey] : "";

  const name = clean(form.name);
  const company = clean(form.company).slice(0, 200);
  const email = raw(form.email).trim().slice(0, legacy ? 200 : 254);
  const emailOk = email.length <= 200 && !/[\u0000-\u001f\u007f-\u009f]/.test(email) && EMAIL_RE.test(email);
  if (name.length > 200) return { error: "field too long" };
  for (const [key, , multi, limit] of FIELDS) {
    if (raw(form[key]).trim().length > (limit || (multi ? 5000 : 300))) return { error: "field too long" };
  }
  if (raw(form.use).length > 5000) return { error: "field too long" };

  const values = {};
  for (const [key, , multi] of FIELDS) values[key] = multi ? lines(form[key]) : clean(form[key]);
  let want = "";
  const priceView = path === "concept" ? raw(form.price_view) : "";

  if (isDemo && legacy) {
    if (!name || !company || !values.country || !values.role || !emailOk) {
      return { error: "name, work email, company, country and role are required" };
    }
  } else if (path === "concept") {
    if (!product || !(PRICE_VIEWS.has(priceView) || (!priceView && NO_PRICE.has(product)))) return { error: "please answer the question about the price" };
    // Shortcut: the page's form also requires an organisation, except on household products, so it is not checked here.
    // Worth checking here, from a list of products and their fields, if enquiries start arriving without one.
    if (!name || !lines(form.use) || !emailOk) return { error: "name, email and your answer are required" };
  } else if (legacy) {
    if (!name || !values.challenge) return { error: "name and challenge are required" };
  } else {
    if (!name || !emailOk) return { error: "name and a work email are required" };
    const needsCompany = path !== "general";
    if (needsCompany && !company) return { error: "company is required" };
    let needs = ["message"];
    if (!topicKey && product === "portfolio-screen") {
      want = raw(form.want) || "check";
      if (!own(WANTS, want)) return { error: "unknown choice" };
      needs = want === "check" ? ["sites"] : ["number_of_sites"];
    } else if (!topicKey && product === "site-finder") {
      const item = raw(form.order_item);
      if (!own(ORDER_ITEMS, item)) return { error: "unknown choice" };
      want = item;
      needs = item === "platform" ? ["seats"] : ["enterprise"];
    } else if (!topicKey && own(PRODUCT_NEEDS, product)) {
      needs = PRODUCT_NEEDS[product];
    }
    if (needs.some((k) => !values[k])) return { error: "please fill in every field not marked optional" };
  }

  const isAdvisory = ADVISORY_TOPICS.has(topicKey);
  const wanted = product === "portfolio-screen" ? WANTS[want] : product === "site-finder" ? ORDER_ITEMS[want] : "";
  const rows = [
    ["Path", PATHS[path]],
    ["Topic", topic],
    ["Product", product ? `${own(PRODUCTS, product) ? PRODUCTS[product] : product} (${product})` : ""],
    ["Asked for", wanted || ""],
    ["Name", name],
    ["Email", email && clean(email)],
    ["Company", company],
    ["Price about right", priceView],
    ...FIELDS.map(([key, label]) => [key !== "message" ? label : isAdvisory ? "Decision to be made" : topicKey === "three-sites" ? THREE_SITES_LABEL : label, values[key]]),
    [clean(form.question).slice(0, 300) || "What they would use it for", path === "concept" ? lines(form.use) : ""],
  ].filter(([, v]) => v);

  const what = topic || (wanted ? `${PRODUCTS[product]}: ${wanted}` : "") ||
    (product ? (own(PRODUCTS, product) ? PRODUCTS[product] : product) : "") || "Enquiry";
  const heading = path === "chemicals" && (isDemo || product === "technical-sales-guide")
    ? "Demo request for the Technical Sales Guide" : "New enquiry from arithim.com";
  const subject = `[${PATHS[path]}] ${what}, ${name}${company ? ", " + company : ""}`;

  const pad = (k) => (k + ":").padEnd(20);
  const text = `${heading}\n\n` + rows.map(([k, v]) =>
    v.includes("\n") || k.length > 19 ? `\n${k}:\n${v}\n` : `${pad(k)} ${v}\n`).join("");

  const esc = (s) =>
    s.replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  const html =
    `<h2 style="font-family:system-ui,sans-serif;">${heading}</h2>` +
    `<table style="font-family:system-ui,sans-serif;font-size:14px;border-collapse:collapse;">` +
    rows.map(([k, v]) =>
      `<tr><td style="padding:4px 12px 4px 0;color:#555;vertical-align:top;">${esc(k)}</td><td style="white-space:pre-wrap;">${
        k === "Email" ? `<a href="mailto:${esc(v)}">${esc(v)}</a>` : esc(v)}</td></tr>`).join("") +
    `</table>`;

  return { subject, text, html, email: email && clean(email) };
}

export async function onRequestPost({ request, env }) {
  const json = (status, body) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });

  let form;
  const ct = request.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) {
      form = await request.json();
    } else {
      const fd = await request.formData();
      form = Object.fromEntries(fd.entries());
    }
  } catch {
    return json(400, { error: "invalid request body" });
  }

  // Honeypot: bots fill hidden fields; silently accept so they don't retry.
  if (form.website || form.company_url) return json(200, { ok: true });

  // Turnstile verification.
  const token = (form["cf-turnstile-response"] || "").toString();
  if (!token || token.length > 2048) {
    return json(403, { error: "please complete the challenge" });
  }
  const clientIp = request.headers.get("cf-connecting-ip") || "";
  let ts;
  try {
    const r = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET,
          response: token,
          remoteip: clientIp,
        }),
      }
    );
    if (!r.ok) throw new Error(`siteverify ${r.status}`);
    ts = await r.json();
  } catch (e) {
    console.error("turnstile siteverify failed", e);
    return json(403, { error: "challenge verification failed" });
  }
  if (
    !ts.success ||
    ts.action !== TURNSTILE_ACTION ||
    !TURNSTILE_HOSTNAMES.has(ts.hostname)
  ) {
    console.error("turnstile rejected", {
      success: ts.success,
      action: ts.action,
      hostname: ts.hostname,
      errors: ts["error-codes"],
    });
    return json(403, { error: "challenge verification failed" });
  }

  // Forms loaded by /enquiry.js send path, topic and product. Pages cached from before it, and other old
  // senders, do not: their rules are unchanged and their path is worked out here.
  const msg = buildMessage(form);
  if (msg.error) return json(400, { error: msg.error });
  const { subject, text, html, email } = msg;

  const body = {
    from: env.FROM_EMAIL,
    to: [env.TO_EMAIL],
    subject,
    text,
    html,
    ...(email ? { reply_to: email } : {}),
  };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("resend failed", res.status, detail);
    return json(502, { error: "We could not send your request just now. Please email hello@arithim.com." });
  }

  return json(200, { ok: true });
}

export function onRequest() {
  return new Response("method not allowed", {
    status: 405,
    headers: { allow: "POST" },
  });
}
