# Aktueller Stand: 3.1

[Aktuelle Bereitstellung und Passwortanmeldung](docs/UPGRADE-3.1.md). Diese Anleitung ersetzt die bisherigen Schritte zur dauerhaften Zugangscode-Anmeldung.

# Latein Trainer 3.0 / kompatibler Übergang 2.1

Installierbare Latein-Lernapp mit optionaler privater Klassenbibliothek. Die bisherige lokale App und ihr alter Worker funktionieren weiter, bis der neue Worker bewusst bereitgestellt wird.

- Private gemeinsame Lektionen in der **bereits vorhandenen D1-Datenbank**; eine Klasse je Installation.
- Pseudonyme und individuelle zufällige Zugangscodes, keine E-Mail-Adressen oder echten Namen erforderlich.
- Admins können alle Rollen anlegen. Lehrkräfte/Eltern können Schüler anlegen und Lektionen erstellen/bearbeiten. Schüler lesen gemeinsame Lektionen und synchronisieren ausschließlich ihren eigenen Lernstand.
- Verschlüsselte Offline-Kopie je Profil. Antworten werden mit eindeutigen IDs synchronisiert; Wiederholung einer Übertragung zählt nicht doppelt.
- Nicht destruktive Übernahme alter Safari-/PWA-Daten mit Sicherung und bestätigtem Zurücklesen.
- KI erst nach Bibliotheksprüfung und bewusster Erwachsenenaktion; maximal 5 Aufrufe/UTC-Tag und 50/UTC-Monat für die gesamte Installation.

**Bereitstellung:** [Dashboard-Anleitung](docs/DEPLOYMENT.md). Vollständiger [Worker](worker/worker.mjs) und [additive SQL-Migration](worker/001-classroom.sql). Keine Secrets im Repository.

**Vor Klassennutzung:** [Datenschutz, Zugänge und Löschung](docs/PRIVACY.md).

## Tests

Node.js ab 22.13 (mit `node:sqlite`):

```sh
npm test
```

Browserprüfung mit Playwright in einem isolierten Testprofil:

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

Optional: `CHROME_PATH` auf einen installierten Chrome setzen; `PLAYWRIGHT_MODULE` kann den absoluten Modulpfad einer vorhandenen Playwright-Installation angeben. Der Test nutzt einen lokalen Server, eine SQLite-D1-Nachbildung und simulierte API-Antworten. Keine echten KI-Aufrufe, keine produktiven Daten.

Die lokalen Tests ersetzen den abschließenden Funktionstest mit dem tatsächlich bereitgestellten Cloudflare-Worker und einem echten iPhone nicht. [Testumfang und Grenzen](docs/TESTING.md).
