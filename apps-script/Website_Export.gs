/**
 * Website-Export für kultschule.lab-wir.de
 * ----------------------------------------
 * Liegt in der Tabelle „KultSchule Belegungsplan“ (Erweiterungen → Apps Script) als eigene Datei.
 * Der übrige Code der Tabelle (Kalender, Sortierung, Prüfungen) wird nicht verändert.
 * Veröffentlicht als Web-App („Ausführen als: Ich“, „Zugriff: Jeder“). Adresse + Token sind geheim
 * und liegen NUR als Secret REGISTER_URL im GitHub-Repository LABWIRDE/kultschule.
 *
 * Ausgegeben werden NUR:
 *  - Zeilen aus „Termine“ mit „Öffentlich“ = Ja oder Anmeldung, „Status“ nicht „Abgesagt“, Datum ab heute
 *  - NUR die Spalten aus OEFFENTLICHE_SPALTEN (nie Ansprechperson, Lärmhinweis, Kalenderlink …)
 *  - Bilder, die in „Flyer / Link“ (oder „Bild“) dieser Zeilen verlinkt sind, und die Logos aus KS_LOGO_ORDNER
 *  - die Namen aus dem Blatt „Organisationen“ (nur Spalte A), damit die Website Logos zuordnen kann
 *
 *  ?token=…&action=events          → JSON {termine:[…]}
 *  ?token=…&action=bild&id=<Datei> → JSON {mime, data(base64)} eines erlaubten Bildes
 */

const KS_BLATT = 'Termine';
const KS_OEFFENTLICHE_SPALTEN = [
  'Datum', 'Beginn', 'Ende', 'Organisation', 'Raum', 'Veranstaltung', 'Typ', 'Öffentlich', 'Status',
  'Sprache', 'Flyer / Link', 'Beschreibung',
];
const KS_BILD_MIME = /^image\/(jpeg|png|webp)$/;
const KS_MAX_BYTES = 20 * 1024 * 1024;
const KS_TOKEN_KEY = 'WEBSITE_TOKEN';
const KS_LOGO_ORDNER = '1t5JIcKKJErSsuyVYL42hm_73RQ-x7P1e'; // Ordner „Logos“ (Logos der Träger und der KultSchule)
const KS_ORG_BLATT = 'Organisationen';

function doGet(e) {
  const p = (e && e.parameter) || {};
  const token = PropertiesService.getScriptProperties().getProperty(KS_TOKEN_KEY);
  if (!token || p.token !== token) return ksJson_({ fehler: 'nicht erlaubt' });
  if (p.action === 'events') return ksJson_(ksTermine_());
  if (p.action === 'bild') return ksJson_(ksBild_(p.id));
  return ksJson_({ fehler: 'unbekannte Aktion' });
}

function ksJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ksTermine_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(KS_BLATT);
  const werte = sh.getDataRange().getDisplayValues();
  const roh = sh.getDataRange().getValues();
  const kopf = werte[0].map((s) => String(s).trim());
  const idx = (k) => kopf.indexOf(k);
  const iDatum = idx('Datum'), iPub = idx('Öffentlich'), iStatus = idx('Status');
  const iBild = idx('Bild') >= 0 ? idx('Bild') : idx('Flyer / Link');
  const tz = Session.getScriptTimeZone();
  const heute = new Date(); heute.setHours(0, 0, 0, 0);

  const termine = [], erlaubt = {};
  for (let r = 1; r < werte.length; r++) {
    const z = werte[r];
    const pub = String(z[iPub] || '').trim().toLowerCase();
    if (pub !== 'ja' && pub.indexOf('anmeld') !== 0) continue; // „Nein“ bleibt intern
    if (String(z[iStatus] || '').trim().toLowerCase().indexOf('abgesagt') === 0) continue;
    const d = roh[r][iDatum];
    if (!(d instanceof Date) || d < heute) continue;

    const t = {};
    for (const k of KS_OEFFENTLICHE_SPALTEN) { const i = idx(k); if (i >= 0) t[k] = String(z[i] || '').trim(); }
    t['Datum'] = Utilities.formatDate(d, tz, 'dd.MM.yyyy');
    for (const k of ['Beginn', 'Ende']) {
      const i = idx(k), v = i >= 0 ? roh[r][i] : '';
      if (v instanceof Date) t[k] = Utilities.formatDate(v, tz, 'HH:mm');
    }
    if (iBild >= 0) {
      const link = String(sh.getRange(r + 1, iBild + 1).getRichTextValue().getLinkUrl() || z[iBild] || '').trim();
      t._bild = ksBildQuelle_(link, erlaubt);
    }
    termine.push(t);
  }
  const logos = ksLogos_(erlaubt);
  ksSpeichereErlaubt_(erlaubt);
  return { aktualisiert: new Date().toISOString(), termine: termine, logos: logos, organisationen: ksOrganisationen_() };
}

