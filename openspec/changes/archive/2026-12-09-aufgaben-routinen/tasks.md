# Tasks

## 1. Kern

- [x] 1.1 Datumshilfen und `nextDue` als reine Funktionen; verifiziert durch Unit-Tests aller Spec-Szenarien inkl. 31. Januar → Februarende, Schaltjahr, Jahreswechsel, Sommerzeit
- [x] 1.2 Tabelle `tasks` + Migration; Modul mit create, update, complete (Transaktion mit Folgeinstanz), delete, list(open|all), dueBuckets(today); verifiziert durch Unit-Tests (Abhaken mit Routine, Erledigte bleiben, Gruppen überfällig/heute, leerer Titel abgelehnt)

## 2. Chat und IPC

- [x] 2.1 `ActionView` als Union, Aktion `task.create`, Werkzeuge `aufgaben_auflisten` und `aufgabe_anlegen` mit zod-Validierung; verifiziert durch Unit-Tests (Vorschlag, Auto-Approve, ungültiges Datum → Tool-Fehler)
- [x] 2.2 IPC `tasks:list|create|update|complete|delete|dueBuckets`; verifiziert durch Typecheck und Bridge-Shape

## 3. Oberfläche

- [x] 3.1 Bereich „Aufgaben“ (Liste, Formular, Abhaken, Löschen, „Erledigte anzeigen“); Action-Card für Aufgaben; verifiziert durch E2E (anlegen, abhaken, Filter, Routine erzeugt Folgeinstanz)
- [x] 3.2 Dashboard mit „Überfällig“ und „Heute fällig“; verifiziert durch E2E

## 4. Abschluss

- [x] 4.1 Spec-Szenarien abgleichen, `openspec validate aufgaben-routinen --strict`, CI grün, Review-Kommentare bearbeitet
