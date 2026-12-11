# Design

## Context

Ausgangslage und Motivation stehen in [proposal.md](./proposal.md). Technisch läuft die Oberfläche in Electron (`1200 × 800` Standardfenster, strikte CSP `default-src 'self'`, keine externen Netzwerkanfragen im Renderer) auf React 19, Tailwind CSS v4 (`@tailwindcss/vite`) und `shadcn/ui` (`new-york`, Radix UI). Die Website unter `site/` ist reines statisches HTML + CSS ohne Build-Schritt und darf laut `projekt-website`-Spec keinerlei externe Schriften oder Skripte laden.

Die Einstellungen werden in `src/main/settings.ts` als Key-Value-JSON-Zeilen in SQLite gespeichert und mit `DEFAULT_SETTINGS` (`src/shared/settings.ts`) zusammengeführt; neue Einstellungsfelder erfordern daher keine Datenbank-Migration und keinen neuen IPC-Kanal. Auf `ActionView` (`src/shared/chat.ts`) sind `kind` und `external: boolean` bereits vorhanden und erreichen `ActionCard` heute schon vollständig.

## Goals / Non-Goals

**Goals:**
- Eine geschlossene, vollständig spezifizierte Token-Architektur (Farben, Oberflächen, Zustände, Radien, Typografie) für Desktop-App und Website (`site/`), durchgängig WCAG AA (≥ 4,5:1).
- Vollständige Beseitigung fehlender Tokens (`--popover`), wirkungsloser Klassen (`prose-sm`) und nativer Browser-Elemente (`<select>`, `window.confirm()`).
- Sofort wirksames, persistentes Erscheinungsbild (`system` | `light` | `dark`) ohne Aufblitzen beim Start.
- Visuelle Sichtbarkeit der zentralen Sicherheits-Invariante (Freigabepflicht bei externen Aktionen/Inhalten) direkt auf der Action-Card.
- Klare, ruhige Informationsarchitektur auf Dashboard, Wissen und Einstellungen.

**Non-Goals:**
- Kein Wechsel auf Mantine, Fluent UI v9, HeroUI oder Radix Themes.
- Keine Einführung von CSS-in-JS oder externen Font-/Icon-CDNs.
- Keine benutzerdefinierten Farbschemata über Hell/Dunkel/System hinaus.
- Keine neuen IPC-Kanäle und keine SQLite-Schema-Migration.

## Decisions

### 1. Stack beibehalten: Tailwind CSS v4 + shadcn/ui (Radix)
Wir bleiben bei der vorhandenen Tailwind-v4-/Radix-Basis und ergänzen gezielt die fehlenden Primitives (`AlertDialog`, `Badge`, `Tabs` nur bei Bedarf; konkret `AlertDialog` und `Badge`).

- *Alternativen erwogen:*
  - **Mantine:** stark für Electron (Hotkeys, Notifications, viele Widgets), ersetzt aber Tailwind als Styling-System und bringt unnötigen Migrationsaufwand für ~12 genutzte Controls.
  - **HeroUI / Radix Themes:** gute Zugänglichkeit, aber eigener Styling-/Animations-Overhead bzw. ausgeprägter SaaS-Look.
  - **Fluent UI v9:** Windows-nah, nutzt aber Griffel (CSS-in-JS) und wirkt eher nach Bürosoftware als nach Familienalltag.
- *Begründung:* Volle Code-Hoheit im Repo, keine Laufzeit-CSS-Engine, kompatibel mit strenger Electron-CSP und minimaler Bundle-Größe.

### 2. Einheitliche visuelle Sprache „Warmes Papier & Tannengrün“
App (`src/renderer/src/assets/main.css`) und Website (`site/style.css`) teilen dieselbe Palette – inspiriert von den bestehenden Website-Farben (`#fbfaf7` / `#2f6f4f`) und dem ruhigen, leseoptimierten Ansatz von *Flexoki* (warmes Papier, weiche Tinten-Neutraltöne statt kaltem Blau-Grau oder SaaS-Indigo):

