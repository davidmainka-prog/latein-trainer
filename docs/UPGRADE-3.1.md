# Version 3.1 – Aktivierung, Passwort und Betreiber-Wiederherstellung

Die Rollen Admin, Lehrkraft, Eltern und Schüler bleiben erhalten. Nur die Anmeldung wird geändert. Die alte einzelne Browserlektion muss nicht übernommen werden. Neu erzeugte Lektionen werden weiterhin vor der Antwort des Workers in D1 gespeichert.

## Bereitstellung

1. Bestehende D1-Datenbank sichern und aktive Worker-Version als Rückkehrpunkt notieren. Aktuell beobachtet: Worker 2.0, Version e06b2f5d.
2. In derselben D1-Datenbank zuerst `worker/001-classroom.sql`, anschließend `worker/002-passwords.sql` ausführen. Beide Migrationen sind additiv und wiederholbar. Keine vorhandenen Tabellen löschen.
3. Im Worker einen neuen geheimen Wert `AUTH_PEPPER` einrichten: 32 zufällige Bytes als 64 kleine Hexadezimalzeichen. Diesen Wert dauerhaft sicher verwahren und nicht nachträglich beliebig ändern, sonst funktionieren bestehende Passwortprüfungen nicht mehr. Nicht ins Repository oder in einen Chat kopieren.
4. Für den technischen Wiederherstellungszugang einen anderen zufälligen geheimen Wert `RECOVERY_TOKEN` desselben Formats einrichten. Nur der Betreiber erhält diesen Wert. `RECOVERY_ENABLED` bleibt normalerweise `false` oder fehlt vollständig.
5. Vorhandene `DB`, `OPENAI_API_KEY` und `FAMILY_TOKEN` beibehalten. Das Familienkennwort muss für die einmalige Einrichtung ausschließlich dem Betreiber bekannt sein; zuvor geteilte Werte vorher erneuern.
6. Den vollständigen Worker aus `worker/worker.mjs` bereitstellen. Das Frontend muss `cloud.js` und `sw.js` dieser Version verwenden. `/v3/capabilities` liefert zusätzlich `auth: "password-v1"`.
7. Zur ersten Einrichtung kurz `BOOTSTRAP_ENABLED=true` setzen. Ersten Admin anlegen, den ausgegebenen Aktivierungscode einlösen und ein eigenes Passwort wählen. Danach `BOOTSTRAP_ENABLED` wieder entfernen oder auf `false` setzen.
8. Der Admin kann weitere Rollen anlegen. Neue Nutzer erhalten einen einmaligen Aktivierungscode, der sieben Tage gültig ist. Jeder legt sein eigenes Passwort mit 15–128 Zeichen fest. Mehrere gut merkbare Wörter sind geeignet; keine echten Namen erforderlich.
9. Alte KI-Zähler vor dem Wechsel prüfen. Migration 001 sperrt unbekannten Altverbrauch konservativ für den laufenden Monat. Die Hinweise in DEPLOYMENT.md zur bestätigten Übernahme der Zähler gelten weiterhin.

Falls Version 3.0 schon genutzt wurde: Bestehende Zugangscodes werden durch Migration 002 für sieben Tage zu einmaligen Aktivierungscodes. Alte Sitzungen gelten nicht mehr. Bestehende Lektionen und Lernstände bleiben erhalten. Bereits vorhandene verschlüsselte 3.0-Browserkopien werden nicht gelöscht; ungesendete Antworten vor dem Upgrade synchronisieren. Die aktuelle Familie benötigt keine Übernahme ihrer alten einzelnen Lektion.

## Passwortwechsel und Offline-Betrieb

Online-Anmeldung mit Pseudonym und Passwort. Der Browser legt eine mit AES-GCM verschlüsselte Offline-Kopie an; der Schlüssel wird lokal mit PBKDF2-SHA256 und 600.000 Durchläufen sowie zufälligem Salt abgeleitet. Passwort und Sitzungstoken werden nicht im Klartext dauerhaft gespeichert.

Offline erneut mit demselben Passwort anmelden. Neue Antworten bleiben lokal und werden nach Online-Anmeldung eindeutig und wiederholbar übertragen. Ein regulärer Passwortwechsel synchronisiert zuerst alle Antworten und verschlüsselt die lokale Kopie neu.

Bei administrativem Zurücksetzen kann eine alte Offline-Kopie nur mit dem alten Passwort entschlüsselt werden. Sie wird beim nächsten erfolgreichen Login mit neuem Passwort archiviert statt überschrieben. Unter Klasse → Sicherungen und alte Daten lassen sich offene alte Antworten mit dem früheren Passwort retten. Ohne früheres Passwort bleiben bereits synchronisierte Daten auf dem Server erhalten; ungesendete verschlüsselte Daten können nicht entschlüsselt werden.

## Technische Wiederherstellung

Nur für einen verlorenen Admin-Zugang:

1. Betreiber meldet sich selbst im Cloudflare-Dashboard an.
2. `RECOVERY_ENABLED=true` setzen und einen frischen `RECOVERY_TOKEN` als Secret hinterlegen.
3. In der App unter Anmelden → Technische Wiederherstellung das bestehende Admin-Pseudonym und den Schlüssel eingeben.
4. Die App stellt einen einmaligen Aktivierungscode mit einer Stunde Gültigkeit aus. Alle Online-Sitzungen dieses Admins werden beendet. Der Admin wählt darüber ein neues Passwort.
5. `RECOVERY_ENABLED` sofort wieder auf `false` setzen. Der verwendete Schlüssel kann auch bei versehentlich eingeschalteter Wiederherstellung nicht erneut benutzt werden.

Dieser Zugang erlaubt keine Abfrage fremder Lernstände und legt keine neuen Admins an. Er setzt nur ein bestehendes Admin-Profil zurück. Normale Nutzer und das Familienkennwort können ihn nicht auslösen. Alle Lektionen und Lernstände bleiben unverändert.

## Passwortschutz und Betriebsgrenzen

Der Worker verwendet PBKDF2-SHA256 mit zufälligem Salt und 100.000 Durchläufen sowie anschließend HMAC-SHA256 mit dem separat gespeicherten `AUTH_PEPPER`. Das berücksichtigt die bekannte 100.000er-Grenze der Cloudflare-WebCrypto-Laufzeit. Der Pepper ist zwingend: ohne ihn wird die Anmeldung nicht aktiviert. Der Iterationswert liegt unter der allgemeinen OWASP-Empfehlung für PBKDF2-SHA256 (600.000). Der separate Pepper schützt insbesondere beim isolierten Diebstahl der D1-Datenbank; dies ist keine Behauptung, beide Einstellungen seien gleichwertig. Bei Kompromittierung von Datenbank und Worker-Secrets sind Passwörter zurückzusetzen.

Vor Klassennutzung den tatsächlichen CPU-Verbrauch der Passwortanmeldung auf dem vorhandenen Cloudflare-Tarif testen. Lokale Tests beweisen nicht die Produktions-Laufzeitlimits. Keine kostenpflichtige Tarifumstellung automatisch durchführen.

Quellen: [Cloudflare-Laufzeitgrenze](https://github.com/cloudflare/workerd/issues/1346), [OWASP Passwortspeicherung](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
