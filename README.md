# ✦ Sternenhimmel – Astrofoto-Vorhersage

Web-App (PWA) fürs iPhone, die für deinen Standort berechnet, wie gut die Chancen auf **Sternen- und Milchstraßenfotos** in den nächsten Nächten sind. Kein App Store und kein Apple-Developer-Konto nötig.

## Funktionen

**Nacht**
- **Score 0–100** für „Sterne“ und „Milchstraße“ mit dem **Nachtbogen**: die Nacht als Band von Sonnenuntergang bis -aufgang, Bedingungen je Stunde als Sterne, beste Zeit, Mond und Milchstraße
- **Jetzt vor Ort:** Live-Messwerte der nächsten DWD-Station (Wolken, Temperatur, Taupunkt, Sicht) im Vergleich zur Vorhersage
- Hinweis auf **leuchtende Nachtwolken** und **Zodiakallicht**, wenn sie infrage kommen
- **Vorhersage-Sicherheit** durch Vergleich der Wettermodelle ICON, ECMWF, GFS und Météo-France
- **Stunde-für-Stunde-Matrix** mit allen Parametern, **Höhendiagramm** von Mond und Milchstraße
- **Kalender-Export** (.ics mit Erinnerung) und **Spot teilen**

**Woche**
- **7-Nächte-Übersicht** mit Mini-Verlauf, beste Nacht markiert, 30-Tage-Mondkalender

**Spots** (Karte)
- **Meine Spots:** gemerkte Orte auf der Karte und für 3 Nächte nebeneinander verglichen
- **Motiv-Planer:** Motiv antippen (Burg, Baum, Gipfel) → an welchen Tagen und um wie viel Uhr Milchstraßenzentrum oder Mond genau darüber stehen, mit Geländehöhen und Objekthöhe
- Ebenen: **Lichtverschmutzung**, **Wolken-Satellitenbild** (Meteosat-Infrarot, mit Zeitregler), **Regenradar** (animiert)
- **Spot-Finder:** dunkelste und wolkenärmste Orte im Umkreis von 25/50/100 km für die gewählte Nacht
- **Beliebte Spots** aus OpenStreetMap: Sternenparks, Sternwarten, Aussichtspunkte, Aussichtstürme, Gipfel – sortiert nach Dunkelheit
- Ort antippen → Zone im Lichtverschmutzungs-Atlas und Himmelshelligkeit, als Standort übernehmen, merken oder teilen

**Himmel**
- **Horizont-Check:** Geländeprofil rundum (bis 35 km, inkl. Erdkrümmung) – zeigt, ob Berge die Milchstraße verdecken; die Bewertung rechnet damit
- **Himmelsphänomene:** leuchtende Nachtwolken (Saison, Zeitfenster, Richtung) und Zodiakallicht (Steilheit der Ekliptik, Mond, Himmelshelligkeit)
- **Himmelsansicht** mit Milchstraßenband, Planeten, Mond und Deep-Sky-Objekten – mit Zeitregler und **Kompassmodus** (dreht sich mit dem Handy)
- **Planeten** und **Deep-Sky-Objekte** der Nacht mit bester Uhrzeit, Höhe, Richtung und passender Brennweite
- **ISS-, Tiangong- und Hubble-Überflüge** sowie Warnung vor frisch gestarteten Starlink-Zügen
- **Polarlicht:** Kp-Vorhersage, Echtzeit-Sonnenwind (Bz, Geschwindigkeit), OVATION-Wahrscheinlichkeit, Polarlicht-Oval

**Mehr**
- **Kamera & Rechner:** NPF-/500er-Regel, ISO, Bildwinkel, Zeitraffer, Panorama, Sternspuren, Stacking
- **Packliste**, die sich an die Nacht anpasst (Kälte, Tau, Wind, Mond, Polarlicht, Meteore)
- **Fototagebuch** mit Foto, Einstellungen und automatisch gespeicherten Bedingungen
- **Sichern & Teilen:** Export/Import aller Daten als Datei, Spot-Links, Koordinaten einfügen, dauerhafter Speicher
- **Rotlicht-Modus**, Ortssuche, GPS, Lieblingsorte, **Himmelshelligkeit automatisch** aus dem Lichtverschmutzungs-Atlas (oder eigene Bortle-Einschätzung)
- Funktioniert offline mit den zuletzt geladenen Daten

