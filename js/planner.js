// Motiv-Planer: Wann steht das Milchstraßenzentrum oder der Mond genau über einem Motiv (Burg, Baum, Berg)?
import { galacticCenterPosition, moonPosition, sunPosition, moonIllumination, azimuthName } from './astro.js';
import { distanceKm, bearing } from './spots.js';

const R = 6371000;

/** Richtung, Entfernung und Höhenwinkel der Motivspitze vom Standpunkt aus. */
export function motifGeometry(stand, motif, standElev, motifElev, heightM) {
  const dist = distanceKm(stand, motif);
  const d = Math.max(1, dist * 1000);
  const drop = ((d * d) / (2 * R)) * 0.87; // Erdkrümmung inkl. Lichtbrechung
  const top = (Math.atan2(motifElev + heightM - drop - (standElev + 1.6), d) * 180) / Math.PI;
  return { dist, az: bearing(stand, motif), top };
}

const angDiff = (a, b) => ((a - b + 540) % 360) - 180;

/**
 * Sucht in den nächsten `days` Nächten die Zeitpunkte, an denen das Ziel in Richtung des Motivs
 * knapp über dessen Spitze steht. Je Nacht der beste Treffer.
 * target: 'mw' (Milchstraßenzentrum) oder 'moon'.
 */
export function planMotif({ stand, geo, target, startMs, days = 365 }) {
  const isMw = target === 'mw';
  const tol = isMw ? 3 : 1.2; // Grad Abweichung in der Richtung
  const maxAbove = isMw ? 25 : 6; // so weit darf das Ziel über der Motivspitze stehen
  const step = (isMw ? 5 : 2) * 60000;
  const pos = isMw ? galacticCenterPosition : moonPosition;
  const res = [];
  for (let day = 0; day < days; day++) {
    const t0 = startMs + day * 86400000;
    let best = null;
    for (let t = t0; t < t0 + 86400000; t += step) {
      const p = pos(t, stand.lat, stand.lng);
      const daz = angDiff(p.az, geo.az);
      if (Math.abs(daz) > tol) continue;
      const above = p.alt - geo.top;
      if (above < -0.3 || above > maxAbove) continue;
      const sun = sunPosition(t, stand.lat, stand.lng).alt;
      if (sun > (isMw ? -15 : -2)) continue; // Zentrum braucht Dunkelheit, Mond geht auch in der Dämmerung
      const q = Math.abs(daz) + above * (isMw ? 0.15 : 0.5);
      if (!best || q < best.q) best = { t, q, alt: p.alt, az: p.az, daz, above, sun };
    }
    if (best) {
      const il = moonIllumination(best.t).fraction;
      const m = isMw ? moonPosition(best.t, stand.lat, stand.lng) : null;
      res.push({ ...best, dir: azimuthName(best.az), moonPct: Math.round(il * 100), moonUp: m ? m.alt > 0 : true });
    }
  }
  return res;
}
