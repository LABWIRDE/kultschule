// Datum/Uhrzeit aus dem Register („18.12.2026", „19:00") → Date in Europe/Berlin.

const TZ = "Europe/Berlin";

function offsetMinuten(utcMs) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const alsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return (alsUtc - utcMs) / 60000;
}

export function berlin(datum, uhrzeit) {
  const m = String(datum || "").trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (!m) return null;
  let [, d, mo, y] = m.map(Number);
  if (y < 100) y += 2000;
  const t = String(uhrzeit || "").trim().match(/^(\d{1,2})[:.](\d{2})/);
  const h = t ? +t[1] : 0, mi = t ? +t[2] : 0;
  const naiv = Date.UTC(y, mo - 1, d, h, mi);
  let utc = naiv - offsetMinuten(naiv) * 60000;
  utc = naiv - offsetMinuten(utc) * 60000; // um Sommerzeitwechsel korrigieren
  return new Date(utc);
}

export function formate(locale) {
  const tz = { timeZone: TZ };
  return {
    wochentag: new Intl.DateTimeFormat(locale, { ...tz, weekday: "long" }),
    wochentagKurz: new Intl.DateTimeFormat(locale, { ...tz, weekday: "short" }),
    datum: new Intl.DateTimeFormat("de-DE", { ...tz, day: "2-digit", month: "2-digit", year: "2-digit" }),
    tagMonat: new Intl.DateTimeFormat(locale, { ...tz, day: "numeric", month: "long" }),
    tag: new Intl.DateTimeFormat("de-DE", { ...tz, day: "2-digit" }),
    monatKurz: new Intl.DateTimeFormat(locale, { ...tz, month: "short" }),
    zeit: new Intl.DateTimeFormat("de-DE", { ...tz, hour: "2-digit", minute: "2-digit" }),
    jahr: new Intl.DateTimeFormat("de-DE", { ...tz, year: "numeric" }),
  };
}

export const gross = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// UTC-Zeitstempel für iCal (20261218T180000Z)
export const icsZeit = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