Alle Daten bleiben auf dem Gerät (localStorage/IndexedDB) – es gibt keinen eigenen Server.

### Berücksichtigte Parameter

| Parameter | Quelle |
|---|---|
| Wolken gesamt / tief / mittel / hoch | Open-Meteo |
| Niederschlagswahrscheinlichkeit & Menge | Open-Meteo |
| Luftfeuchte, Taupunkt-Abstand (Beschlaggefahr) | Open-Meteo |
| Wind & Böen | Open-Meteo |
| Sichtweite | Open-Meteo |
| Temperatur | Open-Meteo |
| Jetstream (250 hPa) | Open-Meteo |
| Aerosol-optische Dicke, Saharastaub | Open-Meteo Air Quality |
| Seeing (geschätzt aus Jetstream, 500/850-hPa-Wind) | Open-Meteo |
| Kp-Index → Polarlicht-Chance | NOAA SWPC |
| Sonnenstand, Dämmerungen, astronomische Nacht | lokal berechnet |
| Mondphase, -beleuchtung, -auf/-untergang, -höhe | lokal berechnet |
| Sichtbarkeit & Höhe des Milchstraßenzentrums, Saisonbeginn | lokal berechnet |
| Hellster sichtbarer Milchstraßen-Abschnitt (Sommer: Zentrum, Winter: Kassiopeia/Perseus …) | lokal berechnet |
| Meteorströme, nächster Neumond | lokal berechnet |
| Lichtverschmutzung (Zone, mag/″²) | Atlas der künstlichen Himmelshelligkeit, D. Lorenz (VIIRS 2025) |
| Wolkenbewertung mehrerer Modelle | Open-Meteo (ICON, ECMWF, GFS, Météo-France) |
| Planetenpositionen & -helligkeit | lokal berechnet (JPL-Bahnelemente, Mallama-Helligkeiten) |
| Satellitenbahnen | CelesTrak (OMM/CSV) + satellite.js (SGP4) |
| Sonnenwind, OVATION-Polarlichtmodell | NOAA SWPC |
| Wolken-Satellitenbild | EUMETSAT (Meteosat MTG, Infrarot 10,5 µm) |
| Regenradar | RainViewer |
| Beliebte Spots | OpenStreetMap (Overpass API) |
| Live-Wetter (Deutschland) | DWD-Stationen über Bright Sky |
| Geländehöhen (Horizont, Motiv) | Open-Meteo Elevation (Copernicus-DEM 90 m) |
| Karte | OpenStreetMap + Leaflet |
| Ortsnamen | eigener GPS-Standort: BigDataCloud; angetippte Punkte: OSM Nominatim |

## Datenquellen, Lizenzen & Nutzungsbedingungen

Die App fragt alle Dienste direkt aus dem Browser ab und hält sich an deren Bedingungen (Stand Dezember 2026):

