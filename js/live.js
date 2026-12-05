// Wetter vor Ort live: Messwerte der nächsten DWD-Stationen über Bright Sky (nur Deutschland).
// Außerhalb liefert die App ersatzweise die Vorhersage für die aktuelle Stunde.

/** Gibt null zurück, wenn keine Station in 60 km misst. */
export async function liveWeather(lat, lng) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(`https://api.brightsky.dev/current_weather?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&max_dist=60000`, { signal: ctrl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    const w = j.weather || {};
    const src = (id) => (j.sources || []).find((s) => s.id === id) || null;
    // Wolken misst nicht jede Station – Bright Sky nennt dann die Ersatzstation
    const cloudSrc = src(w.fallback_source_ids?.cloud_cover ?? w.source_id);
    return {
      time: Date.parse(w.timestamp),
      cloud: w.cloud_cover, temp: w.temperature, dew: w.dew_point, rh: w.relative_humidity,
      vis: w.visibility, wind: w.wind_speed_10, gust: w.wind_gust_speed_10, condition: w.condition,
      station: cloudSrc?.station_name || src(w.source_id)?.station_name || null,
      dist: cloudSrc?.distance ?? null,
    };
  } finally { clearTimeout(timer); }
}

export const CONDITION = { dry: 'trocken', fog: 'Nebel', rain: 'Regen', sleet: 'Schneeregen', snow: 'Schnee', hail: 'Hagel', thunderstorm: 'Gewitter' };
