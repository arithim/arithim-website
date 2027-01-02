// node --test tools/contact/test/*.test.mjs
// The contact function with Turnstile's siteverify and Resend stubbed: nothing leaves the machine.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestPost, PRODUCTS, NO_PRICE, TOPICS, PATHS, THREE_SITES_LABEL } from "../../../functions/api/contact.js";

const ENV = { RESEND_API_KEY: "k", TO_EMAIL: "to@example.com", FROM_EMAIL: "from@example.com", TURNSTILE_SECRET: "s" };
const OK = { success: true, action: "contact-form", hostname: "arithim.com" };

async function post(fields, { verdict = OK, token = "t", json = true } = {}) {
  const sent = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("siteverify")) return new Response(JSON.stringify(verdict));
    assert.equal(String(url), "https://api.resend.com/emails");
    sent.push(JSON.parse(init.body));
    return new Response("{}");
  };
  const quiet = console.error;
  console.error = () => {};
  try {
    const all = token ? { ...fields, "cf-turnstile-response": token } : fields;
    const request = new Request("https://arithim.com/api/contact", json
      ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(all) }
      : { method: "POST", body: new URLSearchParams(all) });
    const res = await onRequestPost({ request, env: ENV });
    return { status: res.status, body: await res.json(), mail: sent[0], count: sent.length };
  } finally {
    globalThis.fetch = real;
    console.error = quiet;
  }
}

const who = { name: "TEST Person", email: "test@example.com", company: "TEST Co" };
const base = (path, extra) => ({ ...who, path, product: "", ...extra });

test("each path labels the subject and body", async () => {
  const cases = [
    [base("energy", { topic: "three-sites", message: "A, B, C" }), "[Energy] Check three energy sites, TEST Person, TEST Co", "Path:                Energy"],
    [base("chemicals", { product: "technical-sales-guide", country: "Ireland", role: "Director" }), "[Chemicals] Technical Sales Guide, TEST Person, TEST Co", "Country:             Ireland"],
    [base("advisory", { topic: "programme-review", message: "Continue or stop", by_when: "March" }), "[Advisory] Independent review of a technology or AI programme, TEST Person, TEST Co", "Decision to be made: Continue or stop"],
    [base("concept", { product: "front-desk", use: "Answering calls", price_view: "yes", question: "What would it do?" }), "[Not built yet] Front desk, TEST Person, TEST Co", "Price about right:   yes"],
    [base("general", { topic: "other", message: "Hello" }), "[General] Something else, TEST Person, TEST Co", "Message:             Hello"],
  ];
  for (const [fields, subject, line] of cases) {
    for (const json of [true, false]) {
      const r = await post(fields, { json });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.mail.subject, subject);
      assert.ok(r.mail.text.includes(line), r.mail.text);
      assert.equal(r.mail.reply_to, "test@example.com");
    }
  }
});

test("each product form asks for its own fields and labels the product", async () => {
  const forms = [
    ["landowner-check", { location: "SW1A 1AA", developer: "TEST Ltd" }, "[Energy] Landowner check,"],
    ["site-feasibility-report", { location: "Field", technology: "Solar", size_mw: "20" }, "[Energy] Site feasibility report,"],
    ["battery-siting-report", { location: "Field", size_mw: "50" }, "[Energy] Battery storage siting report,"],
    ["portfolio-screen", { want: "check", sites: "A\nB\nC" }, "[Energy] Portfolio screen: Check three sites free,"],
    ["portfolio-screen", { want: "full", number_of_sites: "40" }, "[Energy] Portfolio screen: Order a full screen,"],
    ["market-watch", { users: "3" }, "[Energy] Market Watch,"],
    ["data-api", { tools: "An assistant" }, "[Energy] Data API and MCP,"],
    ["site-finder", { order_item: "platform", seats: "5" }, "[Energy] Site Finder: Site Finder platform,"],
    ["site-finder", { order_item: "enterprise", enterprise: "Named support" }, "[Energy] Site Finder: Enterprise terms,"],
  ];
  for (const [product, extra, start] of forms) {
    const r = await post(base("energy", { product, ...extra }));
    assert.equal(r.status, 200, product + JSON.stringify(r.body));
    assert.ok(r.mail.subject.startsWith(start), r.mail.subject);
    assert.ok(r.mail.text.includes(`(${product})`));
    for (const key of Object.keys(extra)) {
      if (key === "want" || key === "order_item") continue;
      const missing = await post(base("energy", { product, ...extra, [key]: "  " }));
      assert.equal(missing.status, 400, `${product} without ${key}`);
      assert.equal(missing.count, 0);
    }
  }
});

test("the free check asks for the seller's claims in the same words on both pages and in the email", async () => {
  const read = (f) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
  assert.ok(read("product-portfolio-screen.html").includes(`>${THREE_SITES_LABEL}</label>`));
  assert.ok(read("contact.html").includes(`<option value="three-sites" data-path="energy" data-label="${THREE_SITES_LABEL}">`));
  assert.ok(read("index.html").includes(THREE_SITES_LABEL.replace("Three", "three")));
  const rows = "Site A, 40 MW, offer accepted\nSite B, 20 MW, consented\nSite C";
  for (const fields of [base("energy", { topic: "three-sites", message: rows }), base("energy", { product: "portfolio-screen", want: "check", sites: rows })]) {
    const r = await post(fields);
    assert.equal(r.status, 200);
    assert.ok(r.mail.text.includes(`${THREE_SITES_LABEL}:\n${rows}`), r.mail.text);
  }
});

