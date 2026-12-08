# Tasks

## 1. Vault-Kern

- [x] 1.1 `resolveNotePath` und Slug-Funktion; verifiziert durch Unit-Tests (Traversal, absolut, falsche Endung, Unterordner, Umlaute, Kollision)
- [x] 1.2 Vault-Modul: list, read, create, write(source), delete, Familienkompass-Vorlage; verifiziert durch Unit-Tests auf Temp-Ordner
- [x] 1.3 Historie: Fassung vor write/delete/restore, Aufräumen auf 20, restorePrevious; verifiziert durch Unit-Tests (Fassung entsteht, 21. Änderung → 20, Wiederherstellen erzeugt Fassung, gelöschte Notiz in Historie, Quelle im Dateinamen)

## 2. Suche

- [x] 2.1 Custom-Migration für `notes_fts`, Reindex beim Start, Update bei Schreiben/Löschen, `search(query)` mit escaped Präfix-Termen und Snippet; verifiziert durch Unit-Tests (Treffer mit Ausschnitt, Präfix „Schuh“, Sonderzeichen in Suche ohne Fehler, externe Änderung nach Reindex gefunden)

## 3. IPC und Oberfläche

- [x] 3.1 IPC `vault:list|read|create|write|delete|search|restorePrevious|hasHistory` (Quelle im Main fest `user`); verifiziert durch Typecheck und E2E-Bridge-Shape
- [x] 3.2 Bereich „Wissen“: Liste mit Suche, Ansicht (react-markdown), Bearbeiten, Neu, Löschen mit Bestätigung, „Vorherige Version wiederherstellen“; verifiziert durch E2E: anlegen → bearbeiten → suchen → wiederherstellen, HTML wird nicht gerendert

## 4. Abschluss

- [x] 4.1 Spec-Szenarien abgleichen, `openspec validate wissens-vault --strict`, CI grün; verifiziert durch PR-Beschreibung
