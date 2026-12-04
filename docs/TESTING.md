# Prüfung dieser Version

Am 4. Dezember 2026 lokal geprüft, ohne produktive Nutzerdaten oder kostenpflichtige KI-Aufrufe.

## Worker und Datenbank

20 automatisierte Tests mit Node.js 24 und echter SQLite-Ausführung hinter einer kleinen Nachbildung der D1-Schnittstelle bestanden:

- additive, wiederholbare Migration mit Erhalt bestehender Tabellen und Zähler;
- geschützte Bibliothek/Lernstände, erlaubte Origin, Abweisung alter Familienkennwort-Endpunkte;
- einmaliger freigeschalteter Bootstrap, individuelle Anmeldung, Ablauf, Abmeldung und Anmeldebegrenzung;
- serverseitige Schüler-/Eltern-/Lehrer-/Admin-Rechte, keine Rollenerhöhung durch Schüler;
- gesperrte/erneuerte Zugänge und sofort ungültige alte Sitzungen;
- keine Überschreibung bei Migrationskonflikten, Versionsprüfung beim Bearbeiten;
- personenbezogene Trennung, wiederholbare Antwortübertragung, eigene Altlernstände ohne Überschreibung;
- Datenvalidierung, Größenbegrenzung, abgelaufene Prüftickets;
- KI nur nach Prüfung und Bestätigung; vorhandene Lektion erzeugt keinen weiteren Aufruf;
- konservativer Altverbrauch, Tages-/Monatsgrenzen, Periodenwechsel;
- parallele KI-Anfragen derselben Lektion kosten höchstens einen Aufruf;
- Speichern des KI-Ergebnisses vor Rückgabe, keine Bildablage, kein stilles Wiederholen nach Fehler.

## Browser und alter Worker

Isoliertes Chrome-Testprofil mit 390 × 844 Pixeln, lokalem Testserver und simulierten API-Aufrufen:

- Altmodus lädt vorhandene Lektion, prüft Familienzugang am simulierten alten Worker und speichert Karteikarten-Lernstand;
- Admin übernimmt alte Lektion, liest sie zur Bestätigung zurück und bearbeitet sie;
- Schüler sieht keine Erstell-/Bearbeit-/Verwaltungsfunktionen;
- alter lokaler Lernstand und lokale Lektionen bleiben beim Cloud-Lernen unverändert;
- private Offline-Kopie enthält weder Lerntext noch Zugangscode im Klartext;
- vollständiger Offline-Modus: App aus Service-Worker-Cache neu öffnen, mit Code anmelden, Antworten behalten;
- erneute Online-Anmeldung und wiederholtes Synchronisieren zählen Antworten nicht doppelt;
- Wiederherstellung offener Antworten aus vollständiger Sicherung ist ebenfalls wiederholbar;
- zweiter Tab desselben Profils wird gegen konkurrierendes Überschreiben gesperrt;
- keine JavaScript-Laufzeitfehler in diesen Abläufen.

Zusätzlich JavaScript-Syntaxprüfung und `git diff --check`.

## Noch am echten System zu prüfen

Kein Zugriff auf die produktive Cloudflare-Konfiguration; daher kein tatsächliches Worker-/D1-Deployment durchgeführt. SQL-Tests verwenden SQLite, nicht das reale Cloudflare-Laufzeitsystem. Keine echte OpenAI-Anfrage: Modellverfügbarkeit und Bildqualität sind erst nach Bereitstellung zu prüfen.

Der Browsertest ist kein echter Safari-/iOS-Kameratest. Auf einem iPhone nach der Dashboard-Bereitstellung beide Speicherbereiche separat sichern, migrieren und den Flugmodusablauf prüfen. Kein Browser kann Schutz vor Betriebssystem-Löschung lokaler Daten garantieren; die bestätigte Cloud-Synchronisierung und heruntergeladene Sicherungen bleiben deshalb wichtig.
