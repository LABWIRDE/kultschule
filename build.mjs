// Baut kultschule.lab-wir.de aus dem Blatt „Termine“ der Tabelle „KultSchule Belegungsplan“.
// Öffentlich: „Öffentlich“ = Ja, „Status“ nicht „Abgesagt“, nur kommende Termine (bis 6 Monate voraus).
// Der Website-Export in der Tabelle liefert schon nur diese Zeilen und nur die öffentlichen Spalten;
// hier wird zur Sicherheit noch einmal gefiltert. Ansprechperson, Lärmhinweis usw. werden nie gelesen.

import fs from "node:fs";
import path from "node:path";
import { registerLaden } from "./lib/quelle.mjs";
import { bildFuer } from "./lib/bild.mjs";
import { berlin } from "./lib/zeit.mjs";
import { uebersicht, veranstaltung, ics, slugify } from "./lib/render.mjs";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(ROOT, "_site");
const CACHE = path.join(ROOT, ".cache", "bilder");
const MONATE_VORAUS = 6;
const JETZT = process.env.JETZT ? new Date(process.env.JETZT) : new Date();

const warnungen = [];
const warn = (m) => { warnungen.push(m); console.warn("⚠ " + m); };
const v = (z, k) => String(z[k] ?? "").trim();
const liste = (s) => s.split(/\s*[,;]\s*/).map((x) => x.trim()).filter(Boolean);

function eintrag(z) {
  const start = berlin(v(z, "Datum"), v(z, "Beginn"));
  if (!start) return null;
  let ende = v(z, "Ende") ? berlin(v(z, "Datum"), v(z, "Ende")) : null;
  if (ende && ende <= start) ende = new Date(ende.getTime() + 864e5);
  const titel = v(z, "Veranstaltung");
  if (!titel) return null;
  const link = v(z, "Flyer / Link");
  const bildFeld = z._bild || null; // vom Export: {driveId, geaendert} oder {url}
  return {
    titel,
    org: v(z, "Organisation"),
    raeume: liste(v(z, "Raum")),
    typ: v(z, "Typ"),
    sprachen: liste(v(z, "Sprache")),
    beschreibung: v(z, "Beschreibung"),
    link: /^https?:\/\//.test(link) ? link : "",
    bildQuelle: bildFeld,
    demoBild: v(z, "_demoBild"),
    start, ende, ganztags: !v(z, "Beginn"),
  };
}

function oeffentlich(z) {
  return v(z, "Öffentlich").toLowerCase() === "ja" && !v(z, "Status").toLowerCase().startsWith("abgesagt");
}

// Logos der Träger: logos/<name-als-slug>.png|svg|jpg|webp (z. B. „WIR.DE“ → logos/wir-de.png)
function logosLaden() {
  const dir = path.join(ROOT, "logos");
  const res = {};
  if (!fs.existsSync(dir)) return res;
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(/^(.+)\.(png|svg|jpe?g|webp)$/i);
    if (m) res[m[1].toLowerCase()] = `/logos/${f}`;
  }
  return res;
}

// ---------------- Ablauf ----------------
const zeilen = await registerLaden(process.env.DEMO_DATEI || path.join(ROOT, "fixtures", "demo.json"));
const bis = new Date(JETZT); bis.setMonth(bis.getMonth() + MONATE_VORAUS);
const termine = zeilen.filter(oeffentlich).map(eintrag).filter(Boolean)
  .filter((e) => (e.ende || e.start) >= JETZT && e.start <= bis)
  .sort((a, b) => a.start - b.start);

const logos = logosLaden();
const gesehen = new Map();
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const e of termine) {
  e.slug = slugify(`${e.start.toISOString().slice(0, 10)}-${e.titel}`);
  const n = gesehen.get(e.slug) || 0; gesehen.set(e.slug, n + 1);
  if (n) e.slug += "-" + (n + 1);
  e.logo = logos[slugify(e.org)] || null;
  if (e.org && !e.logo) warn(`Kein Logo für „${e.org}“ (Datei logos/${slugify(e.org)}.png fehlt).`);
  e.bild = null;
  if (e.demoBild) e.bild = { klein: e.demoBild, gross: e.demoBild };
  else if (e.bildQuelle) {
    try { e.bild = await bildFuer(e.bildQuelle, { cacheDir: CACHE, siteDir: OUT }); }
    catch (err) { warn(`${e.start.toISOString().slice(0, 10)} „${e.titel}“: Bild nicht verarbeitet (${err.message}).`); }
  }
  if (e.bildQuelle?.fehler) warn(`„${e.titel}“: ${e.bildQuelle.fehler}`);
}

fs.writeFileSync(path.join(OUT, "index.html"), uebersicht({ termine, aktualisiert: JETZT }));
for (const e of termine) {
  const d = path.join(OUT, e.slug);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "index.html"), veranstaltung({ e }));
  fs.writeFileSync(path.join(d, "termin.ics"), ics(e));
}
fs.cpSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), { recursive: true });
fs.cpSync(path.join(ROOT, "logos"), path.join(OUT, "logos"), { recursive: true });
fs.copyFileSync(path.join(ROOT, "CNAME"), path.join(OUT, "CNAME"));

const BASIS = "https://" + fs.readFileSync(path.join(ROOT, "CNAME"), "utf8").trim();
fs.writeFileSync(path.join(OUT, "events.json"), JSON.stringify({
  aktualisiert: JETZT.toISOString(),
  termine: termine.map((e) => ({
    titel: e.titel, organisation: e.org, start: e.start.toISOString(), ende: e.ende?.toISOString() || null,
    raeume: e.raeume, typ: e.typ, sprachen: e.sprachen, url: `${BASIS}/${e.slug}/`, bild: e.bild ? BASIS + e.bild.gross : null,
  })),
}, null, 1));
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", ...termine.map((e) => `/${e.slug}/`)].map((u) => `<url><loc>${BASIS}${u}</loc></url>`).join("\n")}
</urlset>
`);

console.log(`Fertig: ${termine.length} Termine, ${warnungen.length} Hinweise.`);
if (process.env.GITHUB_STEP_SUMMARY && warnungen.length) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Hinweise\n" + [...new Set(warnungen)].map((w) => `- ${w}`).join("\n") + "\n");
}
