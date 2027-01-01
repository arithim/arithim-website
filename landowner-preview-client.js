// Free landowner check. No dependencies. Built by the Site Finder and copied unchanged into the website.
// getPreview(lat, lon, fetchJson) reads lc_manifest and at most one tile file.
const VERDICTS = ['fine', 'look', 'problem', null];
const UNITS = ['MW', 'MVA', null];
const BANDS = ['none_published', 'lt5', '5to20', '20to50', 'gt50'];
const RAD = Math.PI / 180;

function km(aLat, aLon, bLat, bLon) {
  const x = Math.sin((bLat - aLat) * RAD / 2) ** 2 + Math.cos(aLat * RAD) * Math.cos(bLat * RAD) * Math.sin((bLon - aLon) * RAD / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}

export async function getPreview(lat, lon, fetchJson) {
  // the same box the paid order accepts
  if (!(lat >= 49.8 && lat <= 60.95 && lon >= -8.7 && lon <= 1.85)) return { status: 'outside' };
  try {
    const m = await fetchJson('lc_manifest');
    const id = Math.floor((lat - m.origin[0]) / m.tile[0]) + '_' + Math.floor((lon - m.origin[1]) / m.tile[1]);
    if (!m.tiles.includes(id)) return { status: 'outside' };
    const t = await fetchJson('lc_t_' + m.ver + '_' + id);
    // 8 bytes a cell: latitude and longitude offsets in millionths of a degree (3 bytes each), then the record number (2)
    const b = atob(t.c);
    const u24 = (p) => (b.charCodeAt(p) << 16) | (b.charCodeAt(p + 1) << 8) | b.charCodeAt(p + 2);
    const k = Math.cos(lat * RAD);
    let best = Infinity, rec = -1;
    for (let p = 0; p < b.length; p += 8) {
      const dy = (t.o[0] + u24(p)) / 1e6 - lat, dx = ((t.o[1] + u24(p + 3)) / 1e6 - lon) * k;
      const d = dx * dx + dy * dy;
      if (d < best) { best = d; rec = (b.charCodeAt(p + 6) << 8) | b.charCodeAt(p + 7); }
    }
    // more than 2 km from the nearest land cell is sea, as in the paid check
    if (rec < 0 || Math.sqrt(best) * 111.2 > 2) return { status: 'outside' };
    let count = 0;
    const inside = (p, i) => km(lat, lon, p[i] / 1e6, p[i + 1] / 1e6) <= m.radiusKm;
    for (let i = 0; i < t.n.length; i += 2) if (inside(t.n, i)) count++;
    // a scheme with parts in several places is counted once, if any of them is within the radius
    for (const p of t.g ?? []) for (let i = 0; i < p.length; i += 2) if (inside(p, i)) { count++; break; }
    const r = t.r[rec];
    return {
      status: 'ok',
      asAt: m.asAt,
      // the distance is from the visitor's point; the unit is the operator's own, null where its file gives none (read it as MW)
      grid: r[0] === null ? null : { km: Math.round(km(lat, lon, r[0] / 1e6, r[1] / 1e6) * 10) / 10, kv: r[2], headroom: BANDS[r[3]], headroomDate: r[4], headroomUnit: r[3] === 0 ? null : UNITS[r[5]] },
      nearby: { count, radiusKm: m.radiusKm },
      land: { solar: VERDICTS[r[6]], bess: VERDICTS[r[7]], wind: VERDICTS[r[8]] },
      assumed: m.assumed,
      credits: m.credits,
    };
  } catch {
    return { status: 'unavailable' };
  }
}
