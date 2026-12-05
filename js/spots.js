// Spot-Finder (dunkel + klar im Umkreis), beliebte Spots aus OpenStreetMap und Vergleich gespeicherter Spots.
import { fetchMulti } from './weather.js';
import { lightPollutionAt } from './lightpollution.js';
import { analyzeNight, azimuthName, gcCulmination } from './astro.js';
import { scoreNight } from './score.js';

const KM_LAT = 111.32;
const kmLng = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);

export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * KM_LAT;
  const dLng = (b.lng - a.lng) * kmLng((a.lat + b.lat) / 2);
  return Math.hypot(dLat, dLng);
}
export function bearing(a, b) {
  const y = (b.lng - a.lng) * kmLng((a.lat + b.lat) / 2);
  const x = (b.lat - a.lat) * KM_LAT;
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Ab wie vielen Tagen Vorlauf liegt die gewählte Nacht in der Vorhersage? */
const daysFor = (nightIdx) => Math.min(8, nightIdx + 3);

/**
 * Spot-Finder: legt ein 5×5-Raster um den Ort, sucht in jeder Zelle den dunkelsten Punkt
 * (3×3 Stichproben im Lichtverschmutzungs-Atlas) und bewertet alle 25 Kandidaten mit der Wettervorhersage.
 */
export async function findBestSpots({ center, radiusKm, night, nightIdx, mode, notBefore, onProgress }) {
  const N = 5;
  const cell = (2 * radiusKm) / N;
  const cand = [];
  onProgress?.('Lichtverschmutzung wird ausgewertet …');
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const cy = -radiusKm + cell * (i + 0.5), cx = -radiusKm + cell * (j + 0.5);
      let best = null;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const p = { lat: center.lat + (cy + (a * cell) / 3) / KM_LAT, lng: center.lng + (cx + (b * cell) / 3) / kmLng(center.lat) };
          try {
            const z = await lightPollutionAt(p.lat, p.lng);
            if (!best || z.bortle < best.zone.bortle) best = { ...p, zone: z };
          } catch { /* Kachel fehlt (z. B. Meer) */ }
        }
      }
      if (best) cand.push(best);
    }
  }
  if (!cand.length) throw new Error('Lichtverschmutzungsdaten nicht verfügbar');
  onProgress?.(`Wetter für ${cand.length} Punkte wird geladen …`);
  const wx = await fetchMulti(cand, daysFor(nightIdx));
  const gcCulm = gcCulmination(center.lat);
  const results = cand.map((c, k) => {
    const sc = scoreNight(night, { forecast: { hourly: wx[k]?.hourly || new Map() } }, { bortle: c.zone.bortle, notBefore, gcCulm });
    const best = mode === 'mw' ? sc.mw : sc.stars;
    return {
      ...c,
      score: best.score, start: best.start, end: best.end,
      cloud: sc.summary.cloud,
      dist: distanceKm(center, c), dir: azimuthName(bearing(center, c)),
    };
  });
  // gleich gute Spots: der nähere gewinnt
  results.sort((a, b) => b.score - a.score || a.dist - b.dist);
  return results;
}

const TYPE = {
  darksky: { label: 'Sternenpark / Dark-Sky-Gebiet', icon: '✦', bonus: 0.35 },
  observatory: { label: 'Sternwarte / Observatorium', icon: '🔭', bonus: 0.15 },
  tower: { label: 'Aussichtsturm', icon: '🗼', bonus: 0.1 },
  viewpoint: { label: 'Aussichtspunkt', icon: '⛰️', bonus: 0.1 },
  peak: { label: 'Gipfel', icon: '🏔️', bonus: 0.08 },
};
export const SPOT_TYPES = TYPE;

// Nominatim (OpenStreetMap-Suche): "[key=value]" sucht gezielt nach Objektarten, max. 40 Treffer je Anfrage.
// Overpass wäre ausführlicher, lief aber im Alltag oft in Zeitüberschreitungen.
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const NOT_A_SPOT = new Set(['highway', 'railway', 'public_transport', 'shop']);
export const SPOT_QUERIES = [
  { q: '[tourism=viewpoint]', type: 'viewpoint' },
  { q: '[natural=peak]', type: 'peak' },
  { q: '[man_made=tower]', type: 'tower', keep: (x) => x.extratags?.['tower:type'] === 'observation' },
  { q: 'Sternwarte', type: 'observatory', wide: true },
  { q: 'Sternenpark', type: 'darksky', wide: true },
];

