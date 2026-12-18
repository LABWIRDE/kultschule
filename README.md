# Programm der KultSchule – kultschule.lab-wir.de

Öffentliche Termine aller Träger in der KultSchule (Sewanstraße 43, 10319 Berlin),
automatisch aus der Tabelle **„KultSchule Belegungsplan“**, Blatt **„Termine“**.

## Was erscheint auf der Website
- Zeilen mit **„Öffentlich“ = Ja** oder **Anmeldung** und **„Status“ ≠ Abgesagt**, nur kommende Termine (bis 6 Monate voraus).
- „Anmeldung“ erscheint mit dem Schlagwort **„Anmeldung“** (wie Art und Sprache); ein Link in „Flyer / Link“ (kein Bild) wird zum Knopf „Jetzt anmelden“.
- Termine mit „Nein“ erscheinen nicht.
- Gezeigt werden: Datum, Zeit, Organisation, Raum, Veranstaltung, Typ, Sprache, „Flyer / Link“,
  „Beschreibung“ und „Bild“. **Nie** gezeigt: Ansprechperson, Lärmhinweis, Kalenderlink, Laut?.

## Bilder und Logos
- **Flyer / Link**: Link auf eine Datei im Google Drive (JPG/PNG/WebP oder PDF, max. 20 MB) → erscheint als Bild,
  mit dem Logo des Trägers oben rechts. Andere Links (Webseiten) erscheinen nur als Knopf „Flyer / mehr Infos“.
- Ohne Flyer/Bild zeigt die Karte nur das **Logo** des Trägers (ohne Logo: den Namen).
- **Logos** liegen im Drive-Ordner „Logos“ (ID in `apps-script/Website_Export.gs`, `KS_LOGO_ORDNER`).
  Zuordnung Träger → Datei in `logos.json`; fehlt ein Eintrag, wird ein ähnlicher Dateiname gesucht.
  Das Logo der KultSchule (Kopf der Seite) ist der Eintrag „KultSchule“.
- Optional später: Spalten „Beschreibung“ und „Bild“ im Blatt „Termine“ (dafür muss `Code.gs` die Spalten kennen,
  sonst werden sie beim nächtlichen Sortieren nicht mitverschoben und nach 30 Minuten gesperrt).

## Info-Bildschirm im Eingang
- Am Bildschirm `https://kultschule.lab-wir.de/?kiosk=1` öffnen (am besten als Startseite des Browsers). Der Modus gilt nur in diesem Tab; normale Besucher sehen immer alle Termine.
- Es werden so viele Termine gezeigt, wie auf den Bildschirm passen – immer mindestens die erste Reihe und alle Termine des nächsten Tages.
  Der Knopf „Weitere Termine anzeigen“ blendet den Rest ein.
- Nach 60 Sekunden ohne Berührung: zurück zum Anfang (auch von einer Terminseite); die Seite lädt sich alle 5 Minuten neu.

## Technik
- `apps-script/Website_Export.gs` – Kopie des Exports in der Tabelle (Web-App, „Ausführen als: Ich“).
  Die geheime Adresse liegt als Secret `REGISTER_URL` im Repository.
- GitHub Actions liest die Tabelle alle 5 Minuten und veröffentlicht nur, wenn sich etwas geändert hat; außerdem bei jeder Änderung in `main` und per „Run workflow“. (GitHub startet geplante Läufe manchmal einige Minuten verspätet.)
- Filter nach Träger als Link: `https://kultschule.lab-wir.de/?org=WIR.DE`; zum Einbetten `&embed=1`.
- `events.json` – kommende Termine als JSON.
- Lokal testen (Demo-Daten): `npm install && node build.mjs`, Ergebnis in `_site/`.
