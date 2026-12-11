# Proposal

## Why

Die Desktop-App (`src/renderer/src/assets/main.css`: kühles Grau-Weiß mit SaaS-Lavendel) und die Projekt-Website (`site/style.css`: warmes Papier mit Tannengrün) sprechen derzeit zwei verschiedene visuelle Sprachen. Gleichzeitig fehlen zentrale semantische Tokens (`--popover` ist in `main.css` nicht definiert, sodass das Profil-Dropdown transparent erscheint; `--success` und `--warning` fehlen), native Browser-Kontrollen (`<select>`, `window.confirm()`) brechen die ruhige Oberfläche, die Wochenansicht ist auf `max-w-4xl` eingezwängt und die Einstellungsseite wächst als unstrukturierte Liste. Ein einheitliches, auf nicht-technische Familien zugeschnittenes Designsystem behebt diese Brüche vor dem Einsatz in Pilotfamilien und macht Sicherheitsregeln (wie die Bestätigungspflicht bei externen Inhalten) visuell sofort erfassbar.

Meilenstein: **Eigene Familie / Pilot** (nach M3 – Feinschliff vor dem Einsatz bei fremden Familien).

## What Changes

- **Einheitliche visuelle Sprache „Warmes Papier & Tannengrün“** für Desktop-App und Website (`site/`): gemeinsames Farb- und Kontrastsystem (WCAG AA ≥ 4,5:1) mit hellem und dunklem Modus, abgeleitet aus den bestehenden Website-Farben (`#fbfaf7` / `#2f6f4f`) und der lokal gebündelten Schrift *Atkinson Hyperlegible Next*.
- **Vollständige Token-Architektur** in `src/renderer/src/assets/main.css` und `site/style.css`:
  - Reparatur der fehlenden Tokens `--popover` / `--popover-foreground`.
  - Neue semantische Status-Tokens (`--success`, `--warning`, `--info` jeweils als Text- und Soft-Variante).
  - Klare Trennung zwischen **Familienmitglied-Farben** (Elternteil A, Elternteil B, Gemeinsam) und **Kalenderquellen-Farben** in der Wochenansicht, damit fremde Kalender nie fälschlich einer Person zugeordnet wirken.
- **Erscheinungsbild wählbar** (`System`, `Hell`, `Dunkel`): lokal in SQLite gespeichert, sofort wirksam ohne Neustart.
- **Einheitliche Komponenten-Schicht auf Basis von Tailwind v4 + shadcn/ui (Radix)**:
  - Ergänzung fehlender Primitives (`AlertDialog`, `Badge`, `Tabs`), Entfernung ungenutzter Altlasten (`card.tsx` bzw. klare Vereinheitlichung auf ein Kartenmuster) und Ersetzen aller nativen `<select>`-Elemente und `window.confirm()`-Dialoge im Renderer.
  - Entfernung der wirkungslosen `prose-sm`-Klasse im Wissens-Vault zugunsten definierter Markdown-Lesetypografie.
- **Layout- und Interaktionsverbesserungen**:
  - Breiteres Dashboard-Raster (`max-w-6xl`), damit die 7-Tage-Wochenansicht im 1200-px-Standardfenster gut lesbar bleibt.
  - Interaktiver Profil-Wechsler in der Kopfzeile (aktive Person visuell klar hervorgehoben, keine dekorativen Doppel-Avatare) und `tabular-nums` für die Live-Uhr.
  - Strukturierte Einstellungsseite mit gekapselten Karten-Gruppen (`panel`) nach Kategorien (inspiriert von GNOME HIG / Fluent 2).
  - Vertrauenswürdige, nicht-technische **Action-Cards**: lesbare Inhalts-Vorschau statt Entwickler-`<pre>`-Monospace, deutliche Status-Badges (`Übernommen`, `Automatisch übernommen`, `Verworfen`) und sichtbare Kennzeichnung der nicht abschaltbaren Bestätigungspflicht bei nach außen wirkenden Aktionen oder Aktionen aus Anhängen.

