// Cloudflare Pages Function: POST /api/count {"event": "check" | "pay_click"}
// Daily totals for the landowner check test. Stores the day, the event name and a number. No IP address,
// cookie, postcode or anything else about the visitor. The binding COUNTS_DB has its own database (see
// tools/landowner/HANDOFF.md). Without it, or if anything fails, the answer is still 204.
const EVENTS = ["check", "pay_click"];
const SQL = "INSERT INTO counts (day, event, n) VALUES (?1, ?2, 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1";

export async function onRequestPost({ request, env }) {
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  try {
    // Shortcut: a same-origin check is the only guard, so a script could inflate the totals. Payments come from
    // Stripe and cannot be inflated. Add rate limiting if the counts ever look wrong.
    const origin = request.headers.get("origin");
    if (!env.COUNTS_DB || (origin && origin !== new URL(request.url).origin)) return done;
    const { event } = await request.json();
    if (EVENTS.includes(event)) await env.COUNTS_DB.prepare(SQL).bind(new Date().toISOString().slice(0, 10), event).run();
  } catch {
    // A failed count must never affect the visitor.
  }
  return done;
}
