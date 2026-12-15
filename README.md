# Programm der KultSchule – kultschule.lab-wir.de

Öffentliche Termine aller Träger in der KultSchule (Sewanstraße 43, 10319 Berlin),
automatisch aus der Tabelle **„KultSchule Belegungsplan“**, Blatt **„Termine“**.

## Was erscheint auf der Website
- Nur Zeilen mit **„Öffentlich“ = Ja** und **„Status“ ≠ Abgesagt**, nur kommende Termine (bis 6 Monate voraus).
- Termine mit „Anmeldung“ oder „Nein“ erscheinen nicht.
- Gezeigt werden: Datum, Zeit, Organisation, Raum, Veranstaltung, Typ, Sprache, „Flyer / Link“,
  „Beschreibung“ und „Bild“. **Nie** gezeigt: Ansprechperson, Lärmhinweis, Kalenderlink, Laut?.

## Für die Träger
- **Beschreibung**: kurzer Text (Absätze mit Leerzeile). Ohne Beschreibung zeigt die Seite nur Titel, Logo und Eckdaten.
- **Bild**: Link auf eine Bilddatei im Google Drive (JPG/PNG/WebP, max. 20 MB) oder eine öffentliche https-Adresse.
  Ohne Bild erscheint das Logo des Trägers, ohne Logo der Name.
- **Logos** liegen hier im Ordner `logos/` (siehe `logos/LIESMICH.txt`).

## Technik
- `apps-script/Website_Export.gs` – Kopie des Exports in der Tabelle (Web-App, „Ausführen als: Ich“).
  Die geheime Adresse liegt als Secret `REGISTER_URL` im Repository.
- GitHub Actions baut die Seite stündlich (Minute 37), bei jeder Änderung in `main` und per „Run workflow“.
- Filter als Link: `https://kultschule.lab-wir.de/?org=WIR.DE&raum=A2%201.04`; zum Einbetten `&embed=1`.
- `events.json` – kommende Termine als JSON.
- Lokal testen (Demo-Daten): `npm install && node build.mjs`, Ergebnis in `_site/`.