function ksLogos_(erlaubt) {
  const liste = [];
  try {
    const it = DriveApp.getFolderById(KS_LOGO_ORDNER).getFiles();
    while (it.hasNext()) {
      const f = it.next();
      if (!KS_BILD_MIME.test(f.getMimeType()) || f.getSize() > KS_MAX_BYTES) continue;
      erlaubt[f.getId()] = 1;
      liste.push({ driveId: f.getId(), name: f.getName(), geaendert: f.getLastUpdated().toISOString() });
    }
  } catch (err) {
    liste.push({ fehler: 'Logo-Ordner nicht lesbar' });
  }
  return liste;
}

function ksOrganisationen_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(KS_ORG_BLATT);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map((z) => String(z[0]).trim()).filter(String);
}

function ksBildQuelle_(link, erlaubt) {
  if (!link) return null;
  const m = link.match(/\/d\/([\w-]{20,})/) || link.match(/[?&]id=([\w-]{20,})/);
  // andere Adressen nur, wenn sie direkt auf ein Bild zeigen (sonst ist es ein normaler Link, kein Bild)
  if (!m) return /^https:\/\/\S+\.(jpe?g|png|webp)(\?.*)?$/i.test(link) ? { url: link } : null;
  try {
    const f = DriveApp.getFileById(m[1]);
    const pdf = f.getMimeType() === 'application/pdf';
    if (!pdf && !KS_BILD_MIME.test(f.getMimeType())) return { fehler: 'Flyer/Bild muss JPG, PNG, WebP oder PDF sein' };
    if (f.getSize() > KS_MAX_BYTES) return { fehler: 'Bild ist größer als 20 MB' };
    erlaubt[f.getId()] = 1;
    return { driveId: f.getId(), geaendert: f.getLastUpdated().toISOString(), pdf: pdf };
  } catch (err) {
    return { fehler: 'Flyer/Bild auf dem Drive nicht lesbar (Freigabe?)' };
  }
}

function ksSpeichereErlaubt_(erlaubt) {
  CacheService.getScriptCache().put('ks_erlaubt', Object.keys(erlaubt).join(','), 6 * 3600);
}

function ksIstErlaubt_(id) {
  return (',' + (CacheService.getScriptCache().get('ks_erlaubt') || '') + ',').indexOf(',' + id + ',') >= 0;
}

function ksBild_(id) {
  if (!id || !/^[\w-]{20,}$/.test(id)) return { fehler: 'ungültige ID' };
  if (!ksIstErlaubt_(id)) { ksTermine_(); if (!ksIstErlaubt_(id)) return { fehler: 'nicht erlaubt' }; }
  const f = DriveApp.getFileById(id);
  const blob = f.getMimeType() === 'application/pdf' ? f.getThumbnail() : f.getBlob();
  if (!blob) return { fehler: 'kein Vorschaubild' };
  return { mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/** Adresse der veröffentlichten Web-App. In der Tabelle steht hier die echte /exec-Adresse. */
const KS_WEBAPP_URL = 'https://script.google.com/macros/s/<ID der Bereitstellung>/exec';

/** Einmalig ausführen: neues geheimes Token (das alte wird ungültig), Zeile für GitHub im Protokoll. */
function websiteTokenErzeugen() {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(KS_TOKEN_KEY, token);
  websiteGithubZeile();
}

/** Zeigt die ganze Adresse für das GitHub-Secret REGISTER_URL (geheim halten!). */
function websiteGithubZeile() {
  const token = PropertiesService.getScriptProperties().getProperty(KS_TOKEN_KEY);
  console.log('Für GitHub-Secret REGISTER_URL:\n' + KS_WEBAPP_URL + '?token=' + token);
}

/** Test im Editor: wie viele Termine würden auf der Website erscheinen? */
function websiteExportTesten() {
  const d = ksTermine_();
  console.log(d.termine.length + ' öffentliche Termine, davon mit Bild/Flyer: ' + d.termine.filter((t) => t._bild && !t._bild.fehler).length);
  console.log('Logos: ' + d.logos.map((l) => l.name).join(' | '));
  console.log('Organisationen: ' + d.organisationen.join(' | '));
  console.log('Träger der Termine: ' + Array.from(new Set(d.termine.map((t) => t['Organisation']))).join(' | '));
  d.termine.filter((t) => t._bild && t._bild.fehler).forEach((t) => console.log(t['Datum'] + ' ' + t['Veranstaltung'] + ': ' + t._bild.fehler));
}
