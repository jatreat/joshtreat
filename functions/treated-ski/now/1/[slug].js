// Treated Ski: what's open on a mountain right now.
// The app asks joshtreat.com/treated-ski/now/1/<mountain>.json. This looks the mountain up, reads its
// report from LiftRadar (liftradar.eu, CC BY 4.0) and hands back the few numbers the app shows.
// Each report is kept for an hour, so LiftRadar is asked at most once an hour per Cloudflare location
// however many phones ask. A mountain with no source answers 404 and the app shows nothing.
import MAP from "../liftradar.json";

const UA = "TreatedSki (+https://joshtreat.com/treated-ski; jatreat@me.com)";
const HOUR = 3600;

const reply = (body, status, age) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${age}`,
      "access-control-allow-origin": "*",
    },
  });

const stamp = (s) => {
  const x = Date.parse(s || "");
  return Number.isFinite(x) ? Math.round(x / 1000) : null;
};
const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const count = (c) => (c && num(c.open) !== null && num(c.total) !== null && c.total > 0 ? { open: c.open, total: c.total } : null);

// LiftRadar's report, cut down to what the app shows.
export function shape(d, id) {
  const out = { v: 1, status: d.status || null, at: stamp(d.lifts_updated_at) || stamp(d.fetched_at), checked: stamp(d.fetched_at) };
  const lifts = count(d.lifts);
  if (lifts) out.lifts = lifts;
  const runs = count(d.slopes);
  if (runs) {
    if (num(d.slopes.open_km) !== null && num(d.slopes.total_km) !== null && !d.slopes.open_km_estimated) {
      runs.km = d.slopes.open_km;
      runs.kmTotal = d.slopes.total_km;
    }
    out.runs = runs;
  }
  const s = d.snow || {};
  if (num(s.mountain_cm) !== null || num(s.valley_cm) !== null || num(s.fresh_cm) !== null) {
    out.snow = { top: num(s.mountain_cm), base: num(s.valley_cm), fresh: num(s.fresh_cm), last: s.last_snowfall || null };
  }
  const a = d.avalanche;
  if (a && num(a.danger_level) !== null) {
    out.avalanche = { level: a.danger_level, word: a.danger || null, region: a.region || null, until: stamp(a.valid_until) };
  }
  out.credit = { name: "LiftRadar", url: "https://liftradar.eu/", license: "CC BY 4.0" };
  // LiftRadar asks for a link to each source unless that source says none is needed.
  const src = ((d.source_details || {}).conditions || []).filter((x) => x && x.url && x.attribution_required !== false).map((x) => x.url);
  if (src.length) out.sources = src.slice(0, 6);
  return out;
}

// Each lift as [name, "open" or "closed"]. Anything that is not plainly open or closed is left out.
export function lifts(d) {
  const out = [];
  for (const l of (d && Array.isArray(d.lifts) ? d.lifts : [])) {
    if (!l || typeof l.name !== "string" || !l.name.trim()) continue;
    if (l.status === "open" || l.status === "closed") out.push([l.name.trim().slice(0, 80), l.status]);
    if (out.length >= 200) break;
  }
  return out;
}

export async function onRequestGet({ request, params, waitUntil }) {
  const slug = String(params.slug || "").replace(/\.json$/, "");
  const id = Object.prototype.hasOwnProperty.call(MAP, slug) ? MAP[slug] : null;
  if (!id) return reply({ v: 1, none: true }, 404, 6 * HOUR);

  const key = new Request(new URL(request.url).origin + "/treated-ski/now/1/" + slug + ".json");
  const hit = await caches.default.match(key);
  if (hit) return hit;

  let r;
  try {
    r = await fetch("https://liftradar.eu/json/" + id + ".json", { headers: { "user-agent": UA, accept: "application/json" } });
  } catch {
    return reply({ v: 1, error: "source" }, 502, 300);
  }
  if (!r.ok) return reply({ v: 1, error: "source " + r.status }, 502, 300);
  let d;
  try {
    d = await r.json();
  } catch {
    return reply({ v: 1, error: "source" }, 502, 300);
  }
  const body = shape(d, id);
  // Lift by lift, from LiftRadar's experimental details file. If it's missing or changes shape, the counts above still go out.
  try {
    const x = await fetch("https://liftradar.eu/json/" + id + ".details.json", { headers: { "user-agent": UA, accept: "application/json" } });
    if (x.ok) {
      const list = lifts(await x.json());
      if (list.length) body.list = list;
    }
  } catch {}
  const out = reply(body, 200, HOUR);
  waitUntil(caches.default.put(key, out.clone()));
  return out;
}
