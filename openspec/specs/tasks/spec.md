# tasks Specification

## Purpose
Hält die Aufgaben und Haushaltsroutinen der Familie lokal fest, berechnet wiederkehrende Fälligkeiten und zeigt, was heute ansteht.

## Requirements

### Requirement: Aufgaben verwalten
Die App SHALL Aufgaben mit Titel, optionalem Fälligkeitsdatum, zuständigem Profil (Elternteil A, Elternteil B, Gemeinsam) und optionalem Link zu einer Notiz oder einem Upload lokal speichern. Aufgaben können angelegt, bearbeitet, abgehakt und gelöscht werden.

#### Scenario: Aufgabe anlegen
- **WHEN** der Nutzer „Turnbeutel waschen“ fällig morgen für Anna anlegt
- **THEN** erscheint die Aufgabe mit Datum und Zuständigkeit in der Liste

#### Scenario: Leerer Titel
- **WHEN** der Nutzer eine Aufgabe ohne Titel speichern will
- **THEN** wird nichts gespeichert

### Requirement: Erledigte Aufgaben
Abgehakte Aufgaben SHALL aus der Liste verschwinden, aber gespeichert bleiben. Ein Filter „Erledigte anzeigen“ blendet sie ein; erledigte Aufgaben werden nie automatisch gelöscht.

#### Scenario: Abhaken
- **WHEN** der Nutzer eine Aufgabe abhakt
- **THEN** verschwindet sie aus der Liste
- **AND** erscheint wieder, wenn „Erledigte anzeigen“ aktiv ist

### Requirement: Routinen
Eine Aufgabe SHALL eines von vier Wiederholungsmustern haben können. Beim Abhaken einer Routine-Aufgabe MUST die App die nächste Instanz anlegen: „Täglich“ und „Alle N Wochen“ rechnen ab dem Erledigungstag, „Wöchentlich an Wochentag X“ und „Monatlich am Tag X“ ab dem geplanten Fälligkeitsdatum.

#### Scenario: Alle 2 Wochen, verspätet erledigt
- **WHEN** „Bettwäsche wechseln, alle 2 Wochen“ fällig am 1. erst am 5. abgehakt wird
- **THEN** ist die nächste Instanz am 19. fällig

#### Scenario: Wöchentlich, verspätet erledigt
- **WHEN** „Müll raus, wöchentlich dienstags“ fällig Dienstag, den 1. erst am 3. abgehakt wird
- **THEN** ist die nächste Instanz am Dienstag, den 8. fällig

#### Scenario: Monatlich am 31.
- **WHEN** eine Routine „monatlich am 31.“ für den 31. Januar abgehakt wird
- **THEN** ist die nächste Instanz am letzten Tag des Februars fällig

### Requirement: Dashboard
Das Dashboard SHALL den Nutzer mit Namen und Tageszeit begrüßen und oben eine Eingabezeile mit Mikrofon zeigen („Was steht an?“). Eine dort abgeschickte Eingabe MUST im Chat als Nachricht des Nutzers ankommen und dort nach den üblichen Freigabe-Regeln verarbeitet werden. Darunter zeigt das Dashboard offene Aufgaben in zwei Gruppen: „Überfällig“ (Fälligkeit vor heute) und „Heute fällig“. Aufgaben lassen sich dort direkt abhaken.

#### Scenario: Gruppen
- **WHEN** eine Aufgabe gestern und eine heute fällig ist
- **THEN** steht die erste unter „Überfällig“ und die zweite unter „Heute fällig“

#### Scenario: Aufgabe vom Dashboard
- **WHEN** der Nutzer auf dem Dashboard „Freitag Turnbeutel waschen“ eingibt und abschickt
- **THEN** öffnet sich der Chat mit dieser Nachricht
- **AND** die KI schlägt eine Aufgabe für Freitag vor, die nach den Freigabe-Regeln gespeichert wird

#### Scenario: Begrüßung
- **WHEN** das aktive Profil „Anna“ ist und es 8 Uhr morgens ist
- **THEN** beginnt das Dashboard mit „Guten Morgen, Anna“

### Requirement: Aufgaben per Chat
Die KI SHALL offene Aufgaben ohne Rückfrage auflisten und neue Aufgaben vorschlagen können. Vorschläge folgen den Freigabe-Regeln für lokale Änderungen (Action-Card; Auto-Approve nur für eigene Anweisungen ohne Anhang).

#### Scenario: Aus Elternbrief
- **WHEN** der Nutzer ein Foto eines Elternbriefs mit „Unterschreiben bis Freitag“ anhängt
- **THEN** schlägt die KI eine Aufgabe vor, die erst nach Bestätigung gespeichert wird
