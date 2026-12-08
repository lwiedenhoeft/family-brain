# Design

## Context

Baut auf `app-geruest` (IPC, DB) auf. Motivation: siehe `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Ein Main-Modul `vault`, das UI und spätere KI-Tools gleich nutzen; die Quelle (`user` | `llm`) ist Pflichtparameter jedes Schreibvorgangs.

**Non-Goals:**
- Ordnerhierarchien unter `wissen/`, Tags, Verlinkung zwischen Notizen.
- Dateisystem-Watcher: Reindex beim Start genügt (Spec „Externe Änderung“).
- UI zum Durchblättern aller Fassungen: ein Schritt zurück reicht für v1; die Dateien liegen lesbar in `.history/`.

## Decisions

### Notiz-IDs = relative Pfade
IDs sind Pfade relativ zu `memory/`, z. B. `familienkompass.md`, `wissen/schuhgroessen.md`. Dateiname aus dem Titel: Kleinbuchstaben, Umlaute transliteriert, nur `[a-z0-9-]`; bei Kollision `-2`, `-3`. Der Titel steht als erste Zeile `# Titel` in der Datei – keine Metadaten-Datei nötig.

### Pfadprüfung als reine Funktion
`resolveNotePath(root, id)`: lehnt absolute Pfade, `..`-Segmente, Nicht-`.md` und Pfade außerhalb von `familienkompass.md` / `wissen/*.md` ab; prüft zusätzlich, dass `path.resolve` innerhalb von `root` bleibt. Dies ist die Vertrauensgrenze für Renderer und künftige LLM-Tools.

### Historie
Datei `.history/<id mit / → __>.<ISO-Zeitstempel>.<source>.md`. Zeitstempel ohne `:` (Windows). Sortierung über den Namen. Aufräumen auf 20 nach jedem Schreiben. „Vorherige Version“ = neueste Fassung in der Historie.

### Suche: SQLite FTS5
Virtuelle Tabelle `notes_fts(id UNINDEXED, title, body, tokenize='unicode61 remove_diacritics 2')` als Custom-Migration (`drizzle-kit generate --custom`), weil Drizzle virtuelle Tabellen nicht modelliert. Beim Start: Index leeren und aus den Dateien neu aufbauen (Vault ist klein). Jeder Schreibvorgang aktualisiert die Zeile. Suche: Benutzereingabe in Wörter zerlegen, jedes als Präfix-Term `"wort"*` (Anführungszeichen escaped) – keine FTS-Syntax vom Nutzer, kein Syntaxfehler möglich. Ausschnitt über `snippet()`.

### Darstellung
`react-markdown` ohne `rehype-raw`: HTML in Markdown wird als Text ausgegeben, nicht gerendert. Bearbeiten: einfache `textarea`.

## Risks / Trade-offs

- [Gleichzeitige externe Änderung während die App schreibt] → Ein-Gerät-Annahme; letzte Schreibung gewinnt, Historie enthält den Stand davor.
- [Reindex beim Start skaliert schlecht] → Bei Hunderten Notizen im Millisekundenbereich; bei Bedarf später inkrementell über mtime.
