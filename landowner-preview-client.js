// STUB. The Site Finder build's landowner-preview-client.js replaces this file one for one.
// It has the same export and returns the Preview type in the shared contract, reading the small fixture in
// tools/landowner/fixtures. Against any other data (or none) it answers "unavailable", so shipping it by
// mistake shows the email address and never a made-up result.
export async function getPreview(lat, lon, fetchJson) {
  try {
    const manifest = await fetchJson('lc_manifest');
    if (!manifest || !manifest.stub) return { status: 'unavailable' };
    const near = manifest.places.find((p) => Math.abs(p.lat - lat) < 0.05 && Math.abs(p.lon - lon) < 0.05);
    return near ? near.preview : { status: 'outside' };
  } catch {
    return { status: 'unavailable' };
  }
}