| Dienst | Lizenz / Bedingung | Umsetzung in der App |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/en/terms) | Daten CC BY 4.0; kostenlos nur nicht kommerziell, max. 10 000 Abrufe/Tag | Hinweis „Weather data by Open-Meteo.com“ bei den Daten |
| [Bright Sky](https://brightsky.dev/) / DWD | Geodatennutzungsverordnung, Quellenvermerk nötig | „Quelle: Deutscher Wetterdienst“ direkt bei den Live-Werten |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL; Kartenkacheln nach der [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) | Namensnennung immer sichtbar, keine Offline-Kacheln |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | max. 1 Anfrage/s, keine systematischen oder flächigen Abfragen | nur einzeln für einen angetippten Punkt |
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) | faire Nutzung der öffentlichen Server | beliebte Spots nur auf Knopfdruck, zweiter Server als Ausweich |
| [BigDataCloud](https://www.bigdatacloud.com/) | kostenlose Client-API nur für den Standort des eigenen Geräts | nur für den GPS-Standort |
| [RainViewer](https://www.rainviewer.com/api.html) | nur persönliche oder Lehrnutzung, Namensnennung mit Link | Hinweis mit Link in der Karte |
| [EUMETSAT](https://www.eumetsat.int/) | Namensnennung | Hinweis mit Link in der Karte |
| [NOAA SWPC](https://www.swpc.noaa.gov/) | gemeinfrei (US-Behörde) | – |
| [CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php) | Bahndaten höchstens alle 2 h neu laden; nach Fehlern 15 min Pause | 12 h Zwischenspeicher, 15 min Pause nach Fehlern; OMM-Format, da das alte TLE-Format keine neuen Katalognummern mehr fasst |
| [Lichtverschmutzungs-Atlas](https://djlorenz.github.io/astronomy/lp/) (D. Lorenz) | keine ausdrückliche Lizenz; Autor bittet, seine Zonen nicht mit der Bortle-Skala gleichzusetzen | Namensnennung; angezeigt werden Zone und mag/″², keine Bortle-Klasse |

Wer die App kommerziell betreiben will, braucht für Open-Meteo, RainViewer und den Atlas eigene Absprachen bzw. Lizenzen.

## Aufs iPhone bringen (kostenlos über GitHub Pages)

1. Auf GitHub im Repository **Settings → Pages** öffnen.
2. Bei *Source* „Deploy from a branch“ wählen, den Branch mit der App und den Ordner `/ (root)` auswählen, **Save**.
3. Nach ca. 1 Minute ist die App unter `https://<benutzername>.github.io/stargazing/` erreichbar.
4. Auf dem iPhone die Adresse in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**.
5. Beim ersten Start die Ortung erlauben.

**Am Computer:** dieselbe Adresse im Browser öffnen – ab 1024 px Breite gibt es ein eigenes Desktop-Layout (Seitenleiste, mehrspaltig). In Chrome/Edge über das Installieren-Symbol in der Adressleiste, in Safari (macOS) über *Ablage › Zum Dock hinzufügen* als eigenes Fenster installierbar.

> GitHub Pages ist für öffentliche Repositories kostenlos; für private Repositories braucht man GitHub Pro.
> Die Ortung funktioniert nur über HTTPS (bei GitHub Pages automatisch der Fall).

## Lokal testen

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

Selbsttest der wichtigsten Rechnungen (Sonne/Mond, Planeten, Bewertung, Links, Import), ohne Abhängigkeiten:

```bash
node test.mjs
```

Der Selbsttest läuft auch automatisch bei jedem Push (GitHub Actions, `.github/workflows/test.yml`).

## Wie der Score entsteht

Für jede Nachtstunde werden Faktoren zwischen 0 und 1 berechnet (Dunkelheit, Wolken, Niederschlag, Mond, Transparenz, Sichtweite, Feuchte, Wind, Lichtverschmutzung, im Milchstraßen-Modus zusätzlich Höhe und Helligkeit des besten sichtbaren Milchstraßen-Abschnitts) und multipliziert. Der Wert der Nacht ist das beste zusammenhängende 2-Stunden-Fenster ab nautischer Dunkelheit. Die Logik steht in `js/score.js`.

## Datenschutz

Die App hat keinen eigenen Server, setzt keine Cookies und nutzt kein Tracking. Spots, Einstellungen und Tagebuch liegen nur im Browser-Speicher des Geräts (localStorage/IndexedDB). Für Wetter-, Karten- und Himmelsdaten fragt der Browser die oben genannten Dienste direkt ab; diese erhalten dabei die IP-Adresse und – je nach Dienst – die Koordinaten des gewählten Orts bzw. den Kartenausschnitt. Details stehen in der App unter *Mehr › Über die App & Datenquellen*.

## Impressum

Die App enthält eine Impressum-Seite, die erst erscheint, wenn die Angaben eingetragen sind:
Datei [`js/impressum.js`](js/impressum.js) auf GitHub öffnen › Stift-Symbol › `name`, `street`, `city`, `email` (optional `phone`) ausfüllen › *Commit changes*. Statt der Wohnadresse kann eine ladungsfähige Service-Adresse verwendet werden.

## Haftung

Privates, nicht kommerzielles Hobbyprojekt. Alle Angaben sind Vorhersagen und Berechnungen ohne Gewähr; die Nutzung erfolgt auf eigenes Risiko.

## Lizenz

Open Source unter der [MIT-Lizenz](LICENSE). Mitgelieferte Bibliotheken: Leaflet (BSD-2-Clause), satellite.js (MIT). Die Daten der genannten Dienste unterliegen deren eigenen Lizenzen und Nutzungsbedingungen.
