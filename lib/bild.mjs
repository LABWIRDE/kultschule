// Bilder vom Website-Export (Google Drive) oder von einer öffentlichen https-Adresse.
// Fotos/Flyer → WebP 800/1600 px, Logos → PNG (weißer Rand abgeschnitten). Ergebnisse liegen in .cache/bilder.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { exportAbrufen } from "./quelle.mjs";

let sharp = null;
async function sharpLaden() {
  if (sharp === null) { try { sharp = (await import("sharp")).default; } catch { sharp = false; } }
  return sharp;
}

async function rohdaten(quelle) {
  if (quelle.driveId) {
    const d = await exportAbrufen("bild", "&id=" + encodeURIComponent(quelle.driveId));
    return Buffer.from(d.data, "base64");
  }
  if (quelle.pfad) return fs.readFileSync(quelle.pfad); // nur Demo/lokal
  const res = await fetch(quelle.url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return Buffer.from(await res.arrayBuffer());
}

// quelle: { driveId, geaendert } oder { url }; art: "foto" | "logo"
export async function bildFuer(quelle, { cacheDir, siteDir, art = "foto" }) {
  if (!quelle || quelle.fehler) return null;
  const logo = art === "logo";
  const breiten = logo ? [600] : [800, 1600];
  const id = (quelle.driveId ? "d-" + quelle.driveId + "-" + (quelle.geaendert || "") : "u-" + (quelle.url || quelle.pfad)) + "-" + art;
  const schluessel = crypto.createHash("sha1").update(id).digest("hex").slice(0, 20);
  const namen = breiten.map((w) => `${schluessel}-${w}.${logo ? "png" : "webp"}`);
  fs.mkdirSync(cacheDir, { recursive: true });
  const out = path.join(siteDir, "img");
  fs.mkdirSync(out, { recursive: true });
  if (!namen.every((n) => fs.existsSync(path.join(cacheDir, n)))) {
    const s = await sharpLaden();
    if (!s) throw new Error("sharp fehlt");
    const roh = await rohdaten(quelle);
    for (const [i, w] of breiten.entries()) {
      let b = s(roh).rotate();
      if (logo) b = b.trim({ threshold: 12 }).resize({ width: w, height: 300, fit: "inside", withoutEnlargement: true }).png();
      else b = b.resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 });
      await b.toFile(path.join(cacheDir, namen[i]));
    }
  }
  for (const n of namen) fs.copyFileSync(path.join(cacheDir, n), path.join(out, n));
  return { klein: `/img/${namen[0]}`, gross: `/img/${namen[namen.length - 1]}` };
}

// Logo-Datei für einen Träger finden: erst logos.json, dann ähnlicher Dateiname
const kompakt = (s = "") => String(s).toLowerCase()
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const dateiKern = (name) => kompakt(name.replace(/\.[a-z]+$/i, "")
  .replace(/\b(logo|klein|jpg|png|fin|positiv|negativ|de)\b/gi, " ").replace(/[\d().]+/g, " "));

// Ergebnis: Liste von Dateien (ein Träger kann mehrere Logos haben, z. B. PAD + STK)
export function logoDatei(org, dateien, zuordnung) {
  if (!org) return [];
  const fest = zuordnung[org];
  if (fest) return [].concat(fest).map((n) => dateien.find((d) => d.name === n)).filter(Boolean);
  const o = kompakt(org);
  const passend = dateien.filter((d) => { const k = dateiKern(d.name); return k.length >= 4 && (o.includes(k) || k.includes(o)); })
    .sort((a, b) => a.name.localeCompare(b.name));
  return passend.slice(0, 1);
}