| Token | Hell (Light) | Dunkel (Dark) | Zweck / Kontrast |
| :--- | :--- | :--- | :--- |
| `--background` | `#f7f5f0` | `#151816` | Warmer Papier-Hintergrund / ruhiges Tief-Anthrazit |
| `--sidebar` | `#ffffff` | `#1a1e1b` | Schmale Navigationsleiste links |
| `--card` / `--popover` | `#ffffff` | `#1f2421` | Karten (`panel`) & Dropdown-/Popover-Flächen (behebt transparentes `SelectContent`) |
| `--foreground` | `#1f2421` | `#ecefe9` | Haupttext (> 13:1 auf Karte & Hintergrund) |
| `--muted` | `#eeece5` | `#282e2a` | Dezente Sekundärflächen, inaktive Kalender-Spalten |
| `--muted-foreground` | `#555b57` | `#a5aea8` | Sekundärtext (≥ 5,8:1 auf allen Flächen) |
| `--primary` | `#2b694b` | `#7bc79e` | Hauptakzent Tannengrün (≥ 6,4:1 mit `--primary-foreground`) |
| `--primary-foreground` | `#ffffff` | `#112219` | Text/Icons auf Primärflächen |
| `--accent` | `#e7f2ec` | `#22362b` | Aktiver Navigationspunkt, heutige Tagesspalte, Hover |
| `--border` / `--input` | `#e2dfd6` / `#cfcbbd` | `#303732` / `#3e4741` | Feine Trennlinien und Eingaberahmen |
| `--ring` | `#3d8462` | `#7bc79e` | Sichtbarer Tastatur-Fokusring |
| `--destructive` / `-soft` | `#c4334b` / `#fdecee` | `#ff7b8f` / `#3f1c24` | Überfälliges, Fehler, Löschaktionen (≥ 5,5:1) |
| `--warning` / `-soft` | `#9a5b00` / `#fff6e0` | `#f0b84b` / `#382b12` | Sync-Ordner-Warnung, externe Bestätigungshinweise (≥ 5,4:1) |
| `--success` / `-soft` | `#236b43` / `#e4f4eb` | `#7bc79e` / `#1b3527` | Abgeschlossene Module, gespeicherter Key, „Übernommen“ (≥ 5,8:1) |

- *Alternative erwogen:* Lavendel/Weiß (`#6357c9`) beibehalten und Website umfärben. Verworfen: Das Tannengrün + warme Papier der Website wirkt deutlich ruhiger, wohnlicher und unterscheidet Family Brain klar von generischen Chat-/SaaS-Apps.

### 3. Getrennte Farbräume für Familienmitglieder und Kalenderquellen
- **Familienmitglieder** (Aufgaben, Profil-Wechsler):
  - Elternteil A (`--member-a` / `-soft`): Beere `#a63458` / `#fce8ef` (Dark: `#f58ead` / `#3d1e2b`)
  - Elternteil B (`--member-b` / `-soft`): Schieferblau `#1e6099` / `#e2effb` (Dark: `#7db8f0` / `#1a2f46`)
  - Gemeinsam (`--member-shared` / `-soft`): Tannengrün `#266849` / `#e0f2e8` (Dark: `#73cb9e` / `#19382a`)
- **Kalenderquellen** in `WeekView` (4 neue Tokens `--cal-1` bis `--cal-4`, jeweils Text + Soft):
  - Kalender 1 (Warm-Sand): `#6b5322` auf `#f5eedc` (Dark: `#e4c98a` auf `#332b1b`)
  - Kalender 2 (Nebel-Petrol): `#1f5d6b` auf `#e0f1f4` (Dark: `#7ec8d6` auf `#193036`)
  - Kalender 3 (Rauch-Pflaume): `#5f467c` auf `#eee8f6` (Dark: `#c2aae0` auf `#2c2338`)
  - Kalender 4 (Aprikose): `#8c4a27` auf `#f8ebe2` (Dark: `#eba67d` auf `#38241a`)
- *Begründung:* Ein verbundener Schul- oder Arbeitskalender teilt sich nie mehr zufällig die Farbe eines Elternteils.

