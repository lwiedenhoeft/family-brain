# Design

## Context

Family Brain hat keinen eigenen Server. Die Website ist deshalb rein statisch und liegt im selben öffentlichen Repo. Externe Links aus der App laufen bereits über einen nativen Bestätigungsdialog (`target="_blank"` → „Im Browser öffnen?“), siehe `src/main/security.ts`.

## Goals / Non-Goals

**Goals:**
- Website ohne Build-Werkzeug und ohne neue Abhängigkeit; Änderungen sind reines HTML.
- Ein Platzhalter im Impressum kann nie versehentlich online gehen.
- Personenbezogene Angaben des Betreibers fließen nicht durch Claude; der Betreiber trägt sie selbst ein.

**Non-Goals:**
- Static-Site-Generator, Theme, Blog, Suche.
- Rechtsberatung: Die Texte sind ein sorgfältiger Entwurf; der Betreiber prüft sie vor der Veröffentlichung.

## Decisions

- **Drei handgeschriebene HTML-Seiten + eine CSS-Datei in `site/`.** Alternative: Jekyll (GitHub-Pages-Standard) oder Astro. Verworfen: Drei Seiten rechtfertigen keine Vorlagen-Sprache; HTML ist für jeden lesbar und hat keine Build-Fehler.
- **Veröffentlichung per GitHub-Actions-Workflow** (`actions/upload-pages-artifact` + `actions/deploy-pages`), ausgelöst bei Änderungen an `site/` auf `main` und manuell. Alternative: Pages aus `/docs` auf `main`. Verworfen: `docs/` enthält bereits Entwickler-Dokumente, und ohne Workflow gäbe es keinen Platz für die Platzhalter-Prüfung.
- **Platzhalter-Prüfung als erster Workflow-Schritt** (`grep` nach `\[(NAME|ANSCHRIFT|E-MAIL)\]` in `site/`). Schlägt sie fehl, läuft das Deployment nicht; die alte Fassung bleibt online. Dieselbe Prüfung läuft nicht in der normalen CI, sonst wäre `main` bis zum Ausfüllen rot.
- **Adresse:** `https://lwiedenhoeft.github.io/family-brain/`. Die URL der Datenschutzerklärung steht einmal als Konstante in `src/shared/` und wird in Einstellungen und Einrichtung verwendet.
- **Keine externen Ressourcen:** Systemschriften, kein JavaScript. Eine strikte CSP per `<meta>` (`default-src 'self'`) macht das prüfbar.

## Risks / Trade-offs

- [Google akzeptiert `github.io` nicht als verifizierte Domain im OAuth-Zustimmungsbildschirm] → `lwiedenhoeft.github.io` ist eine eigene registrierbare Domain (github.io steht auf der Public Suffix List) und lässt sich in der Search Console per Meta-Tag verifizieren. Klappt das nicht, eigene Domain nachziehen (CNAME-Datei in `site/`, sonst keine Änderung).
- [Datenschutzerklärung veraltet, wenn die App neue Datenflüsse bekommt] → Spec-Requirement verlangt die Ergänzung im selben Change; AGENTS.md bekommt eine Zeile dazu.
- [Rechtliche Lücken im Entwurf] → Betreiber prüft vor dem Ausfüllen der Platzhalter; der Text listet die Rechtsgrundlagen (Art. 6 Abs. 1 lit. a/b/f DSGVO) pro Datenfluss.

## Migration Plan

1. PR mergen: Website liegt im Repo, Workflow bricht wegen Platzhaltern ab (gewollt).
2. Betreiber stellt GitHub Pages auf „GitHub Actions“, füllt Platzhalter aus, pusht → Website online.
3. Betreiber trägt Homepage- und Datenschutz-URL im Google-OAuth-Zustimmungsbildschirm ein und beantragt die Verifizierung.
