# Design

## Context

Siehe [proposal.md](./proposal.md) für Motivation und Ausgangslage. Aktuell kapselt `src/main/updates.ts` nur `autoUpdater.checkForUpdates()` beim Start und alle 6 Stunden sowie einen minimalen Getter `updateStatus(): { version, ready }`, der einmalig beim Mounten von `BackupSection` abgefragt wird.

Die App läuft nach dem Schließen des Fensters im System-Tray weiter (`hideOnClose` in `src/main/background.ts`), sodass Benutzer ein geladenes Update oft nie bemerken. Zudem fängt `hideOnClose` das `close`-Event ab, solange `quitting === false` ist – der vorhandene `before-quit`-Handler setzt `quitting`, sobald Electron tatsächlich beendet wird.

## Goals / Non-Goals

**Goals:**
- Durchgängige, reaktive Update-Erfahrung: automatisch im Hintergrund *und* jederzeit manuell per Button auslösbar.
- Klare Zustandsmaschine im Main-Prozess mit sofortiger Push-Benachrichtigung an die Oberfläche (`app:updateChanged`).
- Zuverlässiges In-Place-Update auf Windows (NSIS) sowie Linux (AppImage und `.deb` über `electron-updater` v6) ohne Neuinstallation und ohne Verlust lokaler Daten.
- Vollständige Unit- und E2E-Testbarkeit ohne echte GitHub-Netzwerkanfragen.

**Non-Goals:**
- Kein Changelog-Abruf über separate GitHub-REST-API-Calls (die Zielversion und ein klarer Hinweis genügen für v1.1).
- Kein Abschalten automatischer Updates (Hintergrund-Prüfung bleibt aktiv; Nutzer entscheidet über „Später“ lediglich den Neustart-Zeitpunkt).

## Decisions

### 1. Explizite Zustandsmaschine in `src/shared/backup.ts` und `src/main/updates.ts`
`UpdateStatus` wird erweitert zu:
```ts
export type UpdateState = 'idle' | 'checking' | 'up-to-date' | 'downloading' | 'ready' | 'error'

export interface UpdateStatus {
  version: string
  supported: boolean
  state: UpdateState
  availableVersion: string | null
  ready: string | null
  progress: number | null
  checkedAt: string | null
  error: string | null
}
```
- **Hintergrund- vs. manuelle Fehler:** Ein internes Flag `manualCheck` unterscheidet zwischen Timer-Prüfung und Button-Klick. Schlägt ein Hintergrund-Check fehl, bleibt der sichtbare Zustand unverändert (`idle` / `up-to-date` / `ready`) und `error` bleibt `null`; nur bei manuellem Check wird `state = 'error'` mit deutschem Hinweis gesetzt.
- **Erneute Prüfung bei bereitliegendem Update:** `electron-updater` vergleicht mit der installierten Version. Meldet `update-available` dieselbe Version wie `ready`, bleibt diese ohne sichtbaren Wechsel zu `downloading` installierbar; ein nachfolgendes `update-downloaded` aus dem Cache ändert daran nichts. Ist eine neuere Version verfügbar, wird sie heruntergeladen und ersetzt `ready` erst nach erfolgreichem Download. Bei einem fehlgeschlagenen manuellen Recheck bleibt die bereits geladene Version installierbar; ein separater verständlicher Prüfhinweis wird angezeigt. Auch `update-not-available` darf das vorhandene `ready` nicht löschen.
- **Single-Flight-Schutz:** Parallele Prüfungen teilen sich ein Promise. Da `checkForUpdates()` vor dem Downloadende zurückkehren kann, bleibt die Sperre auch während `downloading` bis zum Abschluss oder Fehler des Download-Promises aktiv.

### 2. Sichere Live-Benachrichtigung über Preload-Bridge (`app:updateChanged`)
- Neue IPC-Invoke-Kanäle (mit bestehender Sender-Prüfung über `createHandle`):
  - `app:updateStatus` → liefert aktuellen `UpdateStatus`
  - `app:checkForUpdates` → stößt sofortige Prüfung an und liefert aktualisierten `UpdateStatus`
  - `app:installUpdate` → installiert bereites Update und startet neu (`boolean`)
- Ergänzend ein schreibgeschützter Push-Kanal `app:updateChanged` von Main → `mainWindow.webContents`, im Preload gekapselt als `support.onUpdateStatus(listener): () => void`. Der Preload gibt niemals das rohe `IpcRendererEvent` weiter, sondern nur das typisierte `UpdateStatus`-Objekt.
- `download-progress`-Events werden auf ganze Prozentpunkte (`Math.round(percent)`) entprellt, sodass höchstens ~100 Events pro Download über IPC gehen.