### 4. Typografie, Radien und Markdown-Leseflächen
- **Schriftart:** In der App bleibt lokal gebündeltes *Atkinson Hyperlegible Next Variable* (`15px` Basis, klare Hierarchie `h1: 24px`, `h2: 18px`, `h3: 15px`). Die Live-Uhr in `App.tsx` sowie Datums-/Zeitangaben in `WeekView` erhalten `tabular-nums`, damit Ziffern beim Aktualisieren nicht springen.
- **Website (`site/`):** Behält den System-Font-Stack ohne externe Schrift-Downloads, übernimmt aber dieselben Farb-Tokens, Radien (`0.75rem`/`1rem`) und Abstandsproportionen.
- **Markdown-Typografie (`.note-prose`):** Statt der wirkungslosen `prose-sm`-Klasse in `knowledge.tsx` (und ohne `@tailwindcss/typography` als zusätzliche Abhängigkeit) definieren wir eine kompakte `@utility note-prose` in `main.css` für `h2`, `h3`, `h4`, `p`, `ul`, `ol`, `blockquote`, `code` und `hr` – gemeinsam nutzbar in `knowledge.tsx`, `briefing-card.tsx` und `chat.tsx`.
- **Kartenmuster:** `@utility panel` wird das einzige Karten-Primitiv (sanfter Schatten im Hellmodus, `ring-1 ring-border` im Dunkelmodus); ungenutztes `src/renderer/src/components/ui/card.tsx` wird entfernt.

### 5. Manuelles Erscheinungsbild (`theme: 'system' | 'light' | 'dark'`)
- **Persistenz:** Neues Feld `theme: ThemeMode` (`'system' | 'light' | 'dark'`, Standard `'system'`) in `src/shared/settings.ts`. Validierung in `settings:update` (`src/main/index.ts`): ungültige Werte werfen `Error('Invalid theme')`. Keine DB-Migration nötig.
- **CSS-Aktivierung in Tailwind v4:** Statt reinem `@media (prefers-color-scheme: dark)` (das eine explizite Wahl „Hell“ auf einem dunklen OS nicht überschreiben könnte) deklarieren wir in `main.css`:
  - `@custom-variant dark (&:where(.dark, .dark *));`
  - Dark-Tokens unter `:root.dark { ... }` (plus `color-scheme: dark` bzw. `color-scheme: light`).
- **Renderer-Synchronisation:** Ein kleiner Hook `useTheme(settings.theme)` in `App.tsx` setzt/entfernt die `.dark`-Klasse auf `document.documentElement` und lauscht bei `'system'` auf `window.matchMedia('(prefers-color-scheme: dark)')`. Für den ersten Frame vor `settings.get()` respektiert ein minimaler Fallback-Block (oder sofortiges Anwenden) den Systemmodus, damit kein grelles Aufblitzen entsteht.

### 6. Einheitliche App-Komponenten statt nativer Browser-Kontrollen
- **Neue shadcn-Primitives:** `alert-dialog.tsx` und `badge.tsx` (mit Varianten `default`, `secondary`, `success`, `warning`, `destructive`, `outline`). `alert.tsx` erhält eine `warning`-Variante (für `SyncFolderWarning`).
- **Wiederverwendbarer `ConfirmDialog`:** Kleine Wrapper-Komponente auf Basis von `AlertDialog`, die alle vier `window.confirm()`-Aufrufe ersetzt:
  1. Ungespeicherte Notiz beim Navigationswechsel (`App.tsx`)
  2. Ungespeicherte Notiz / Notiz löschen (`knowledge.tsx`)
  3. Aufgabe löschen (`tasks-page.tsx`)
  4. Backup laden (`backup-section.tsx`)
- **Radix `Select` überall:** Ersetzt die nativen `<select>`-Elemente in `tasks-page.tsx` (`Zuständig`, `Wiederholung`) und `settings-page.tsx` (`Wochentag`). Die zugehörigen `<Label htmlFor>` werden sauber mit dem `SelectTrigger` (`id`) verknüpft, damit Tastatur, Screenreader und `getByLabel(...)` in Tests funktionieren.

### 7. Layout, Profil-Wechsler, Einstellungen und Action-Cards
- **Dashboard-Breite:** Raster in `dashboard.tsx` von `max-w-4xl` auf `max-w-6xl` erweitern, sodass `WeekView` im `1200 × 800`-Fenster bequem Raum pro Tagesspalte erhält.
- **Kopfzeile & Profil-Wechsler (`ProfileSelect`):** Das dekorative, nicht klickbare 3-Avatar-Cluster in `App.tsx` entfällt. Stattdessen zeigt `ProfileSelect` eine kompakte, segmentierte Auswahlleiste (`role="radiogroup"`, `aria-label="Wer schreibt?"`) mit drei klickbaren Profil-Pills (Initialen-Kreis + Name). Das aktive Profil ist klar in seiner Mitgliederfarbe hervorgehoben (`aria-checked="true"`).
  - *Alternative erwogen:* Dropdown behalten und nur `--popover` reparieren. Verworfen: Familien nutzen die App am gemeinsamen Rechner – auf einen Blick zu sehen *und* mit einem Klick umzuschalten, wer gerade schreibt, reduziert Fehlzuordnungen spürbar.
