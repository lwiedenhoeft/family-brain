# Tasks

## 1. Design-Tokens, Theme-Steuerung und Website-Angleichung

- [x] 1.1 `src/renderer/src/assets/main.css` auf die Token-Architektur „Warmes Papier & Tannengrün“ umstellen: `@custom-variant dark (&:where(.dark, .dark *));`, vollständige Light-/Dark-Tokens inkl. `--popover`/`--popover-foreground`, semantische Status-Tokens (`--success`, `--warning`, `--destructive` jeweils mit `-soft`), Mitgliederpalette (`--member-*`), getrennte Kalenderpalette (`--cal-1..4`) sowie `@utility note-prose`; Verifikation über `npm run typecheck` und `npm run build` ohne CSS-Warnungen.
- [x] 1.2 `site/style.css` auf dieselben Farb-, Rahmen- und Akzent-Tokens im hellen und dunklen Modus angleichen (ohne externe Schrift- oder Asset-Requests); Verifikation durch Inspektion der CSS-Regeln und Prüfung, dass `site/` keine externen URLs lädt.
- [x] 1.3 Unit-Test `src/renderer/src/assets/tokens.test.ts` anlegen, der alle definierten Hex-Tokens aus `main.css` und `site/style.css` einliest, fehlende Kern-Tokens (u. a. `--popover`) verhindert, WCAG-AA-Kontrast (≥ 4,5:1) aller Text-/Flächenpaare im Hell- und Dunkelmodus rechnerisch prüft und die Farbsynchronität zwischen App und `site/style.css` absichert; Verifikation über `npx vitest run src/renderer/src/assets/tokens.test.ts`.
- [x] 1.4 `ThemeMode` (`'system' | 'light' | 'dark'`, Standard `'system'`) in `src/shared/settings.ts` ergänzen, in `settings:update` (`src/main/index.ts`) gegen ungültige Werte validieren und per Unit-Test für `settings.update`/Validierung absichern; Verifikation über `npm test`.
- [x] 1.5 `useTheme`-Synchronisation (`.dark`-Klasse auf `document.documentElement` inkl. `matchMedia`-Listener bei `'system'` und sofortigem Initial-Fallback in `src/renderer/src/main.tsx`) umsetzen; Verifikation über Unit-Test zur Theme-Klassensteuerung und `npm run typecheck`.

## 2. Gemeinsame UI-Komponenten

- [x] 2.1 Fehlende shadcn-Primitives `alert-dialog.tsx` und `badge.tsx` (mit Varianten `default`, `secondary`, `success`, `warning`, `destructive`, `outline`) in `src/renderer/src/components/ui/` ergänzen, `alert.tsx` um die Variante `warning` erweitern und ungenutztes `card.tsx` entfernen; Verifikation über `npm run typecheck` und Suche nach verwaisten `card`-Imports.
- [x] 2.2 Wiederverwendbare Komponente `src/renderer/src/components/confirm-dialog.tsx` auf Basis von `AlertDialog` erstellen (deutsche Standard-Buttons, Tastaturfokus, optionale destruktive Primäraktion); Verifikation über `npm run typecheck`.

## 3. Kopfzeile, Profil-Wechsler und Dashboard

- [x] 3.1 `ProfileSelect` (`src/renderer/src/features/profile-select.tsx`) und die Kopfzeile in `src/renderer/src/App.tsx` umbauen: dekoratives 3-Avatar-Cluster entfernen, direkt klickbare segmentierte Profil-Pills (`role="radiogroup"`, `aria-label="Wer schreibt?"`) mit Mitgliederfarben und Kürzung langer Namen einführen, `tabular-nums` für `Clock` ergänzen und `e2e/chat.spec.ts` (Test „profile names and selection persist“) auf den neuen Wechsler anpassen; Verifikation über `npx playwright test e2e/chat.spec.ts e2e/greeting-clock.spec.ts`.
- [x] 3.2 `Dashboard` (`src/renderer/src/features/dashboard.tsx`) auf `max-w-6xl` verbreitern und `WeekView` (`src/renderer/src/features/week-view.tsx`) auf die eigene Kalenderpalette (`--cal-1..4`) statt der Mitgliederfarben sowie `tabular-nums` umstellen; Verifikation über `npx playwright test e2e/dashboard.spec.ts e2e/calendar.spec.ts`.