Nicht im Scope:
- Wechsel des UI-Frameworks oder der Komponentenbibliothek (kein Umstieg auf Mantine, Fluent UI v9, HeroUI oder CSS-in-JS; wir bleiben bei Tailwind CSS v4 + shadcn/ui).
- Neue Produktfunktionen außerhalb des UI-/Designsystems (keine Kinder-Profile, kein Gmail, kein Multi-Device-Sync, keine System-Benachrichtigungen, keine Internationalisierung).
- Extern geladene Schriften, Icons oder CDNs (weder in der App noch auf `site/` – bestehende CSP- und Datenschutz-Invarianten bleiben strikt gewahrt).
- Benutzerdefinierte Farb-Editoren oder freie Theme-Erstellung durch Endnutzer.

## Capabilities

### New Capabilities
- `design-system`: Einheitliche Token-Architektur, Farbharmonie (Hell/Dunkel/System), Kontrast- und Barrierefreiheitsregeln, Komponenten-Standards (keine nativen `<select>`/`window.confirm`), typografische Regeln sowie visuelle Angleichung zwischen Desktop-App und Website ohne externe Abhängigkeiten.

### Modified Capabilities
- `app-settings`: Speichert die Wahl des Erscheinungsbilds (`system` | `light` | `dark`) dauerhaft und strukturiert die Einstellungsseite in klare, visuell gruppierte Bereiche.
- `action-approval`: Kennzeichnet auf Action-Cards sichtbar, wenn eine Bestätigung zwingend erforderlich ist (nach außen wirkend oder aus externem Inhalt abgeleitet), zeigt Status-Badges und nutzt eine für Familien gut lesbare Vorschau statt technischem Code-Block.
- `family-profiles`: Stellt die Profil-Auswahl in der Kopfzeile als direkt bedienbaren, eindeutig markierten Wechsler dar statt getrennter dekorativer Avatare und Dropdown.

## Impact

- **Renderer-Styling & Komponenten:** `src/renderer/src/assets/main.css`, `src/renderer/src/components/ui/` (neu: `alert-dialog.tsx`, `badge.tsx`, `tabs.tsx`; bereinigt: `card.tsx`, `select.tsx`, `alert.tsx`), neue wiederverwendbare `ConfirmDialog`-Komponente.
- **Renderer-Features:** `App.tsx`, `dashboard.tsx`, `week-view.tsx`, `task-list.tsx`, `tasks-page.tsx`, `action-card.tsx`, `chat.tsx`, `knowledge.tsx`, `rampup.tsx`, `onboarding.tsx`, `settings-page.tsx`, `profile-select.tsx`, `sync-warning.tsx`, `provider-form.tsx`, `backup-section.tsx`.
- **Shared / Main (minimal):** `src/shared/settings.ts` und Einstellungs-Validierung im Main-Prozess für das neue Feld `theme: 'system' | 'light' | 'dark'` (kein neuer IPC-Kanal, keine DB-Migration nötig, da Einstellungen als Key-Value-Einträge in SQLite liegen; im Design zu verifizieren).
- **Website:** `site/style.css` (Angleichung der CSS-Variablen, Radien und Typografie-Abstände an das App-Designsystem, weiterhin 100 % statisch ohne externe Anfragen).
- **Tests:** Anpassung betroffener E2E-Tests (`e2e/tasks.spec.ts`, `e2e/mobile.spec.ts`, `e2e/knowledge.spec.ts`, `e2e/backup.spec.ts`, `e2e/chat.spec.ts`) auf die neuen barrierefreien Dialoge/Selects sowie neue Unit-/E2E-Tests für Theme-Umschaltung, Kontrast-/Token-Konsistenz und Bestätigungskennzeichnung.
- **Datenschutz:** Keine neuen Datenflüsse, keine externen Requests – `site/datenschutz.html` muss nicht erweitert werden.
