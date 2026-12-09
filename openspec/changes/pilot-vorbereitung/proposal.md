# Proposal

## Why

Für den Pilot mit fremden Familien und die Google-Verifizierung des Calendar-Scopes braucht Family Brain eine öffentliche Homepage mit Datenschutzerklärung (Projektbeschreibung, Abschnitt 8 und Roadmap „Pilot“). Ohne beides lässt sich die Verifizierung nicht beantragen, und Familien können nicht nachlesen, welche Daten wohin gehen.

Meilenstein: **Pilot** (nach M3 und dem Alltagstest in der eigenen Familie).

## What Changes

- Statische Website auf GitHub Pages (Deutsch) mit drei Seiten: Startseite, Datenschutzerklärung, Impressum.
- Startseite: was die App tut, für wen, Download-Link auf GitHub Releases, Link zum Quellcode, Hinweis zum Google-Warnhinweis „nicht überprüft“.
- Datenschutzerklärung beschreibt jeden Datenfluss der App: KI-Anbieter (inkl. Fotos, PDFs, Sprachaufnahmen), Google Kalender (inkl. Erklärung zur „Limited Use“-Regel der Google API Services User Data Policy), Notion (nur bei mobilem Zugriff), Absturzberichte (Sentry EU, nur Opt-in), Update-Prüfung (GitHub), die Website selbst (GitHub Pages).
- Impressum und Verantwortlicher als Platzhalter (`[NAME]`, `[ANSCHRIFT]`, `[E-MAIL]`); der Betreiber trägt sie selbst ein. Veröffentlichen schlägt fehl, solange Platzhalter enthalten sind.
- Die App verlinkt die Datenschutzerklärung in den Einstellungen und im Schritt „Fehlerberichte“ der Einrichtung.

Nicht im Scope:
- Eigene Domain (später möglich, falls Google die github.io-Adresse nicht akzeptiert).
- Englische Fassung (erst, falls Google sie bei der Verifizierung verlangt).
- Den Verifizierungsantrag bei Google selbst und das Ausfüllen des OAuth-Zustimmungsbildschirms (menschliche Schritte, in tasks.md als solche markiert).
- Cookie-Banner, Analytics, Kontaktformular (die Website setzt nichts davon ein).

## Capabilities

### New Capabilities
- `projekt-website`: öffentliche Website mit Startseite, Datenschutzerklärung und Impressum, ihre Veröffentlichung und die Verlinkung aus der App.

### Modified Capabilities
(keine)

## Impact

- Neuer Ordner `site/` (statisches HTML + CSS, keine Build-Abhängigkeit).
- Neuer GitHub-Actions-Workflow für GitHub Pages mit Platzhalter-Prüfung.
- Renderer: Link in Einstellungen und Einrichtung (öffnet im Browser über den bestehenden Weg für externe Links).
- Repo-Einstellung: GitHub Pages auf „GitHub Actions“ stellen (menschlicher Schritt).
