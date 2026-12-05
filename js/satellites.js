// Sichtbare Überflüge von ISS, Tiangong und Hubble sowie frisch gestarteten Starlink-Zügen.
// Bahndaten von CelesTrak im OMM-Format (CSV), Bahnberechnung mit satellite.js (SGP4).
// Das alte TLE-Format geht nicht mehr: Seit Juli 2026 sind die 5-stelligen Katalognummern aufgebraucht,
// neue Objekte (z. B. frische Starlink-Züge) gibt es dort nicht.
import { sunEquatorial, sunPosition, azimuthName } from './astro.js';
import { store } from './tools.js';
import { json2satrec, propagate, gstime, eciToEcf, ecfToLookAngles } from '../vendor/satellite/satellite.es.js';

const RAD = Math.PI / 180;
const RE = 6371; // Erdradius km
const CACHE_H = 12; // CelesTrak aktualisiert alle 2 h; für Sichtungen reichen 12 h völlig
const PAUSE_MIN = 15; // CelesTrak: nach Fehlern mindestens 15 min keine Anfragen

const GP = 'https://celestrak.org/NORAD/elements/gp.php';
const TARGETS = [
  { url: `${GP}?CATNR=25544&FORMAT=csv`, name: 'ISS', std: -1.8 },
  { url: `${GP}?CATNR=48274&FORMAT=csv`, name: 'Tiangong', std: -0.6 },
  { url: `${GP}?CATNR=20580&FORMAT=csv`, name: 'Hubble', std: 1.5 },
];
const RECENT = `${GP}?GROUP=last-30-days&FORMAT=csv`;

/** Einfacher CSV-Leser (Felder dürfen in Anführungszeichen stehen). Erste Zeile = Spaltennamen. */
export function parseCSV(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const out = [];
    let cur = '', quoted = false;
    for (let k = 0; k < line.length; k++) {
      const c = line[k];
      if (quoted) {
        if (c === '"' && line[k + 1] === '"') { cur += '"'; k++; } else if (c === '"') quoted = false; else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    rows.push(out);
  }
  const [head, ...data] = rows;
  return head ? data.map((r) => Object.fromEntries(head.map((h, k) => [h.trim(), r[k]]))) : [];
}

async function fetchGP(url) {
  const key = 'gp:' + url;
  const cached = store.get(key, null);
  if (cached && Date.now() - cached.t < CACHE_H * 3600000) return cached.d;
  if (Date.now() < store.get('gp:pauseUntil', 0)) {
    if (cached) return cached.d;
    throw new Error('CelesTrak pausiert nach einem Fehler kurz');
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) {
      store.set('gp:pauseUntil', Date.now() + PAUSE_MIN * 60000);
      throw new Error(`HTTP ${r.status}`);
    }
    const d = parseCSV(await r.text()).filter((x) => x.OBJECT_NAME && x.MEAN_MOTION);
    if (!d.length) throw new Error('keine Bahndaten');
    store.set(key, { t: Date.now(), d });
    return d;
  } catch (e) {
    // veraltete Daten sind besser als keine (Bahndaten bleiben einige Tage brauchbar)
    if (cached) return cached.d;
    throw e;
  } finally { clearTimeout(timer); }
}

function sunUnit(ms) {
  const s = sunEquatorial(ms);
  return [Math.cos(s.dec) * Math.cos(s.ra), Math.cos(s.dec) * Math.sin(s.ra), Math.sin(s.dec)];
}

function inShadow(pos, ms) {
  // zylindrischer Erdschatten
  const s = sunUnit(ms);
  const dot = pos.x * s[0] + pos.y * s[1] + pos.z * s[2];
  if (dot > 0) return false;
  const px = pos.x - dot * s[0], py = pos.y - dot * s[1], pz = pos.z - dot * s[2];
  return Math.hypot(px, py, pz) < RE;
}

/** Berechnet sichtbare Überflüge in [t0, t1]. */
function passes(sat, satrec, t0, t1, lat, lng, minEl = 10) {
  const obs = { latitude: lat * RAD, longitude: lng * RAD, height: 0.1 };
  const out = [];
  let cur = null;
  const step = 20000;
  for (let t = t0; t <= t1; t += step) {
    const d = new Date(t);
    const pv = propagate(satrec, d);
    if (!pv || !pv.position) { if (cur) { out.push(cur); cur = null; } continue; }
    const look = ecfToLookAngles(obs, eciToEcf(pv.position, gstime(d)));
    const el = look.elevation / RAD;
    const visible = el > minEl && sunPosition(t, lat, lng).alt < -6 && !inShadow(pv.position, t);
    if (visible) {
      const az = look.azimuth / RAD;
      if (!cur) cur = { name: sat.label, start: t, startAz: az, maxEl: el, maxT: t, maxAz: az, range: look.rangeSat };
      if (el > cur.maxEl) { cur.maxEl = el; cur.maxT = t; cur.maxAz = az; cur.range = look.rangeSat; }
      cur.end = t; cur.endAz = az;
    } else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter((p) => p.end - p.start >= 40000).map((p) => ({
    ...p,
    startDir: azimuthName(p.startAz), endDir: azimuthName(p.endAz), maxDir: azimuthName(p.maxAz),
    duration: Math.round((p.end - p.start) / 1000),
    mag: sat.std != null ? Math.round((sat.std + 5 * Math.log10(p.range / 1000)) * 10) / 10 : null,
  }));
}

/**
 * Sichtbare Überflüge in einem Zeitfenster.
 * Ergebnis: { passes: [...], starlink: [...], errors: [...] }
 */
export async function satellitePasses(t0, t1, lat, lng) {
  const res = { passes: [], starlink: [], errors: [] };
  await Promise.all(TARGETS.map(async (tg) => {
    try {
      const [sat] = await fetchGP(tg.url);
      res.passes.push(...passes({ label: tg.name, std: tg.std }, json2satrec(sat), t0, t1, lat, lng));
    } catch (e) { res.errors.push(`${tg.name}: ${e.message}`); }
  }));
  // Starlink: frisch gestartete Satelliten fliegen als helle "Perlenkette" – je Start ein Vertreter
  try {
    const recent = (await fetchGP(RECENT)).filter((s) => /STARLINK/i.test(s.OBJECT_NAME));
    const byLaunch = new Map();
    for (const s of recent) {
      const launch = String(s.OBJECT_ID || '').slice(0, 8); // internationale Kennung JJJJ-NNN
      if (launch && !byLaunch.has(launch)) byLaunch.set(launch, s);
    }
    for (const [launch, s] of byLaunch) {
      res.starlink.push(...passes({ label: `Starlink-Zug (Start ${launch})`, std: 2 }, json2satrec(s), t0, t1, lat, lng, 15));
    }
  } catch (e) { res.errors.push(`Starlink: ${e.message}`); }
  res.passes.sort((a, b) => a.start - b.start);
  res.starlink.sort((a, b) => a.start - b.start);
  return res;
}
