# Bereitstellung ohne Verlust vorhandener Lektionen

## Ausgangslage und Rekonstruktion

Repository-Basis: `29a3e68` (Version 2.0.1). Der bisherige Worker wurde manuell im Dashboard bereitgestellt und liegt nicht im Repository. Der abrufbare Vorgängerchat enthält nur dessen Status und das Frontend-Protokoll: `/auth`, `/generate`, Bearer-Familienkennwort, `DB`, `OPENAI_API_KEY`, `FAMILY_TOKEN`, Modell `gpt-6-luna`, 5/Tag und 50/Monat. Ein exakter alter Worker-Quelltext und sein Zählerschema waren nicht abrufbar.

`worker/worker.mjs` ist deshalb ein vollständiger, eigenständiger Ersatz auf Grundlage dieser belegten Schnittstellen, keine behauptete identische Wiederherstellung. Es werden ausschließlich neue `lt3_*`-Tabellen angelegt. Bestehende Tabellen bleiben unangetastet.

## Stufe 1: Frontend und Sicherungen

1. Die Dateien dieser Version auf GitHub Pages veröffentlichen. Die vorhandene App bleibt lokal nutzbar; bisheriges Fotografieren über den alten Worker bleibt bis zu dessen Austausch unverändert. Die neue Funktion **Anmelden / Einrichten** benötigt Worker 3.0.
2. Auf dem iPhone die App **zuerst in Safari und dann getrennt über das Homescreen-Symbol** öffnen. In beiden Speicherbereichen **Alle lokalen Daten sichern** wählen und die JSON-Dateien separat in „Dateien“ speichern. Auch alte „Eigene Lektionen exportieren“-Dateien können übernommen werden, enthalten aber keinen Lernstand.
3. Prüfen, dass die Dateien tatsächlich gespeichert wurden. Das Starten eines Downloads allein bestätigt dies nicht. Browserdaten, Website oder Homescreen-App vor der Übernahme nicht löschen.
4. Direkt vor dem Worker-Wechsel im alten KI-Dialog **Zugang und Kontingent prüfen**. Tages- und Monatsverbrauch notieren. Keine KI-Aufträge mehr starten. Nach Möglichkeit laufende Aufträge fertig werden lassen.

## Stufe 2: D1 sichern und additiv erweitern

1. Im Cloudflare-Dashboard den aktuell laufenden Worker-Code lokal sichern oder die bisherige Deployment-Version für einen Rollback notieren.
2. Von der gebundenen D1-Datenbank ein vollständiges Export/Backup erstellen; zusätzlich den Time-Travel-Wiederherstellungspunkt dokumentieren. Keine neue leere Datenbank anstelle der vorhandenen Bindung erzeugen.
3. In der SQL-Konsole **derselben DB** den vollständigen Inhalt von `worker/001-classroom.sql` ausführen. Die Datei enthält ausschließlich neue Tabellen/Indizes und einen konservativen Zählereintrag. Wiederholtes Ausführen löscht nichts und setzt keine Zähler zurück.
4. Kontrolle:

```sql
SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'lt3_%';
SELECT * FROM lt3_quota;
```

### Bisherigen Verbrauch erhalten

Weil das alte Zählerschema unbekannt ist, setzt die Migration **nur für den aktuellen Monat** 50/50 und für den aktuellen Tag 5/5. Dadurch kann das Update kein zusätzliches KI-Budget freischalten. Ohne weitere Handlung ist KI bis zum nächsten UTC-Monat gesperrt; Lernen, Nutzerverwaltung und Migration funktionieren trotzdem.

Nur wenn die alten Zahlen **direkt vor dem Wechsel nachweislich vollständig** ermittelt wurden und keine alten Aufträge mehr laufen, kann der Betreiber die Zähler auf diese Werte setzen. Beispiel: alter bestätigter Verbrauch 2 heute / 17 im Monat (Zahlen ersetzen, nicht blind übernehmen):

```sql
UPDATE lt3_quota
SET monthly=17, daily=2, day=strftime('%Y-%m-%d','now')
WHERE month=strftime('%Y-%m','now');
```

Der neue Worker verwendet UTC. Ist die alte Periodenabgrenzung unbekannt, die konservative Sperre stehen lassen. Nach einem Rollback auf den alten Worker und erneutem Upgrade muss auch dessen zwischenzeitlicher Verbrauch berücksichtigt werden; keine alten niedrigeren Zähler zurückspielen.

## Stufe 3: Worker im Dashboard austauschen

1. Den bestehenden Worker `latein-trainer-api` öffnen → Code bearbeiten.
2. Den vollständigen Inhalt von `worker/worker.mjs` als ES-Modul einsetzen und bereitstellen. Keine anderen Bibliotheken oder Bundler nötig.
3. Existierende Bindungen/Secrets beibehalten:
   - D1-Bindung **DB** auf die bisherige Datenbank.
   - Secret **OPENAI_API_KEY**.
   - Secret **FAMILY_TOKEN** nur zur einmaligen Admin-Einrichtung.
