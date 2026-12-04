# Datenschutz und Verantwortung vor Klassennutzung

Diese App ist eine technische Grundlage für eine einzelne private Lerngruppe. Sie erteilt keine pauschale datenschutz- oder urheberrechtliche Freigabe für den Schuleinsatz.

## Daten und Zugriffe

- Nur Pseudonym, Rolle, gehashter zufälliger Zugangscode, zeitlich begrenzte Sitzung, gemeinsame Lerninhalte und persönlicher Lernstand werden gespeichert. Keine E-Mail, kein Geburtsdatum, kein echter Name nötig.
- Pseudonyme und Lernstände können weiterhin personenbezogene Daten sein. Eine Namenszuordnung – falls nötig – außerhalb der App bei den verantwortlichen Erwachsenen halten.
- Jeder angemeldete Nutzer liest dieselbe Klassenbibliothek. Schüler haben serverseitig nur Lesezugriff auf Lektionen und Schreibzugriff auf ihren eigenen Lernstand. Erwachsene können Inhalte bearbeiten und Schülerzugänge verwalten, aber die App bietet keine Einsicht in fremde Lernstände. Der Datenbankbetreiber kann technisch auf die DB zugreifen.
- Eine Klasse je Worker/D1-Installation. Keine öffentliche Freigabe- oder Suchfunktion. Das öffentliche GitHub-Repository enthält nur Programmcode und die schon in der Altversion veröffentlichte Standardlektion. Neu erstellte Klassenlektionen werden niemals in GitHub geschrieben.
- Online-Sitzungen laufen nach zwölf Stunden ab. Codes und Sitzungstokens werden im Browser nicht unverschlüsselt dauerhaft gespeichert. Die verschlüsselte Offline-Kopie erfordert den individuellen Zugangscode. Ein kompromittiertes Gerät oder Schadcode im selben Ursprung kann eine entsperrte Sitzung trotzdem lesen.
- Eine Sperrung verhindert weitere Serverzugriffe; vorhandene Offline-Kopien sind nicht fernlöschbar. Geräteverlust, geteilte Geräte, Passwortmanager und die sichere Weitergabe persönlicher Codes organisatorisch berücksichtigen.
- Für kurzfristige Anmeldebegrenzung wird ein SHA-256-Wert der IP-Adresse verwendet; keine rohe IP im Anwendungsschema. Zählereinträge laufen nach 15 Minuten ab und werden bei folgenden Anmeldeversuchen bereinigt (technisch können abgelaufene Einträge bis zur nächsten Anmeldung liegen bleiben). Hostinganbieter können eigene technische Verbindungsprotokolle führen.

## Fotos und KI

Nur ein angemeldeter Erwachsener kann nach Prüfung des Buch-/Lektionsschlüssels eine KI-Anfrage bewusst auslösen. Keine Schülerporträts, Namen, Noten oder andere persönlichen Informationen hochladen. Ausschnitte auf notwendiges Unterrichtsmaterial begrenzen; Berechtigung am Buch-/Arbeitsblattmaterial prüfen.

Die App komprimiert Fotos im Arbeitsspeicher, schickt sie über den Worker an OpenAI und speichert sie weder in D1 noch im lokalen App-Cache. Der Worker setzt `store:false`. Das ist **keine Zusicherung, dass der externe Anbieter keinerlei Sicherheitsprotokolle führt**: OpenAI beschreibt eigene Aufbewahrung für Missbrauchskontrolle, einschließlich besonderer Regeln für Bilder. Die Kontoeinstellungen und Verträge müssen vor dem Einsatz geprüft werden. [OpenAI-Datenkontrollen](https://developers.openai.com/api/docs/guides/your-data).

Die KI sieht die Fotos und die Aufgabenbeschreibung, keine Nutzerpseudonyme oder Lernstände. Das Ergebnis enthält den erkannten Text und Lernkarten und wird zentral gespeichert. Es ist sofort für die Klasse verfügbar; Erwachsene sollen es zeitnah fachlich prüfen und gegebenenfalls korrigieren. Die App hat kein separates redaktionelles Freigabeverfahren.

## Vor dem Einsatz mit Mitschülern klären

Verantwortliche Stelle, Ansprechpartner, Zweck, Rechtsgrundlage und freiwillige Alternative mit Schule und Eltern festlegen. Bei erforderlicher Einwilligung muss sie für die konkrete Nutzung wirksam organisiert werden. Zuständiges Landesrecht und Vorgaben der Schule berücksichtigen. Auftragsverarbeitung, Unterauftragnehmer, Speicherregionen/Übermittlungen, Zugriffsschutz, Auskunft und Löschung mit Cloudflare und OpenAI prüfen. Die wissenschaftlichen Dienste des Bundestages beschreiben den allgemeinen Transparenz- und Datenschutzrahmen für KI im Schulkontext; das ersetzt keine Prüfung des eigenen Falls. [Rahmenbedingungen für KI in Schulen](https://www.bundestag.de/resource/blob/1134406/EU-6-058-25.pdf).

Die Nutzungsinformation sollte mindestens Betreiber/Kontakt, Anbieter, gespeicherte Daten, Zwecke, Rechtsgrundlage, Empfänger, Speicherfristen und Betroffenenrechte verständlich benennen. Diese Angaben kann das Repository nicht für den Betreiber erfinden. Vor einem schulweiten Rollout durch eine zuständige Person prüfen lassen.

## Aufbewahrung und Löschung

Eine konkrete Frist festlegen, z. B. Prüfung zum Schuljahresende, und den Betroffenen mitteilen. Die App löscht Lektionen/Lernstände nicht automatisch, um unbeabsichtigten Datenverlust während der Migration zu vermeiden. Der Betreiber muss die vereinbarte Löschung durchführen; „Nutzer sperren“ allein ist keine Löschung.

Nach Sicherung/Auskunft und Prüfung des richtigen Pseudonyms kann ein berechtigter Betreiber in der D1-Konsole personenbezogene Daten gezielt entfernen. Folgende Reihenfolge erhält die gemeinsamen Lektionen, entfernt aber die Urheberzuordnung des gelöschten Profils. Platzhalter durch die **geprüfte** Nutzer-ID bzw. eine verbleibende verantwortliche Admin-ID ersetzen:

```sql
UPDATE lt3_lessons SET updated_by='VERBLEIBENDE_ADMIN_ID' WHERE updated_by='ZU_LOESCHENDE_ID';
DELETE FROM lt3_users WHERE id='ZU_LOESCHENDE_ID';
```

Fremdschlüssel mit `ON DELETE CASCADE` entfernen Sitzungen, individuellen Lernstand, Antwort-IDs und Prüftickets. Den letzten verantwortlichen Admin nicht so entfernen. Bibliotheksinhalte mit personenbezogenen Angaben zusätzlich bearbeiten oder gezielt löschen. DB-Backups/Time Travel haben eigene Aufbewahrungsfristen; diese berücksichtigen.

Die Browserkopie nach vorheriger Sicherung über die Website-Dateneinstellungen auf jedem betroffenen Gerät löschen. Safari und Homescreen-App getrennt berücksichtigen. Downloads ebenfalls prüfen: vollständige Sicherungen eines angemeldeten Profils enthalten entschlüsselte Inhalte und Lernstand und sind vertraulich. Bei Beendigung der ganzen Klasse gemeinsame Daten, Accounts, Backups, Anbieter-Logs und lokale Kopien nach dem festgelegten Konzept behandeln.
