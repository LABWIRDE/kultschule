// HTML-Vorlagen: Übersicht und eine Seite je Termin (nur Deutsch).
import fs from "node:fs";
import { T } from "./i18n.mjs";
import { formate, gross, icsZeit } from "./zeit.mjs";

const BASIS_URL = "https://" + fs.readFileSync(new URL("../CNAME", import.meta.url), "utf8").trim();
const FONT = "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap";
const ORT = "KultSchule", ADRESSE = "Sewanstraße 43, 10319 Berlin";
const f = formate(T.locale);
const TAG = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }); // 2026-12-18

export const esc = (s = "") => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const slugify = (s = "") => String(s).toLowerCase()
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70).replace(/-$/, "") || "termin";

function absaetze(text = "") {
  return String(text).replace(/\r/g, "").trim().split(/\n\s*\n/).map((abs) => `<p>${esc(abs.trim())
    .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" rel="noopener">$1</a>').replace(/\n/g, "<br>")}</p>`).join("\n");
}
const kurz = (s = "", n = 160) => { const t = String(s).replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + " …" : t; };

const ICON = {
  wann: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  wo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  sprache: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  format: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  org: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M3 19c0-3 2.5-5 5-5s5 2 5 5M11 19c0-3 2.5-5 5-5s5 2 5 5"/></svg>',
};

function seite({ titel, beschreibung, bild, url, inhalt, jsonld, zurueck, kopfLogo }) {
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titel)}</title>
<meta name="description" content="${esc(beschreibung)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(titel)}">
<meta property="og:description" content="${esc(beschreibung)}">
<meta property="og:url" content="${url}">
${bild ? `<meta property="og:image" content="${esc(BASIS_URL + bild)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${FONT}">
<link rel="stylesheet" href="/assets/style.css">
<script>if(/[?&]embed=1/.test(location.search))document.documentElement.classList.add("embed")</script>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<header class="kopf">
  <div class="kopf-links">${zurueck ? `<a href="/" class="zurueck">← ${esc(T.zurueck)}</a>` : ""}</div>
  <a class="kopf-logo" href="/">${kopfLogo ? `<img src="${esc(kopfLogo)}" alt="KultSchule">` : `<span class="wortmarke">Kult<span>Schule</span></span>`}</a>
  <div></div>
</header>
${inhalt}
<footer class="fuss">
  <span>KultSchule · ${esc(ADRESSE)}</span>
  <a href="https://lab-wir.de/datenschutz">${esc(T.datenschutz)}</a>
  <a href="https://lab-wir.de/impressum">${esc(T.impressum)}</a>
</footer>
<script src="/assets/app.js" defer></script>
</body>
</html>`;
}

function zeiten(e) {
  const tag = gross(f.wochentagKurz.format(e.start)).replace(/\.$/, "") + ", " + f.datum.format(e.start);
  const zeit = e.ganztags ? "" : f.zeit.format(e.start) + (e.ende ? "–" + f.zeit.format(e.ende) : "") + T.uhr;
  const lang = gross(f.wochentag.format(e.start)) + ", " + f.tagMonat.format(e.start) + " " + f.jahr.format(e.start);
  return { tag, zeit, lang };
}

// Bildfläche: mit Foto/Flyer → Foto + Logo-Plakette oben rechts; ohne → nur Logo (ohne Logo: Name des Trägers)
function bildflaeche(e) {
  const imgs = e.logos.map((l) => `<img src="${esc(l)}" alt="${esc(e.org)}" loading="lazy">`).join("");
  if (e.bild) return `<div class="karte-bild"><img class="foto" src="${esc(e.bild.klein)}" alt="" loading="lazy">${imgs ? `<span class="logo-marke">${imgs}</span>` : ""}`;
  if (imgs) return `<div class="karte-bild mit-logo">${imgs}`;
  return `<div class="karte-bild mit-logo"><span class="org-name">${esc(e.org || "KultSchule")}</span>`;
}

function karte(e) {
  const { tag, zeit } = zeiten(e);
  return `<a class="karte" href="/${e.slug}/" data-org="${esc(e.org)}" data-tag="${TAG.format(e.start)}" data-raum="${esc(e.raeume.join("|"))}"
  data-typ="${esc(e.typ)}" data-sprache="${esc(e.sprachen.join("|"))}" data-ende="${(e.ende || e.start).toISOString()}">
  ${bildflaeche(e)}
    <div class="datum-marke"><b>${f.tag.format(e.start)}</b><span>${esc(f.monatKurz.format(e.start).replace(".", ""))}</span></div>
  </div>
  <div class="karte-text">
    <div class="karte-zeit">${esc(tag)}${zeit ? " · " + esc(zeit) : ""}</div>
    <h3>${esc(e.titel)}</h3>
    ${e.org ? `<div class="karte-org">${esc(e.org)}</div>` : ""}
    ${e.raeume.length ? `<div class="karte-ort">${esc(e.raeume.join(", "))}</div>` : ""}
    <div class="pills">${e.typ ? `<span class="pill">${esc(e.typ)}</span>` : ""}${e.anmeldung ? `<span class="pill">${esc(T.anmeldung)}</span>` : ""}${e.sprachen.map((s) => `<span class="pill pill-projekt">${esc(s)}</span>`).join("")}</div>
  </div>
</a>`;
}

