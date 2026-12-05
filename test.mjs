// Selbsttest der wichtigsten Rechnungen – ausführen mit: node test.mjs (keine Abhängigkeiten nötig)
import assert from 'node:assert/strict';
import { analyzeNight, nextNewMoon, moonIllumination, kpNeeded } from './js/astro.js';
import { planetEquatorial } from './js/planets.js';
import { scoreNight, rating, estimateSeeing } from './js/score.js';
import { parseSpot, cleanBackup } from './js/tools.js';
import { toSpots, SPOT_QUERIES } from './js/spots.js';
import { computeHorizon, horizonFn, DISTS } from './js/horizon.js';
import { motifGeometry, planMotif } from './js/planner.js';
import { zodiacalLight, noctilucentClouds } from './js/astro.js';
import { IMPRESSUM, impressumFilled } from './js/impressum.js';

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

// Beliebte Spots: Nominatim-Treffer filtern (keine Haltestellen/Funktürme, nur im Radius)
const tower = SPOT_QUERIES.find((q) => q.type === 'tower');
const obs = SPOT_QUERIES.find((q) => q.type === 'observatory');
const c = { lat: 49.14, lng: 9.22 };
const hits = [
  { lat: '49.15', lon: '9.25', name: 'Aussichtsturm A', category: 'man_made', type: 'tower', osm_type: 'way', osm_id: 1, extratags: { 'tower:type': 'observation', ele: '420' } },
  { lat: '49.15', lon: '9.25', name: 'Funkturm', category: 'man_made', type: 'tower', osm_type: 'way', osm_id: 2, extratags: { 'tower:type': 'communication' } },
  { lat: '52.5', lon: '13.4', name: 'Aussichtsturm weit weg', category: 'man_made', type: 'tower', osm_type: 'way', osm_id: 3, extratags: { 'tower:type': 'observation' } },
];
const t = toSpots(hits, tower, c, 50);
assert.equal(t.length, 1, 'nur Aussichtsturm im Radius');
assert.deepEqual([t[0].ele, t[0].osm, t[0].type], [420, 'way/1', 'tower']);
const o = toSpots([
  { lat: '49.14', lon: '9.22', name: 'Sternwarte', category: 'highway', type: 'bus_stop', osm_type: 'node', osm_id: 4 },
  { lat: '49.14', lon: '9.22', name: 'Sternwarte', category: 'amenity', type: 'parking', osm_type: 'node', osm_id: 5 },
  { lat: '49.14', lon: '9.22', name: 'Sternwarte Heilbronn', category: 'tourism', type: 'attraction', osm_type: 'way', osm_id: 6 },
], obs, c, 50);
assert.deepEqual(o.map((x) => x.name), ['Sternwarte Heilbronn'], 'Haltestelle und Parkplatz verworfen');

// Horizont: 500 m hoher Berg in 5 km Entfernung ≈ 5,7°, flaches Land ≈ 0°
const flat = DISTS.map(() => 200);
const ridge = DISTS.map((d) => (Math.abs(d - 4) < 0.1 || Math.abs(d - 6) < 0.1 ? 700 : 200));
const hzAlts = computeHorizon(200, [ridge, flat, flat, flat]);
near(hzAlts[0], 7.1, 0.3, 'Berg 500 m höher in 4 km');
assert.ok(hzAlts[1] < 0.1 && hzAlts[1] > -0.5, `flaches Land ≈ 0° (ist ${hzAlts[1]})`);
near(horizonFn([0, 10, 0, 0])(45), 5, 0.01, 'Horizont zwischen zwei Richtungen interpoliert');

// Motiv-Planer: 30-m-Turm 2 km südlich auf gleicher Höhe; Zentrum steht dort höchstens ~12,7° hoch
const stand = { lat: 48.4, lng: 9.4 };
const geo = motifGeometry(stand, { lat: 48.382, lng: 9.4 }, 700, 700, 30);
near(geo.az, 180, 0.5, 'Richtung Süden');
near(geo.top, 0.8, 0.1, 'Turmspitze 0,8° hoch');
const mw = planMotif({ stand, geo, target: 'mw', startMs: Date.UTC(2026, 11, 5, 11) });
assert.ok(mw.length > 30, `Zentrum steht im Sommerhalbjahr regelmäßig darüber (${mw.length})`);
assert.ok(mw.every((p) => Math.abs(p.daz) <= 3 && p.above >= -0.3 && p.sun <= -15), 'nur dunkle, passende Treffer');
assert.equal(planMotif({ stand, geo, target: 'moon', startMs: Date.UTC(2026, 11, 5, 11) }).length, 0, 'Mond steht im Süden nie so tief');

// Zodiakallicht: Frühjahr abends im Westen gut, Dezember ungünstig; Nachtwolken nur im Sommer
const zlMarch = zodiacalLight(analyzeNight(Date.UTC(2027, 2, 6, 11), 52.52, 13.405), 52.52, 13.405);
assert.ok(zlMarch.abends.alt > 20 && zlMarch.abends.dir.includes('W'), `Zodiakallicht März abends im Westen (${Math.round(zlMarch.abends.alt)}°)`);
assert.equal(zodiacalLight(night, 52.52, 13.405).abends.quality, 'ungünstig', 'Zodiakallicht November abends ungünstig');
const nlcJune = noctilucentClouds(analyzeNight(Date.UTC(2026, 5, 28, 10), 52.52, 13.405), 52.52, 13.405);
assert.ok(nlcJune.peak && nlcJune.dusk && /N/.test(nlcJune.dusk.dir), 'Nachtwolken Ende Juni im Norden');
assert.equal(noctilucentClouds(night, 52.52, 13.405).possible, false, 'keine Nachtwolken im November');

// Impressum: erst sichtbar, wenn Name, Straße, Ort und E-Mail eingetragen sind
assert.equal(impressumFilled({ name: 'A', street: 'B', city: 'C', email: '' }), false, 'ohne E-Mail ausgeblendet');
assert.equal(impressumFilled({ name: 'A', street: 'B', city: 'C', email: 'a@b.de' }), true, 'vollständig = sichtbar');
assert.equal(typeof impressumFilled(IMPRESSUM), 'boolean');

console.log('Alle Tests bestanden.');
