// One complete, dated sentence about Great Britain's batteries, solar or wind, written into
// <p data-live-figure="gb-batteries|gb-solar|gb-wind"> on the server, so that a crawler or a reader without
// JavaScript sees a figure with its date. The data is the same R2 file the dashboard reads, and each reading
// is defined as the dashboard defines it (assets/live/battery.js, solar.js, wind.js).
// tools/build_live.py bakes the same sentence into the page at build time, which is what shows if anything here fails.
const PREFIX = "public/";
const CACHE_MS = 5 * 60 * 1000;
const STALE_MS = 24 * 60 * 60 * 1000;

const latest = (rows) => rows.reduce((a, b) => (Date.parse(b.time) > Date.parse(a.time) ? b : a));
const number = (v) => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("not a number");
  return v;
};
const mw = (v) => `${Math.round(v).toLocaleString("en-GB")} MW`;

export const FIGURES = {
  // gb_bat_summary: the latest half hour of the estimate built from physical notifications.
  "gb-batteries": {
    dataset: "gb_battery",
    read(rows) {
      const r = latest(rows);
      return { time: r.time, discharge: number(r.discharge_mw), charge: Math.abs(number(r.charge_mw)) };
    },
    write: (r, at) => `At ${at} (UK time), grid batteries in Great Britain's Balancing Mechanism planned to discharge ${mw(r.discharge)} and charge ${mw(r.charge)}, going by the plans they filed with the system operator (Elexon data).`,
  },
  // uk_summary: the latest PV_Live half hour. PV_Live stamps a half hour with its end.
  "gb-solar": {
    dataset: "uk_national",
    read(rows) {
      const r = latest(rows);
      return { time: r.time, output: number(r.mw) };
    },
    write: (r, at) => `In the half hour to ${at} (UK time), solar panels across Great Britain generated an estimated ${mw(r.output)} on average (Sheffield Solar PV_Live).`,
  },
  // gb_wind_summary: the latest half hour of transmission-metered wind. Elexon stamps a half hour with its start.
  "gb-wind": {
    dataset: "gb_mix",
    read(rows) {
      const r = latest(rows.filter((d) => d.fuel === "WIND"));
      return { time: r.time, output: number(r.mw) };
    },
    write: (r, at) => `In the half hour from ${at} (UK time), wind farms metered on Great Britain's transmission network generated an average of ${mw(r.output)} (Elexon data).`,
  },
};

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" });

// The reading in a dataset's rows, or null when the file does not hold one.
export function readFigure(key, rows) {
  try {
    const r = FIGURES[key].read(rows);
    return Number.isFinite(Date.parse(r.time)) ? r : null;
  } catch {
    return null;
  }
}

export function figureSentence(key, reading, now = Date.now()) {
  const t = new Date(reading.time);
  const text = FIGURES[key].write(reading, `${clock.format(t)} on ${day.format(t)}`);
  return now - t.getTime() > STALE_MS ? `${text} No newer reading has arrived since.` : text;
}

const caches_ = new WeakMap(); // bucket -> Map(key -> {at, reading}); lives as long as the Worker isolate

async function currentReading(env, key) {
  const bucket = env.LIVE_DATA;
  let cache = caches_.get(bucket);
  if (!cache) caches_.set(bucket, (cache = new Map()));
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.reading;
  const obj = await bucket.get(`${PREFIX}${FIGURES[key].dataset}.json`);
  const reading = obj ? readFigure(key, await obj.json()) : null;
  if (reading) cache.set(key, { at: Date.now(), reading });
  return reading;
}

// Serves the static page with the sentence filled in. Any failure serves the page as it was built.
export async function serveLiveFigure({ request, env }, key) {
  const plain = () => env.ASSETS.fetch(request);
  if (request.method !== "GET") return plain();
  try {
    const reading = await currentReading(env, key);
    if (!reading) return plain();
    // A 304 would leave the reader's older sentence on screen, so ask for the whole page.
    const headers = new Headers(request.headers);
    for (const h of ["if-none-match", "if-modified-since", "range"]) headers.delete(h);
    const page = await env.ASSETS.fetch(new Request(request, { headers }));
    if (page.status !== 200 || !(page.headers.get("content-type") || "").includes("text/html")) return page;
    const text = figureSentence(key, reading);
    const filled = new HTMLRewriter().on(`[data-live-figure="${key}"]`, { element(el) { el.setInnerContent(text); } }).transform(page);
    const out = new Response(filled.body, filled);
    // These describe the file on disk, not the page with today's figure in it.
    for (const h of ["etag", "last-modified", "content-length"]) out.headers.delete(h);
    return out;
  } catch {
    return plain();
  }
}