export function uebersicht({ termine, aktualisiert, kopfLogo }) {
  const inhalt = `
<main class="uebersicht">
  <section class="intro">
    <h1>${esc(T.titel)}</h1>
    <p>${esc(T.untertitel)}</p>
  </section>
  <div class="filter" id="filter" hidden></div>
  <section class="block liste">
    <div class="raster" id="kommend">
${termine.map(karte).join("\n")}
    </div>
    <p class="leer" id="leer"${termine.length ? " hidden" : ""}>${esc(T.leer)}</p>
    <button type="button" class="mehr" id="mehr" hidden>Weitere Termine anzeigen</button>
  </section>
  <p class="stand">${esc(T.stand)}: ${f.datum.format(aktualisiert)}, ${f.zeit.format(aktualisiert)}${T.uhr}</p>
</main>
<script type="application/json" id="filterdaten">${JSON.stringify({ t: { alle: T.alle, org: T.org, raum: T.raum, typ: T.typ, sprache: T.sprache } })}</script>`;
  return seite({ titel: `${T.titel}`, beschreibung: T.untertitel, bild: termine.find((e) => e.bild)?.bild.gross,
    url: `${BASIS_URL}/`, inhalt, zurueck: false, kopfLogo });
}

export function veranstaltung({ e, kopfLogo }) {
  const knopf = e.anmeldung && !e.bild ? T.anmelden : T.flyer;
  const { zeit, lang } = zeiten(e);
  const details = [["wann", T.wann, `${esc(lang)}${zeit ? "<br>" + esc(zeit) : ""}`]];
  const q = encodeURIComponent(`${ORT}, ${ADRESSE}`);
  details.push(["wo", T.wo, `${ORT}${e.raeume.length ? " · " + esc(e.raeume.join(", ")) : ""}<br>${esc(ADRESSE)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" rel="noopener">${esc(T.karte)}</a>`]);
  if (e.org) details.push(["org", T.veranstalter, esc(e.org)]);
  if (e.typ) details.push(["format", T.format, esc(e.typ)]);
  if (e.sprachen.length) details.push(["sprache", T.sprache, esc(e.sprachen.join(", "))]);

  const hero = e.bild
    ? `<section class="hero mit-foto"><img class="hero-foto" src="${esc(e.bild.gross)}" alt="">${e.logos.length ? `<span class="logo-marke gross">${e.logos.map((l) => `<img src="${esc(l)}" alt="${esc(e.org)}">`).join("")}</span>` : ""}</section>
  <section class="hero-text">`
    : `<section class="hero hero-logo">`;
  const inhalt = `
<main class="veranstaltung" data-ende="${(e.ende || e.start).toISOString()}">
  ${hero}
    <div class="hero-innen">
      ${!e.bild && e.logos.length ? `<div class="hero-logos">${e.logos.map((l) => `<img class="hero-org-logo" src="${esc(l)}" alt="${esc(e.org)}">`).join("")}</div>` : ""}
      ${!e.bild && !e.logos.length && e.org ? `<p class="org-name">${esc(e.org)}</p>` : ""}
      <h1>${esc(e.titel)}</h1>
      ${e.org || e.typ ? `<p class="hero-unter">${esc([e.org, e.typ].filter(Boolean).join(" · "))}</p>` : ""}
      <p class="hero-datum">${esc(lang)}${zeit ? `<br>${esc(zeit)}` : ""}</p>
      ${e.anmeldung ? `<div class="pills mitte"><span class="pill">${esc(T.anmeldung)}</span></div>` : ""}
      ${e.link ? `<a class="knopf" href="${esc(e.link)}" rel="noopener">${esc(knopf)}</a>` : ""}
    </div>
  </section>

  ${e.beschreibung ? `<section class="block text">${absaetze(e.beschreibung)}</section>` : ""}

  <section class="block details">
    <ul>
      ${details.map(([i, l, w]) => `<li>${ICON[i]}<div><b>${esc(l)}</b><span>${w}</span></div></li>`).join("\n      ")}
    </ul>
    <div class="aktionen">
      ${e.link ? `<a class="knopf-zweit" href="${esc(e.link)}" rel="noopener">${esc(knopf)}</a>` : ""}
      <a class="kalender" href="/${e.slug}/termin.ics" download>${esc(T.kalender)}</a>
    </div>
  </section>

</main>`;

  const jsonld = {
    "@context": "https://schema.org", "@type": "Event", name: e.titel,
    startDate: e.start.toISOString(), ...(e.ende ? { endDate: e.ende.toISOString() } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: ORT, address: ADRESSE },
    ...(e.bild ? { image: [BASIS_URL + e.bild.gross] } : {}),
    ...(e.beschreibung ? { description: kurz(e.beschreibung, 300) } : {}),
    ...(e.org ? { organizer: { "@type": "Organization", name: e.org } } : {}),
    inLanguage: "de",
  };
  return seite({ titel: `${e.titel} – KultSchule`, beschreibung: `${f.datum.format(e.start)}${zeit ? ", " + zeit : ""} · KultSchule. ${kurz(e.beschreibung)}`,
    bild: e.bild?.gross, url: `${BASIS_URL}/${e.slug}/`, inhalt, jsonld, zurueck: true, kopfLogo });
}

export function ics(e) {
  const z = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//KultSchule//Programm//DE", "BEGIN:VEVENT",
    `UID:${e.slug}@${BASIS_URL.replace("https://", "")}`, `DTSTAMP:${icsZeit(new Date())}`,
    `DTSTART:${icsZeit(e.start)}`, `DTEND:${icsZeit(e.ende || new Date(e.start.getTime() + 2 * 3600e3))}`,
    `SUMMARY:${z(e.titel)}`, `LOCATION:${z([ORT, ...e.raeume, ADRESSE].join(", "))}`,
    `URL:${BASIS_URL}/${e.slug}/`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
