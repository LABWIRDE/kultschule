// Liest die öffentlichen Daten der Tabelle „KultSchule Belegungsplan“ über den
// Website-Export (Apps Script in der Tabelle, siehe apps-script/Website_Export.gs).
// Die geheime Adresse liegt als Secret REGISTER_URL bei GitHub.
// Ohne Secret: Demo-Daten aus fixtures/demo.json (nur lokal, nie in GitHub Actions).

import fs from "node:fs";

export function exportUrl(action, extra = "") {
  const basis = process.env.REGISTER_URL;
  if (!basis) return null;
  return `${basis}${basis.includes("?") ? "&" : "?"}action=${action}${extra}`;
}

export async function exportAbrufen(action, extra = "") {
  const url = exportUrl(action, extra);
  for (let versuch = 1; ; versuch++) {
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const daten = await res.json();
      if (daten.fehler) throw new Error(daten.fehler);
      return daten;
    } catch (err) {
      if (versuch >= 3) throw new Error(`Website-Export (${action}) nicht abrufbar: ${err.message}`);
      await new Promise((r) => setTimeout(r, 3000 * versuch));
    }
  }
}

export async function registerLaden(demoDatei) {
  if (!process.env.REGISTER_URL) {
    // In GitHub Actions nie mit Demo-Daten veröffentlichen: lieber Abbruch, die alte Seite bleibt online.
    if (process.env.GITHUB_ACTIONS) throw new Error("Secret REGISTER_URL fehlt – Build abgebrochen, die bisherige Seite bleibt online.");
    console.warn("HINWEIS: REGISTER_URL fehlt – Demo-Daten werden verwendet.");
    const demo = JSON.parse(fs.readFileSync(demoDatei, "utf8"));
    return Array.isArray(demo) ? { termine: demo, logos: [] } : demo;
  }
  return await exportAbrufen("events"); // {termine, logos, organisationen}
}
