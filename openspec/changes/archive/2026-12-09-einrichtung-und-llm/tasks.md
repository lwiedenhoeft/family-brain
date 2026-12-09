# Tasks

## 1. Einstellungen (app-settings)

- [x] 1.1 Tabelle `settings` im Schema + Migration; Modul `settings` mit typisierten Werten und Standardwerten (Anbieter `gemini`, Modelle leer, `crashReports` false, `onboardingDone` false); verifiziert durch Unit-Tests (Standardwerte, Speichern, Neustart = neue Verbindung liest Wert)
- [x] 1.2 IPC `settings:get` und `settings:update`; verifiziert durch Typecheck und Bridge-Shape im E2E-Test

## 2. Modellschicht (llm-provider)

- [x] 2.1 Anbieter-Registry mit Standardmodellen und `getModel(tier)` (liest Anbieter, Modellnamen, Key); verifiziert durch Unit-Test: Standardmodell und überschriebener Modellname
- [x] 2.2 `classifyLlmError` als reine Funktion; verifiziert durch Unit-Tests für 401, 403, 400+API_KEY_INVALID, 429, 503, Netzwerkfehler, unbekannt
- [x] 2.3 `testAndSaveKey(provider, key)` mit `maxRetries: 0`; Ergebnis `ok` | Fehlerkategorie | `encryption-unavailable`; speichert Key und aktiviert Anbieter nur bei Erfolg; verifiziert durch Unit-Tests mit gemocktem Modell (Erfolg, abgelehnt, Verschlüsselung fehlt)
- [x] 2.4 IPC `llm:testKey`, `llm:hasKey`; verifiziert durch Typecheck und E2E-Bridge-Shape

## 3. Fehlerberichte und Datenordner (crash-reporting, data-folder-check)

- [x] 3.1 `scrubEvent` als reine Funktion (Allowlist) und Sentry-Init nur bei Zustimmung + DSN; `.env.example` mit `MAIN_VITE_SENTRY_DSN`; verifiziert durch Unit-Test mit Ereignis voller Inhalte (Benutzername in Pfad, Notiztext in Meldung) und Test „keine Initialisierung ohne Zustimmung“
- [x] 3.2 `findSyncFolder` + IPC `app:dataFolderWarning`; verifiziert durch Unit-Tests für Windows- und Linux-Pfade aller genannten Dienste und Standardordner ohne Treffer

## 4. Oberfläche

- [x] 4.1 Gemeinsame Komponente `LlmErrorNotice` (deutsche Texte je Kategorie, Button „Zu den Einstellungen“); verifiziert durch Anzeige im Key-Test
- [ ] 4.2 Komponente „Anbieter und Key“ (Auswahl mit „Empfohlen“, Anleitung + Link je Anbieter, Key-Feld, „Key testen“, Status „Key gespeichert“, Keyring-Meldung); verifiziert: falscher Key gegen echte Gemini-API abgelehnt (erledigt); gültiger Key steht aus – braucht einen echten Key; als manuelle Prüfung in `docs/manuelle-pruefungen.md` geführt
- [x] 4.3 Einrichtungs-Assistent (Willkommen mit Sync-Warnung, KI-Anbieter, Fehlerberichte mit Datenschutz-Hinweis, Fertig), Fortschritt, Zurück/Weiter, Weiter gesperrt ohne Key; verifiziert durch E2E: erster Start zeigt Assistent, Weiter im Anbieterschritt deaktiviert
- [x] 4.4 Einstellungsseite (Anbieter/Key, Modellfelder mit Platzhalter = Standard, Fehlerberichte-Schalter mit Hinweis „wirkt ab dem nächsten Start“, Sync-Warnung); verifiziert durch E2E: Modellname speichern und nach Neuladen sehen
- [x] 4.5 E2E-Testlauf mit vorbelegter Einrichtung (Einstellung `onboardingDone` über Testhilfe), damit die bestehenden Smoke-Tests weiter das Dashboard sehen; verifiziert durch `npm run test:e2e` grün

## 5. Abschluss

- [x] 5.1 Spec-Szenarien gegen Tests/manuelle Prüfung abgleichen, `openspec validate einrichtung-und-llm --strict`, CI grün; verifiziert durch PR-Beschreibung mit Tabelle