/** Wandelt Nominatim-Treffer in Spots um (ohne Bushaltestellen, Parkplätze & Co., nur innerhalb des Radius). */
export function toSpots(results, query, center, radiusKm) {
  const out = [];
  for (const x of results) {
    const lat = parseFloat(x.lat), lng = parseFloat(x.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || NOT_A_SPOT.has(x.category) || x.type === 'parking') continue;
    if (query.keep && !query.keep(x)) continue;
    if (distanceKm(center, { lat, lng }) > radiusKm) continue;
    const ele = parseFloat(x.extratags?.ele);
    out.push({ lat, lng, name: x.name || TYPE[query.type].label, type: query.type, ele: Number.isFinite(ele) ? ele : null, osm: `${x.osm_type}/${x.osm_id}` });
  }
  return out;
}

async function nominatim(q, center, radiusKm) {
  const dLat = radiusKm / KM_LAT, dLng = radiusKm / kmLng(center.lat);
  const params = new URLSearchParams({
    q, format: 'jsonv2', limit: '40', bounded: '1', extratags: '1', 'accept-language': 'de',
    viewbox: [center.lng - dLng, center.lat + dLat, center.lng + dLng, center.lat - dLat].map((v) => v.toFixed(4)).join(','),
  });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(`${NOMINATIM}?${params}`, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(timer); }
}

/**
 * Beliebte Orte aus OpenStreetMap: Sternenparks, Sternwarten, Aussichtspunkte, Aussichtstürme, Gipfel.
 * Bewertet nach Dunkelheit (Atlas), Typ (freie Sicht) und Entfernung.
 */
export async function popularSpots({ center, radiusKm, onProgress }) {
  const elements = [];
  const failed = [];
  for (const [k, query] of SPOT_QUERIES.entries()) {
    onProgress?.(`Suche in OpenStreetMap: ${TYPE[query.type].label} (${k + 1}/${SPOT_QUERIES.length}) …`);
    if (k) await new Promise((res) => setTimeout(res, 1100)); // Nominatim erlaubt höchstens 1 Anfrage pro Sekunde
    const r = query.wide ? radiusKm * 1.5 : radiusKm;
    try { elements.push(...toSpots(await nominatim(query.q, center, r), query, center, r)); } catch { failed.push(TYPE[query.type].label); }
  }
  if (failed.length === SPOT_QUERIES.length) throw new Error('Die OpenStreetMap-Suche ist gerade nicht erreichbar. Bitte in einer Minute erneut versuchen.');
  const partial = failed.length ? failed.join(', ') : null;

  const seen = new Set();
  const items = [];
  for (const it of elements) {
    const key = `${it.name}|${it.lat.toFixed(2)}|${it.lng.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(it);
  }
  onProgress?.(`${items.length} Orte gefunden – Dunkelheit wird geprüft …`);
  for (const it of items) {
    try { it.zone = await lightPollutionAt(it.lat, it.lng); } catch { it.zone = null; }
    it.dist = distanceKm(center, it);
    it.dir = azimuthName(bearing(center, it));
    const dark = it.zone ? (9 - it.zone.bortle) / 8 : 0.3;
    const ele = it.ele && it.ele > 600 ? 0.05 : 0;
    // Für Sternenparks lohnt sich auch eine längere Anfahrt → geringerer Entfernungsabzug
    const distW = it.type === 'darksky' ? 0.1 : 0.25;
    it.rank = dark + TYPE[it.type].bonus + ele - distW * Math.min(1.5, it.dist / radiusKm);
  }
  items.sort((x, y) => y.rank - x.rank);
  items.partial = partial;
  return items;
}

/** Vergleicht gespeicherte Spots für die nächsten Nächte (eigene Nacht-Berechnung je Spot). */
export async function compareFavs({ favs, bortleOf, nightStarts, mode, notBefore }) {
  const list = favs.slice(0, 12);
  const wx = await fetchMulti(list, Math.min(8, nightStarts.length + 1));
  return list.map((f, k) => {
    const bortle = bortleOf(f);
    const nights = nightStarts.map((start, i) => {
      const night = analyzeNight(start, f.lat, f.lng, 10);
      const sc = scoreNight(night, { forecast: { hourly: wx[k]?.hourly || new Map() } }, { bortle, notBefore: i === 0 ? notBefore : null, gcCulm: gcCulmination(f.lat) });
      const b = mode === 'mw' ? sc.mw : sc.stars;
      return { score: sc.hours.length ? b.score : null, start: b.start, cloud: sc.summary.cloud };
    });
    return { fav: f, bortle, nights };
  });
}
