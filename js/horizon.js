// Horizont-Check: Wie hoch ragt das Gelände in jeder Himmelsrichtung über den mathematischen Horizont?
// Höhendaten: Open-Meteo Elevation API (Copernicus-DEM, 90 m). Bäume und Gebäude sind darin nicht enthalten.
import { store } from './tools.js';

export const DIRS = 48; // alle 7,5°
export const DISTS = [0.3, 0.6, 1, 1.6, 2.5, 4, 6, 9, 13, 19, 27, 35]; // km
const EYE = 1.6; // Augen-/Kamerahöhe über Grund (m)
const R = 6371000;
const K = 0.13; // Lichtbrechung lässt die Erde "flacher" wirken

/** Zielpunkt in Richtung az (Grad) und Entfernung d (km) – auf diesen Strecken genau genug. */
export function destination(lat, lng, az, d) {
  const a = (az * Math.PI) / 180;
  return { lat: lat + (d / 111.32) * Math.cos(a), lng: lng + (d / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(a) };
}

/**
 * Horizonthöhe je Richtung aus einem Höhenraster.
 * h0: Höhe am Standort (m), elev[dir][k]: Höhe in Richtung dir und Entfernung DISTS[k].
 */
export function computeHorizon(h0, elev) {
  return elev.map((row) => {
    let max = -2;
    row.forEach((h, k) => {
      if (h == null) return;
      const d = DISTS[k] * 1000;
      const drop = ((d * d) / (2 * R)) * (1 - K);
      max = Math.max(max, (Math.atan2(h - drop - h0 - EYE, d) * 180) / Math.PI);
    });
    return Math.round(max * 10) / 10;
  });
}

/** Funktion Azimut → Horizonthöhe (linear zwischen den Richtungen). */
export function horizonFn(alts) {
  const step = 360 / alts.length;
  return (az) => {
    const x = (((az % 360) + 360) % 360) / step;
    const i = Math.floor(x) % alts.length, j = (i + 1) % alts.length, f = x - Math.floor(x);
    return alts[i] * (1 - f) + alts[j] * f;
  };
}

async function elevations(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 100) {
    const chunk = points.slice(i, i + 100);
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${chunk.map((p) => p.lat.toFixed(4)).join(',')}&longitude=${chunk.map((p) => p.lng.toFixed(4)).join(',')}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Höhendaten: HTTP ${r.status}`);
    const j = await r.json();
    out.push(...(j.elevation || []));
  }
  return out;
}

/** Geländehöhe einzelner Punkte (für den Motiv-Planer). */
export async function elevationAt(points) {
  return elevations(points);
}

/** Horizontprofil für einen Ort – einmal geladen, dauerhaft gemerkt (Gelände ändert sich nicht). */
export async function loadHorizon(lat, lng) {
  const key = `hz:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = store.get(key, null);
  if (cached?.alts?.length === DIRS) return cached;
  const points = [{ lat, lng }];
  for (let k = 0; k < DIRS; k++) for (const d of DISTS) points.push(destination(lat, lng, (k * 360) / DIRS, d));
  const e = await elevations(points);
  if (e.length !== points.length || !Number.isFinite(e[0])) throw new Error('Höhendaten unvollständig');
  const h0 = e[0];
  const grid = [];
  for (let k = 0; k < DIRS; k++) grid.push(e.slice(1 + k * DISTS.length, 1 + (k + 1) * DISTS.length));
  const res = { alts: computeHorizon(h0, grid), h0 };
  store.set(key, res);
  return res;
}
