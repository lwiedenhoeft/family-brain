# Tasks

## 1. Website

- [x] 1.1 `site/style.css` und `site/index.html` (Startseite) anlegen: Erklärung, Download-Link auf `releases/latest`, Quellcode-Link, Hinweis zur Google-Warnung, Links auf Datenschutz und Impressum, CSP-Meta `default-src 'self'`. Prüfen: Seite lokal im Browser öffnen, Netzwerk-Tab zeigt nur eigene Anfragen.
- [x] 1.2 `site/datenschutz.html`: Verantwortlicher (Platzhalter), Grundsatz „kein eigener Server“, je ein Abschnitt pro Datenfluss (KI-Anbieter, Google Kalender inkl. Limited Use, Notion, Absturzberichte, Updates, Website), Rechte der Betroffenen. Prüfen: jeder Datenfluss aus dem Spec-Requirement hat einen Abschnitt.
- [x] 1.3 `site/impressum.html` mit Platzhaltern `[NAME]`, `[ANSCHRIFT]`, `[E-MAIL]`. Prüfen: `grep -rE '\[(NAME|ANSCHRIFT|E-MAIL)\]' site/` findet sie.

## 2. Veröffentlichung

- [x] 2.1 Workflow `.github/workflows/pages.yml`: Platzhalter-Prüfung, dann Upload und Deploy; Auslöser Push auf `main` mit Änderungen in `site/` und manuell. Prüfen: `actionlint` bzw. YAML-Check grün; Prüfschritt schlägt lokal mit dem `grep` fehl, solange Platzhalter da sind.
- [x] 2.2 AGENTS.md: Zeile „Neuer Datenfluss → `site/datenschutz.html` im selben Change ergänzen“. Prüfen: Zeile vorhanden.

## 3. Link aus der App

- [x] 3.1 Konstante `PRIVACY_URL` in `src/shared/`, Link „Datenschutzerklärung“ in den Einstellungen und im Schritt „Fehlerberichte“. Prüfen: E2E-Test findet beide Links mit der richtigen URL.

## 4. Menschliche Schritte

- [ ] 4.1 Mensch: Texte prüfen, Platzhalter ausfüllen, GitHub Pages auf „GitHub Actions“ stellen; Website ist unter `https://lwiedenhoeft.github.io/family-brain/` erreichbar.
- [ ] 4.2 Mensch: Google-Cloud-Projekt mit OAuth-Client „Desktop-App“ anlegen, Repo-Secrets `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` setzen, im Zustimmungsbildschirm Homepage- und Datenschutz-URL eintragen, Domain in der Search Console verifizieren, Status „In Produktion“, Verifizierung beantragen.