test("missing name, email or company is refused", async () => {
  for (const key of ["name", "email", "company"]) {
    for (const path of ["energy", "chemicals", "advisory"]) {
      const r = await post(base(path, { topic: "other", message: "x", [key]: "" }));
      assert.equal(r.status, 400, `${path} without ${key}`);
      assert.equal(r.count, 0);
    }
  }
  assert.equal((await post(base("general", { topic: "saas", message: "x", company: "" }))).status, 200);
  assert.equal((await post(base("general", { topic: "saas", message: "x", email: "not-an-email" }))).status, 400);
});

test("paths, topics, products and choices outside the allowlists are refused", async () => {
  const good = { topic: "other", message: "x" };
  for (const bad of [
    base("sales", good), base("__proto__", good), base("general", { ...good, topic: "toString" }),
    base("general", { ...good, topic: "Made up" }), base("general", { ...good, product: "constructor" }),
    base("energy", { product: "nonsense", message: "x" }),
    base("energy", { product: "portfolio-screen", want: "constructor", sites: "a" }),
    base("energy", { product: "site-finder", order_item: "free" }),
  ]) {
    const r = await post(bad);
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.equal(r.count, 0);
  }
});

test("every product in content/products.json is on the allowlist", () => {
  const products = JSON.parse(readFileSync(new URL("../../../content/products.json", import.meta.url), "utf8"));
  for (const p of products) {
    if (p.slug !== "portfolio-screen-sample") assert.ok(PRODUCTS[p.slug], `add ${p.slug} to PRODUCTS`);
  }
});

test("only products without a published price may leave out the price answer", async () => {
  const products = JSON.parse(readFileSync(new URL("../../../content/products.json", import.meta.url), "utf8"));
  const without = products.filter((p) => p.status === "Not built yet" && !p.price).map((p) => p.slug).sort();
  assert.deepEqual([...NO_PRICE].sort(), without);
  const ask = (product) => post(base("concept", { product, use: "Checking suppliers", question: "Which?" }));
  assert.equal((await ask("uk-company-check")).status, 200);
  assert.equal((await ask("front-desk")).status, 400);
});

test("every topic and path on contact.html is one the function accepts", () => {
  const page = readFileSync(new URL("../../../contact.html", import.meta.url), "utf8");
  const options = [...page.matchAll(/<option value="([^"]+)" data-path="([^"]+)"[^>]*>([^<]+)<\/option>/g)];
  assert.equal(options.length, Object.keys(TOPICS).length);
  for (const [, key, path, label] of options) {
    assert.equal(TOPICS[key], label);
    assert.ok(PATHS[path]);
  }
});

test("line breaks and control characters cannot reach the subject, reply-to or single-line fields", async () => {
  const r = await post(base("energy", {
    name: "TEST\r\nBcc: x@evil.test", company: "Co\u0000\u2028Two", product: "landowner-check",
    location: "Here", developer: "Dev\nName: forged", deadline: "Soon\r\nSubject: no",
  }));
  assert.equal(r.status, 200);
  assert.doesNotMatch(r.mail.subject, /[\u0000-\u001f\u007f-\u009f\u2028]/);
  assert.match(r.mail.text, /^Developer:\s+Dev Name: forged$/m);
  assert.match(r.mail.text, /^Deadline:\s+Soon Subject: no$/m);
  const bad = await post(base("energy", { product: "landowner-check", location: "a", developer: "b", email: "a@b.co\r\nBcc:x@y.z" }));
  assert.equal(bad.status, 400);
});

test("HTML is escaped and long fields are refused", async () => {
  const r = await post(base("general", { topic: "other", message: "<script>alert(1)</script>", name: '"><img>' }));
  assert.doesNotMatch(r.mail.html, /<script>|<img>/);
  assert.equal((await post(base("general", { topic: "other", message: "x".repeat(5001) }))).status, 400);
  assert.equal((await post(base("general", { topic: "other", message: "x", name: "n".repeat(201) }))).status, 400);
});

test("nothing is sent without a passing Turnstile check, and the honeypot swallows bots", async () => {
  const fields = base("general", { topic: "other", message: "x" });
  for (const opts of [
    { token: "" }, { token: "x".repeat(2049) }, { verdict: { success: false } },
    { verdict: { ...OK, action: "other" } }, { verdict: { ...OK, hostname: "evil.test" } },
  ]) {
    const r = await post(fields, opts);
    assert.equal(r.status, 403);
    assert.equal(r.count, 0);
  }
  const bot = await post({ ...fields, website: "http://spam" });
  assert.equal(bot.status, 200);
  assert.equal(bot.count, 0);
});

test("payloads from pages cached before enquiry.js still arrive", async () => {
  const demo = await post({ type: "demo", ...who, country: "Ireland", role: "Director", note: "" });
  assert.equal(demo.status, 200);
  assert.equal(demo.mail.subject, "[Chemicals] Enquiry, TEST Person, TEST Co");
  assert.ok(demo.mail.text.startsWith("Demo request for the Technical Sales Guide"));
  const concept = await post({ product: "bid-desk", name: "TEST", email: "t@example.com", use: "Bids", price_view: "too high" });
  assert.equal(concept.mail.subject, "[Not built yet] Bid desk, TEST");
  const contact = await post({ name: "TEST", challenge: "Slow", topic: "Consulting or a build", timeline: "Exploring" });
  assert.equal(contact.status, 200);
  assert.equal(contact.mail.subject, "[General] Consulting or a build, TEST");
  assert.equal(contact.mail.reply_to, undefined);
  assert.equal((await post({ name: "TEST" })).status, 400);
});