- **Einstellungsseite (GNOME-HIG-Muster):** Statt neun ungerahmter Abschnitte untereinander erhält jede Gruppe eine eigene `panel`-Karte mit kurzem Einführungstext sowie oben eine kompakte Sprungleiste (Anker-Pills: *Erscheinungsbild & Familie*, *KI & Modelle*, *Kalender & Mobil*, *Briefing & Backup*, *Datenschutz*).
  - *Alternative erwogen:* Versteckte Tabs (`<Tabs>`). Verworfen: Bei Tabs sind Felder hinter Klicks verborgen, `Strg+F` findet nichts in anderen Tabs, und familiäre Suche („Wo war noch mal Backup?“) wird langsamer. Gekapselte Karten mit Sprungleiste kombinieren Übersichtlichkeit mit direkter Auffindbarkeit.
- **Action-Cards (`action-card.tsx`):**
  - Kopfzeile zeigt Typ + ein prominentes `warning`-Badge mit Schild-/Schloss-Symbol, sobald `action.kind === 'calendar.create'` („Wirkt nach außen – Bestätigung nötig“) oder `action.external === true` („Aus externem Inhalt – Bestätigung nötig“).
  - Die Vorschau rendert Notiz- und Aufgabeninhalte in ruhiger Fließtext- bzw. Markdown-Typografie (`rounded-lg bg-muted/70 px-3.5 py-2.5 text-sm leading-relaxed`) statt in `<pre>`-Monospace; erst im Bearbeitungsmodus öffnet sich die `<Textarea>`.
  - Abgeschlossene Zustände nutzen `Badge`: `success` für „Übernommen“ / „Automatisch übernommen“, `secondary` für „Verworfen“.

### 8. Angleichung der Projekt-Website (`site/style.css`)
`site/style.css` übernimmt die identischen CSS-Variablen (`--bg: #f7f5f0`, `--fg: #1f2421`, `--muted: #555b57`, `--accent: #2b694b`, `--line: #e2dfd6` im Hellen; `#151816`, `#ecefe9`, `#a5aea8`, `#7bc79e`, `#303732` im Dunklen), aktualisiert Button-Radius und Hinweis-Boxen im selben Stil und bleibt komplett statisch ohne externe Anfragen.

## Risks / Trade-offs

- **[E2E-Tests erwarten bisher natives `<select>` und `window.confirm()`]** → `e2e/tasks.spec.ts` (`selectOption`), `e2e/mobile.spec.ts` (`selectOption`), `e2e/knowledge.spec.ts` (`page.on('dialog')`), `e2e/backup.spec.ts` (`page.once('dialog')`) und `e2e/chat.spec.ts` (`Wer schreibt?`) werden im selben Change gezielt auf die barrierefreien Radix-Rollen (`combobox`/`option`, `alertdialog`, `radiogroup`/`radio`) umgestellt.
- **[Kurzes Aufblitzen des falschen Themes beim App-Start]** → Bis `settings.get()` aufgelöst ist, greift ein sofortiger `matchMedia`-Initialzustand im Renderer-Entry (`main.tsx`), sodass Nutzer im Standardmodus „System“ nie einen Theme-Sprung sehen; bei expliziter Wahl schaltet `App.tsx` noch vor dem ersten Render (solange `settings === null` ist, rendert `App` ohnehin `null`).
- **[Kontrast-Regressionen bei späteren Farbanpassungen]** → Ein dedizierter Unit-Test liest die definierten Hex-Tokens aus `main.css` und `site/style.css` und prüft automatisiert (1) alle kritischen Vorder-/Hintergrund-Paare auf WCAG AA ≥ 4,5:1 und (2) die Farbsynchronität zwischen App und Website.
- **[Längere Profilnamen im segmentierten Profil-Wechsler]** → Profil-Pills erhalten `max-w-36 truncate` mit `title={name}`, sodass die Kopfzeile auch bei langen Doppelnamen nie umbricht.