### 3. Sicherer Neustart trotz Tray-Schutz
`installUpdate()` prüft, ob ein Update bereitliegt, und ruft dann `autoUpdater.quitAndInstall(false, true)` auf. Es schließt vorher weder SQLite noch andere Dienste und setzt `quitting` nicht. `electron-updater` versucht zuerst synchron die Installation anzustoßen und plant `app.quit()` nur bei Erfolg. Die vorhandenen `before-quit`-Handler markieren beim tatsächlichen Beenden den Tray-Zustand und räumen Dienste auf; weitere nötige Bereinigung erfolgt ebenfalls erst beim tatsächlichen Beenden. Scheitert der Installationsstart und bleibt die App offen, bleiben Datenbank, Timer, IPC und Tray-Verhalten nutzbar; der Fehler wird angezeigt. Ein Aufruf bedeutet noch keinen bestätigten Installations- oder Neustarterfolg.

### 4. UI-Integration (Designsystem „Warmes Papier & Tannengrün“)
- **Globales Update-Banner (`src/renderer/src/App.tsx`):**
  - Sitzt ruhig direkt unterhalb der Kopfzeile (nur sichtbar bei `state === 'downloading'` oder `state === 'ready'` und für diese Version nicht weggeklickt).
  - „Später“ speichert `dismissedVersion` nur für die laufende Sitzung; erscheint später eine andere Update-Version, wird deren Banner wieder angezeigt.
  - Gestaltung: `border-b border-primary/25 bg-accent/70 px-8 py-2.5 text-sm` mit kleinem `Download`- bzw. `RefreshCw`-Icon in `text-primary`.
  - Bei `ready`: Text *„Update auf Version <ready> ist bereit.“* + Primärbutton **„Jetzt aktualisieren & neu starten“** + Ghost-Button **„Später“**.
  - Vor dem Auslösen von `installUpdate()` prüft `App.tsx` das bestehende `unsaved`-Flag und nutzt denselben `ConfirmDialog` (`DISCARD_PROMPT`) wie beim Navigationswechsel.
- **Versions-Fusszeile in der linken Navigation (`App.tsx`):**
  - Bleibt bei `Version <version>`. Liegt ein Update bereit (`ready`), wird der Eintrag ein dezenter klickbarer Button mit kleinem grünem Punkt (`bg-primary`) und Tooltip *„Update auf <ready> bereit“*, der direkt in die Einstellungen springt.
- **Einstellungs-Abschnitt „Version und Updates“ (`src/renderer/src/features/backup-section.tsx`):**
  - Zeigt Version, `Badge` für Status (`Bereit`, `Aktuell`, `Lädt …`), optional letzten Prüfzeitpunkt, Fortschritt in %, Primärbutton **„Jetzt aktualisieren & neu starten“** (wenn `ready`), Outline-Button **„Nach Updates suchen“** (immer sichtbar, deaktiviert bei `checking`/`downloading`/`!supported`) sowie den bestehenden Button „Log kopieren“.

### 5. Testbarkeit (Unit & E2E)
- `createUpdater(deps)` akzeptiert ein minimales `UpdaterAdapter`-Interface (`EventEmitter`-kompatibel + `checkForUpdates` + `quitAndInstall`), sodass `src/main/updates.test.ts` alle Zustandsübergänge, Fehlerpfade, Einzel-Ausführung sowie Installationsfehler vor dem tatsächlichen Beenden deterministisch ohne Electron testen kann.
- Für E2E-Tests (`e2e/updates.spec.ts`) aktiviert `!app.isPackaged && process.env['FAMILY_BRAIN_TEST_UPDATES'] === '1'` einen lokalen Fake-Updater (analog zu `FAMILY_BRAIN_TEST_MODEL`), sodass Banner, Fortschritt, „Nach Updates suchen“, „Später“ und „Jetzt aktualisieren & neu starten“ (ohne echtes Beenden im Test) vollständig per Playwright getestet werden.

## Risks / Trade-offs

- **[Linux `.deb` verlangt Root-Rechte für `DebUpdater`]** → `electron-updater` nutzt unter Linux bei `.deb` automatisch `pkexec`/System-Passwortdialog; schlägt das fehl (z. B. Nutzer bricht Passwortdialog ab), fängt der `error`-Listener den Fehler sauber ab, loggt ihn und belässt die App lauffähig.
- **[Unsignierte Windows-v1-Builds und SmartScreen]** → Da `electron-builder.yml` keinen `publisherName` setzt, blockiert `electron-updater` unsignierte Updates nicht; beim erstmaligen Start nach Update kann Windows SmartScreen erscheinen (bereits in der Installationsanleitung dokumentiert; Code-Signing folgt vor breiter Verteilung).
- **[Entwurf-Releases (`--draft`) in `.github/workflows/release.yml`]** → `electron-updater` sieht ein GitHub-Release erst, nachdem der Entwurf veröffentlicht wurde – das ist gewollt, damit erst nach manueller Prüfung ausgerollt wird.
- **[`e2e/smoke.spec.ts` prüft die exakte Bridge-Form]** → Muss beim Hinzufügen von `checkForUpdates`, `installUpdate` und `onUpdateStatus` im selben Umsetzungs-PR angepasst werden.

## Migration Plan

Keine Datenbank- oder Einstellungs-Migration nötig. Bestehende Installationen erhalten das neue Update-UI automatisch mit dem ersten Update, das diese Änderung enthält; alle bestehenden Daten in `userData` bleiben unverändert.