4. Für die Einrichtung vorübergehend die Textvariable **BOOTSTRAP_ENABLED** mit Wert `true` setzen. Standardmäßig ist die Einrichtung gesperrt. Das Familienkennwort ist danach kein Nutzer- oder KI-Zugang mehr. Vor dem Öffnen dieses Fensters muss FAMILY_TOKEN ausschließlich verantwortlichen Erwachsenen bekannt sein. Wurde es bisher mit Kindern oder anderen Personen geteilt, im Dashboard zuerst durch ein neues zufälliges Geheimnis ersetzen und dieses nicht weitergeben. Erst dann BOOTSTRAP_ENABLED aktivieren. Ein kurzes Einrichtungsfenster allein schützt nicht vor Personen, die das Kennwort kennen.
5. Optional **OPENAI_MODEL** auf das bereits funktionierende bildfähige Modell setzen. Ohne Variable verwendet der Ersatzworker `gpt-6-luna`, wie im Vorgängerchat dokumentiert. Die Verfügbarkeit dieses Modells für das konkrete Konto wurde nicht live getestet.
6. Die zugelassene Web-Origin ist `https://davidmainka-prog.github.io`. Bei einer späteren eigenen Domain die Konstante `ORIGIN` anpassen. CORS ist eine Browserregel; alle privaten Endpunkte prüfen zusätzlich serverseitige Sitzungen und Rollen.
7. In Observability/Logpush keine Request-Bodies, Authorization-Header oder Bilddaten protokollieren. Der Worker selbst loggt weder Inhalte noch Codes noch Bilder.
8. `https://latein-trainer-api.david-mainka.workers.dev/v3/capabilities` muss `{ "version": 3, "classroom": true }` liefern. `/v3/lessons` ohne Anmeldung muss 401 liefern.

Die alten `/auth`-/`/generate`-Wege geben nach dem Austausch bewusst 426 mit einem Aktualisierungshinweis zurück. Einen Familienkennwort-Zugang zur KI dauerhaft parallel offen zu halten würde die Rollenrechte umgehen. Alte App-Versionen können weiter lokal lernen; für neue KI-Lektionen die App aktualisieren und ein Nutzerprofil verwenden.

## Stufe 4: Einmalig Admin und Schüler anlegen

1. Neue App öffnen → **Anmelden / Einrichten** → Pseudonym, z. B. `eltern-admin`, eingeben.
2. **Ersten Admin einrichten** ausklappen, vorhandenes Familienkennwort im eigenen Browser eingeben, Einrichtung auslösen. Keine Secrets an ChatGPT oder Dritte senden.
3. Den ausgegebenen 64-stelligen Zugangscode sofort im Passwortmanager sichern. Der Server speichert nur dessen Hash; der Code wird einmal angezeigt.
4. **BOOTSTRAP_ENABLED** im Dashboard wieder entfernen oder auf `false` setzen. Der Worker verhindert unabhängig davon weitere Erst-Admins, sobald ein Nutzer existiert.
5. Mit Pseudonym und neuem Code anmelden. Unter **Klasse → Nutzer verwalten** individuelle Profile anlegen. Schüler erhalten die Rolle **Schüler**, nie das Familienkennwort und keinen Erwachsenencode.
6. Nur der Admin kann weitere Admins, Lehrkräfte oder Eltern anlegen. Lehrkräfte/Eltern können Schüler anlegen und deren Code zurücksetzen/sperren.

## Stufe 5: Safari/PWA-Daten übernehmen

1. Als Erwachsener in dem Browser anmelden, der die alten Lektionen enthält.
2. **Klasse → Vorhandene Lektionen übernehmen**. Die zusätzliche Sicherung speichern.
3. Je Lektion eine eindeutige Bezeichnung aus **Buch · Ausgabe · Lektionsnummer** eintragen, auf allen Geräten gleich. Zentral sichern. Die App liest die gespeicherte Lektion zurück und bestätigt Inhalt/Titel/Karten. Erst danach gilt sie als bestätigt.
4. Keine lokale Lektion wird gelöscht. Eine bereits vergebene ID oder Buchbezeichnung führt zu einem Konflikthinweis; die vorhandene Cloud-Fassung wird nicht überschrieben. Abweichende Fassungen zunächst anhand der Sicherung vergleichen und die Cloud-Fassung bewusst bearbeiten. Nicht durch eine neue KI-Anfrage ersetzen.
5. Auf dem anderen Speicherbereich (Homescreen-App bzw. Safari) denselben Ablauf durchführen oder dort **Klasse → Safari-/PWA-Sicherung öffnen** verwenden. Das funktioniert auch geräteübergreifend mit der gesicherten Datei.
6. Der alte Lernstand gehört nicht automatisch dem Admin. Im **richtigen Schülerprofil** „Eigenen alten Lernstand übernehmen“ wählen oder dessen vollständige Safari-Sicherung öffnen. Bestehende Cloud-Werte werden nicht überschrieben; abweichende alte Werte verbleiben in der Sicherung. Lektionen und Karten behalten ihre IDs, damit der Lernstand zugeordnet bleibt.
7. Auf dem zweiten Gerät mit demselben Schülerprofil anmelden und synchronisieren. Danach im Flugmodus lernen, App erneut öffnen, offline mit demselben Code anmelden; anschließend online neu anmelden/synchronisieren.