## 4. Action-Cards im Chat

- [x] 4.1 `ActionCard` (`src/renderer/src/features/action-card.tsx`) überarbeiten: sichtbares `warning`-Badge bei `action.kind === 'calendar.create'` („Wirkt nach außen – Bestätigung nötig“) und bei `action.external` („Aus externem Inhalt – Bestätigung nötig“), gut lesbare Text-/Markdown-Vorschau statt `<pre>`-Monospace, Status-Badges (`success` / `secondary`) für abgeschlossene Karten; Verifikation durch ergänzte Assertions in `e2e/chat.spec.ts` und `e2e/calendar.spec.ts` (`npx playwright test e2e/chat.spec.ts e2e/calendar.spec.ts`).

## 5. Aufgaben, Wissen, Kennenlernen und Status-Hinweise

- [x] 5.1 Native `<select>`-Elemente in `src/renderer/src/features/tasks-page.tsx` („Zuständig“, „Wiederholung“) durch Radix `Select` ersetzen, `window.confirm()` beim Löschen durch `ConfirmDialog` ablösen und `e2e/tasks.spec.ts` sowie `e2e/mobile.spec.ts` auf die Radix-Rollen aktualisieren; Verifikation über `npx playwright test e2e/tasks.spec.ts e2e/mobile.spec.ts`.
- [x] 5.2 In `src/renderer/src/App.tsx`, `src/renderer/src/features/knowledge.tsx` und `src/renderer/src/features/backup-section.tsx` die verbliebenen `window.confirm()`-Aufrufe durch `ConfirmDialog` ersetzen, in `knowledge.tsx` wirkungsloses `prose-sm` durch `.note-prose` ersetzen und Notizliste/Lesefläche als `panel` klar trennen; `e2e/knowledge.spec.ts` und `e2e/backup.spec.ts` auf den neuen Bestätigungsdialog umstellen und per `npx playwright test e2e/knowledge.spec.ts e2e/backup.spec.ts` verifizieren.
- [x] 5.3 Semantische Statusfarben anwenden: `SyncFolderWarning` (`sync-warning.tsx`) auf `<Alert variant="warning">` mit Warn-Icon umstellen, abgeschlossene Schritte in `rampup.tsx` und Key-Status in `provider-form.tsx` mit `text-success` bzw. Erfolgs-Badge auszeichnen; Verifikation über `npx playwright test e2e/onboarding.spec.ts e2e/rampup.spec.ts`.

## 6. Strukturierte Einstellungsseite und Erscheinungsbild-Auswahl

- [x] 6.1 `SettingsPage` (`src/renderer/src/features/settings-page.tsx`) in klar beschriftete `panel`-Karten-Gruppen mit kompakter Sprungleiste oben gliedern, das native Wochentag-`<select>` durch Radix `Select` ersetzen und die Auswahl „Erscheinungsbild“ (`System`, `Hell`, `Dunkel`) integrieren; E2E-Test für Theme-Wechsel und Persistenz über App-Neustart ergänzen und über `npx playwright test e2e/onboarding.spec.ts e2e/background.spec.ts` (sowie den neuen Theme-Test) verifizieren.

## 7. Gesamtverifikation

- [x] 7.1 Vollständige Qualitätssicherung ausführen: `npm run typecheck`, `npm run lint`, `npm test` und `npm run test:e2e` ohne Fehler durchlaufen lassen sowie Sichtprüfung von App (Dashboard, Chat, Aufgaben, Wissen, Kennenlernen, Einstellungen in Hell und Dunkel) und `site/index.html` durchführen.
