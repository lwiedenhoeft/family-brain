# Proposal

## Why

Family Brain prüft heute zwar über `electron-updater` still im Hintergrund auf GitHub Releases (`src/main/updates.ts`), informiert die Familie aber nirgends sichtbar über verfügbare Updates und bietet weder einen Button „Nach Updates suchen“ noch „Jetzt aktualisieren & neu starten“. Weil die App beim Schließen des Fensters im System-Tray weiterläuft (`hideOnClose`), beenden viele Familien sie wochenlang nicht – geladene Updates bleiben unbemerkt am Ende der Einstellungsseite liegen, und wer die neueste Version sofort möchte, landet wieder beim manuellen Herunterladen und Neuinstallieren.

Meilenstein: **Nach M3 / Pilot-Betrieb (v1.1)** – unmittelbare Verbesserung des bestehenden Update-Mechanismus (`app-updates`) für nicht-technische Familien.

## What Changes

- **Sichtbare Update-Benachrichtigung in der gesamten App:**
  - Sobald ein neues Release gefunden oder geladen wurde, informiert der Main-Prozess die Oberfläche live (Push-Event statt einmaligem Abruf beim Öffnen der Einstellungen).
  - Ein ruhiges, designsystem-konformes **Update-Banner** direkt unterhalb der Kopfzeile zeigt den Ladefortschritt (`Neues Update auf <Version> wird geladen …`) und danach den fertigen Stand (`Update auf Version <Version> ist bereit.`) mit **„Jetzt aktualisieren & neu starten“** und **„Später“**.
  - Wird das Banner mit „Später“ für diese Version in der laufenden Sitzung ausgeblendet, erscheint es für eine spätere Version erneut; dabei zeigt ein dezenter Hinweis an der Versionsanzeige links unten (und in den Einstellungen) weiterhin, dass ein Update bereitliegt; beim Beenden installiert es sich wie bisher automatisch.
- **Manuelles Suchen & sofortiges Aktualisieren per Button (immer die neueste Version ohne Neuinstallation):**
  - Neuer Button **„Nach Updates suchen“** in den Einstellungen („Daten & Hilfe“ → „Version und Updates“): prüft sofort gegen das neueste GitHub-Release, zeigt Fortschritt, „Auf dem neuesten Stand“ oder eine verständliche deutsche Fehlermeldung (während automatische Hintergrund-Prüfungen weiter still bleiben).
  - Auch wenn bereits eine ältere Update-Version im Hintergrund geladen wurde, zieht ein erneutes Prüfen immer das aktuell neueste veröffentlichte Release nach.
  - Neuer Primärbutton **„Jetzt aktualisieren & neu starten“** (im Banner und in den Einstellungen) installiert das geladene Update direkt in-place ohne manuelle Neuinstallation (Windows NSIS, Linux AppImage, Linux `.deb`) und startet die App sauber neu.
- **Sicherer Neustart trotz Tray-Modus & ungespeicherter Notizen:**
  - Vor dem Update-Neustart prüft die Oberfläche, ob eine ungespeicherte Notiz offen ist (bekannter `ConfirmDialog`), und die bestehenden Quit-Handler geben den Tray-Schutz beim tatsächlichen Beenden frei; ein fehlgeschlagener Installationsstart lässt die laufende App intakt. Alle lokalen Daten (SQLite, Vault, Uploads, Schlüsselbund) bleiben vollständig erhalten.

Nicht im Scope:
- Wechsel des Update-Kanals (z. B. Beta-/Pre-Release-Schalter für Endnutzer).
- Code-Signing für Windows oder macOS-Notarisierung (bleibt separates Thema gemäß `projektbeschreibung_family_brain.md` §2).
- Eigener Update-Server außerhalb von GitHub Releases.

## Capabilities

### New Capabilities
- keine

### Modified Capabilities
- `app-updates`: Live-Statusübergänge (`checking`, `downloading`, `ready`, `up-to-date`, `error`), sichtbare Update-Benachrichtigung als Banner, manuelle Buttons „Nach Updates suchen“ und „Jetzt aktualisieren & neu starten“, Ziehen der jeweils neuesten Version ohne Neuinstallation sowie sicherer Neustart trotz Tray-Modus.

## Impact

- **Shared / IPC:** Erweiterter `UpdateStatus` in `src/shared/backup.ts`; neue IPC-Kanäle `app:checkForUpdates` und `app:installUpdate` sowie Push-Abo `onUpdateStatus` (`app:updateChanged`) in `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/index.ts` und E2E-Bridge-Test (`e2e/smoke.spec.ts`).
- **Main-Prozess:** Testbare Factory `createUpdater(deps)` in `src/main/updates.ts` (inkl. Fake-Updater für E2E-Tests via Env-Flag analog zu `FAMILY_BRAIN_TEST_MODEL`), bestehende Quit-Handler für zuverlässigen Neustart via `quitAndInstall(false, true)` ohne vorzeitige Bereinigung, optionaler Tray-Menüeintrag bei bereitem Update.
- **Renderer (Designsystem-konform):** Ruhiges Update-Banner und Versions-Indikator in `src/renderer/src/App.tsx`; ausgebaute Sektion „Version und Updates“ mit Fortschritt, Status-Badge und beiden Buttons in `src/renderer/src/features/backup-section.tsx`.
- **Tests:** Neue Unit-Tests `src/main/updates.test.ts` (Zustandsautomat, stille Hintergrund- vs. sichtbare manuelle Fehler, neuere Version ersetzt älteres geladenes Update, sicherer Neustart) sowie E2E-Test `e2e/updates.spec.ts`.
- **Datenschutz:** Kein neuer Datenfluss – die App spricht wie bisher ausschließlich GitHub Releases an (`site/datenschutz.html` Abschnitt 8 deckt dies bereits ab).