## Betrieb und Wiederherstellung

- Eine private Klasse je Worker/D1-Installation. Keine Mandanten-/Schulverwaltung; für andere unabhängige Klassen getrennte Installation verwenden.
- Zugangscodes sind zufällige 256-Bit-Geheimnisse. Sitzungstokens bestehen nur im Arbeitsspeicher und laufen nach 12 Stunden ab. Nach einem Neustart erneut anmelden; der Passwortmanager kann helfen.
- Offline-Kopien sind mit AES-GCM unter einem aus dem zufälligen Code abgeleiteten Schlüssel verschlüsselt. Profile können nicht gleichzeitig in mehreren Tabs desselben Browsers schreiben. Unterschiedliche Geräte synchronisieren unabhängig.
- Abmelden entfernt den aktiven Zugang aus dem Arbeitsspeicher. Verschlüsselte Offline-Daten bleiben zur Wiederherstellung erhalten. Einen geteilten Computer trotzdem mit einem eigenen Betriebssystemkonto nutzen.
- Keine Fotoablage in D1, Cache oder localStorage. KI-Ergebnisse werden vor der Antwort zentral gespeichert; falls die Verbindung abbricht, Bibliothek synchronisieren. KI-Ergebnisse sind unmittelbar sichtbar und müssen von Erwachsenen fachlich geprüft/bearbeitet werden.
- Ein fehlgeschlagener/unklarer KI-Auftrag bleibt gesperrt, statt beim nächsten Klick erneut Kosten auszulösen. Im Dashboard prüfen:

```sql
SELECT book_key,status,created_at,lesson_id FROM lt3_jobs ORDER BY created_at DESC;
```

  Nur nach Prüfung und wenn sicher kein Auftrag mehr läuft: einen konkreten fehlgeschlagenen Eintrag entfernen. Die Verbrauchszähler **nicht** zurücksetzen:

```sql
DELETE FROM lt3_jobs WHERE book_key='hier den konkreten schlüssel einsetzen' AND status='failed';
```

  Bei `pending` nach Worker-Abbruch erst nach mindestens fünf Minuten prüfen, ob eine Lektion existiert und kein Worker-Aufruf mehr läuft. Dann den konkreten verwaisten Auftrag gezielt im Dashboard bereinigen. Kein automatischer Wiederholungsversuch.
- Bei Sperrung/Codewechsel werden alle Online-Sitzungen dieses Nutzers ungültig. Bereits heruntergeladene Offline-Kopien lassen sich nicht aus der Ferne widerrufen. Vor Codewechsel ungesendete Antworten mit dem alten Code synchronisieren oder sichern. Die App bietet bei nicht entschlüsselbarer Kopie eine Sicherung vor einem neuen Login an; der alte Code ist zum späteren Entschlüsseln nötig.
- Vollständige Sicherungen eines angemeldeten Profils enthalten auch entschlüsselte Lerninhalte und Lernstand. Privat aufbewahren und nach erfolgreicher Wiederherstellung passend löschen.
- Bestehender Admin-Code verloren: Zweiten Admin verwenden oder im Dashboard durch einen berechtigten Betreiber einen neuen zufälligen Code erzeugen und nur dessen SHA-256-Hash für dieses Profil setzen; zugehörige Sitzungen löschen. Erst-Admin-Einrichtung nicht durch Löschen von Tabellen wieder öffnen.

## Rollback

Frontend und Worker getrennt zurückrollen. Vor jedem Rollback D1 und Browserdaten sichern. Alte Tabellen bleiben vorhanden; neue `lt3_*`-Tabellen nicht löschen. Der alte Worker kann keine neuen Cloud-Profile/Cloud-Lektionen lesen. Die neue App besitzt weiterhin ihre bisherigen lokalen Originaldaten und die verschlüsselten Offline-Kopien. Kein automatisches Kopieren privater Cloud-Lektionen in den ungeschützten Altmodus. Beim erneuten Upgrade alte und neue KI-Verbrauchszahlen abgleichen bzw. konservativ sperren.

## Technische Quellen

- [Cloudflare D1: atomare Batch-Transaktionen](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Cloudflare Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
- [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
