// Bild aus der Spalte „Bild“: Google-Drive-Datei (über den Website-Export) oder öffentliche https-Adresse.
// Wird verkleinert (WebP 800/1600 px) und unter /img/ abgelegt; Ergebnisse liegen in .cache/bilder.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { exportAbrufen } from "./quelle.mjs";

const BREITEN = [800, 1600];
let sharp = null;
async function sharpLaden() {
  if (sharp === null) { try { sharp = (await import("sharp")).default; } catch { sharp = false; } }
  return sharp;
}

// quelle: { driveId } oder { url }
export async function bildFuer(quelle, { cacheDir, siteDir }) {
  if (!quelle) return null;
  const roh_id = quelle.driveId ? "d-" + quelle.driveId + "-" + (quelle.geaendert || "") : "u-" + quelle.url;
  const schluessel = crypto.createHash("sha1").update(roh_id).digest("hex").slice(0, 20);
  const namen = BREITEN.map((w) => `${schluessel}-${w}.webp`);
  fs.mkdirSync(cacheDir, { recursive: true });
  const out = path.join(siteDir, "img");
  fs.mkdirSync(out, { recursive: true });
  if (!namen.every((n) => fs.existsSync(path.join(cacheDir, n)))) {
    const s = await sharpLaden();
    if (!s) throw new Error("sharp fehlt");
    let roh;
    if (quelle.driveId) {
      const { data } = await exportAbrufen("bild", "&id=" + encodeURIComponent(quelle.driveId));
      roh = Buffer.from(data, "base64");
    } else {
      const res = await fetch(quelle.url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      roh = Buffer.from(await res.arrayBuffer());
    }
    for (const [i, w] of BREITEN.entries()) {
      await s(roh).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 })
        .toFile(path.join(cacheDir, namen[i]));
    }
  }
  for (const n of namen) fs.copyFileSync(path.join(cacheDir, n), path.join(out, n));
  return { klein: `/img/${namen[0]}`, gross: `/img/${namen[1]}` };
}
