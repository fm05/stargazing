// Selbsttest der wichtigsten Rechnungen – ausführen mit: node test.mjs (keine Abhängigkeiten nötig)
import assert from 'node:assert/strict';
import { analyzeNight, nextNewMoon, moonIllumination, kpNeeded } from './js/astro.js';
import { planetEquatorial } from './js/planets.js';
import { scoreNight, rating, estimateSeeing } from './js/score.js';
import { parseSpot, cleanBackup } from './js/tools.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} statt ≈ ${b}`);
const MIN = 60000;

// Sonne & Mond: Berlin, Nacht vom 24. auf 25.11.2026 (Mittag MEZ = 11:00 UTC)
const night = analyzeNight(Date.UTC(2026, 10, 24, 11), 52.52, 13.405);
near(night.events.sunset, Date.UTC(2026, 10, 24, 15, 2), 4 * MIN, 'Sonnenuntergang Berlin (16:02 MEZ)');
near(night.events.astroDusk, Date.UTC(2026, 10, 24, 17, 5), 5 * MIN, 'Ende astronomische Dämmerung (18:05 MEZ)');
assert.ok(moonIllumination(Date.UTC(2026, 10, 24, 15)).fraction > 0.99, 'Vollmond am 24.11.2026');
near(nextNewMoon(Date.UTC(2026, 10, 24, 11)), Date.UTC(2026, 11, 9), 1.5 * 86400000, 'Nächster Neumond 09.12.2026');

// Planeten: Jupiter zum Zeitpunkt J2000 (RA 1h36m, Dec +8,6°)
const j = planetEquatorial('jupiter', Date.UTC(2000, 0, 1, 12));
near(((j.ra * 12) / Math.PI + 24) % 24, 1.597, 0.02, 'Jupiter RA J2000');
near((j.dec * 180) / Math.PI, 8.63, 0.2, 'Jupiter Dec J2000');

// Polarlicht-Schwelle Berlin ≈ Kp 4
near(kpNeeded(52.52, 13.405), 4.2, 0.4, 'Kp-Schwelle Berlin');

// Bewertung: klarer Himmel muss deutlich besser sein als bedeckter, gleiche Nacht
const hourly = (cloud) => {
  const m = new Map();
  for (let t = night.samples[0].t - 3600000; t < night.samples.at(-1).t; t += 3600000) {
    const h = Math.floor(t / 3600000) * 3600000;
    m.set(h, { cloud_cover_low: cloud, cloud_cover_mid: cloud, cloud_cover_high: cloud, precipitation_probability: 0, relative_humidity_2m: 60, wind_speed_10m: 5, visibility: 30000 });
  }
  return m;
};
const clear = scoreNight(night, { forecast: { hourly: hourly(0) } }, { bortle: 2 });
const overcast = scoreNight(night, { forecast: { hourly: hourly(100) } }, { bortle: 2 });
assert.ok(clear.stars.score > 20, `klarer Himmel trotz Vollmond > 20 (ist ${clear.stars.score})`);
assert.equal(overcast.stars.score, 0, 'bedeckter Himmel = 0');
assert.ok(clear.stars.start >= night.events.nauticalDusk - 3600000, 'beste Zeit nicht vor der nautischen Dämmerung');
assert.equal(rating(80).text, 'Hervorragend');
assert.equal(rating(5).text, 'Keine Chance');
assert.ok(estimateSeeing(30, 20, 20, 5) < estimateSeeing(180, 80, 20, 5), 'starker Jetstream = schlechteres Seeing');

// Geteilte Links: ungültige Koordinaten werden abgelehnt
assert.equal(parseSpot('https://x.io/?spot=95,200'), null, 'Link mit Breite 95 abgelehnt');
assert.deepEqual(parseSpot('https://x.io/?spot=52.5,13.4&name=Test'), { lat: 52.5, lng: 13.4, name: 'Test' });
assert.equal(parseSpot('52,52; 13,40').lat, 52.52, 'deutsche Kommas');
assert.equal(parseSpot('https://www.google.com/maps/@48.137,11.575,12z').lng, 11.575, 'Google-Maps-Link');

// Sicherung: kaputte oder fremde Werte werden verworfen statt die App lahmzulegen
const b = cleanBackup({
  favs: [{ lat: 52.5, lng: 13.4, name: 'Ok' }, { lat: 'x', lng: 1 }, { lat: 120, lng: 0 }],
  bortleByLoc: { '52.50,13.40': { v: 12, auto: false }, '48.10,11.60': { v: 3, auto: true, zone: '2b' }, evil: 4 },
  diary: [
    { id: 'd1', date: '2026-11-24', rating: 7, cond: { score: '<img src=x onerror=alert(1)>', mode: 'mw' } },
    { id: '"><script>', date: '2026-11-24' },
  ],
  cam: { crop: 1, mp: 24, focal: 'x', aperture: 2.8 },
  photos: { d1: 'javascript:alert(1)' },
});
assert.equal(b.favs.length, 1, 'nur der gültige Spot bleibt');
assert.deepEqual(Object.keys(b.bortleByLoc), ['48.10,11.60'], 'Bortle 12 und falsche Schlüssel verworfen');
assert.equal(b.diary.length, 1, 'Eintrag mit ungültiger ID verworfen');
assert.equal(b.diary[0].rating, 3, 'Bewertung 7 wird auf 3 gesetzt');
assert.equal(b.diary[0].cond.score, null, 'HTML im Score verworfen');
assert.equal(b.cam, undefined, 'ungültige Kameradaten verworfen');
assert.deepEqual(b.photos, {}, 'nur echte Bilddaten als Foto');

console.log('Alle Tests bestanden.');
