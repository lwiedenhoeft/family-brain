# design-system Specification

## Purpose
Legt die einheitliche visuelle Sprache, die semantische Farb- und Kontrastarchitektur, barrierefreie Komponentenregeln und das Erscheinungsbild (Hell/Dunkel/System) für Desktop-App und Website von Family Brain fest.

## Requirements

### Requirement: Einheitliche Farb- und Oberflächen-Tokens für App und Website
Die Desktop-App und die Website (`site/`) SHALL dieselbe warme Papier-und-Tannengrün-Farbpalette als CSS-Tokens im hellen und dunklen Modus nutzen. Jede verwendete semantische Oberflächenfarbe (einschließlich Karten, Seitenleiste und schwebender Popover/Dropdown-Flächen) MUST definiert sein, sodass kein Overlay transparent erscheint.

#### Scenario: Profil- oder Auswahlmenü öffnen
- **WHEN** der Nutzer ein Auswahl- oder Popover-Menü öffnet
- **THEN** hat das Menü einen undurchsichtigen, vom Hintergrund abgehobenen Kartenhintergrund mit lesbarer Schrift im aktiven Farbmodus

#### Scenario: Wiedererkennbarkeit zwischen Website und App
- **WHEN** eine Familie erst die Website (`site/`) besucht und danach die Desktop-App startet
- **THEN** verwenden beide denselben warmen Papierhintergrund, denselben tannengrünen Hauptakzent und dieselbe helle/dunkle Farblogik

### Requirement: Barrierefreier Kontrast und reduzierte Bewegung
Alle Text- und Oberflächenkombinationen des Designsystems SHALL mindestens WCAG-AA-Kontrast (4,5:1 für Fließtext, 3:1 für große Überschriften und UI-Elemente) im hellen wie im dunklen Modus einhalten. Ist auf dem System reduzierte Bewegung aktiviert, MUST die Oberfläche Übergangsanimationen abschalten.

#### Scenario: Kontrast im hellen und dunklen Modus
- **WHEN** die App im hellen oder dunklen Modus angezeigt wird
- **THEN** erreichen Haupttext, gedämpfter Text, Primär-Buttons, Status-Badges sowie Mitglieder- und Kalenderfarben auf ihren jeweiligen Flächen mindestens 4,5:1 Kontrast

#### Scenario: Reduzierte Bewegung
- **WHEN** auf dem Betriebssystem „Bewegung reduzieren“ aktiv ist
- **THEN** laufen keine dekorativen UI-Übergänge oder Animationen ab

### Requirement: Getrennte Farbcodierung für Familienmitglieder und Kalenderquellen
Die App SHALL für die drei Familienprofile (Elternteil A, Elternteil B, Gemeinsam) eine feste, wiedererkennbare Mitgliederpalette verwenden und für fremde Kalenderquellen in der Wochenansicht eine eigene, davon getrennte Kalenderpalette nutzen.

#### Scenario: Aufgaben und Wochenansicht nebeneinander auf dem Dashboard
- **WHEN** das Dashboard Aufgaben einzelner Familienmitglieder und Termine aus mehreren Google-Kalendern anzeigt
- **THEN** verwenden Aufgaben die Farbe des zuständigen Profils
- **AND** Kalendertermine verwenden eigene Kalender-Farbtöne, die nicht fälschlich wie das Profil eines bestimmten Elternteils wirken

### Requirement: Semantische Status-Kennzeichnung
Das Designsystem SHALL getrennte semantische Zustandsfarben für Erfolg, Warnung und Fehler bereitstellen, damit Hinweise, Prüfungen und abgeschlossene Schritte ohne Lesen von Kleingedrucktem unterscheidbar sind.

#### Scenario: Warnung bei Sync-Ordner
- **WHEN** der Datenordner in einem Sync-Ordner liegt
- **THEN** erscheint der Hinweis als deutlich erkennbare Warnung (Warnfarbe und Warn-Symbol) statt als neutraler Textblock

#### Scenario: Abgeschlossener Status
- **WHEN** ein API-Key erfolgreich gespeichert oder ein Kennenlern-Modul abgeschlossen ist
- **THEN** wird der Abschluss in der semantischen Erfolgsfarbe hervorgehoben

### Requirement: Einheitliche App-Komponenten ohne native Browser-Dialoge
Die Oberfläche SHALL für alle Auswahllisten und Bestätigungsabfragen innerhalb der App einheitliche, tastaturbedienbare App-Komponenten statt nativer `<select>`-Felder oder `window.confirm()`-Dialoge verwenden.

#### Scenario: Löschen einer Notiz oder Aufgabe bestätigen
- **WHEN** der Nutzer eine Notiz oder Aufgabe löschen will oder ungespeicherte Änderungen verlassen möchte
- **THEN** öffnet sich ein gestalteter, per Tastatur (`Tab`, `Escape`, `Enter`) bedienbarer Bestätigungsdialog im Designsystem der App statt eines nativen Browser-Popups

#### Scenario: Wiederholung oder Zuständigkeit wählen
- **WHEN** der Nutzer im Aufgabenformular oder in den Einstellungen eine Option aus einer Liste wählt
- **THEN** öffnet sich dieselbe gestaltete Auswahlkomponente wie in der übrigen App

### Requirement: Lesbarkeit von Dashboard, Uhrzeit und Wissens-Notizen
Das Dashboard SHALL die Breite des Desktop-Fensters sinnvoll nutzen, damit alle sieben Spalten der Wochenansicht ohne unnötiges Einklemmen lesbar sind. Uhrzeiten MUST mit tabellarischen Ziffern dargestellt werden, und Markdown-Notizen im Wissens-Vault SHALL eine durchgängige Lesetypografie für Überschriften, Listen, Absätze und Zitate erhalten.

#### Scenario: Wochenansicht im Standardfenster
- **WHEN** die App in der Standardgröße (1200 × 800 px) das Dashboard zeigt
- **THEN** stehen der Wochenansicht mehr als die bisherigen 896 px zur Verfügung und alle sieben Tagesspalten sind gut lesbar

#### Scenario: Wissens-Notiz lesen
- **WHEN** der Nutzer eine Markdown-Notiz im Bereich „Wissen“ öffnet
- **THEN** sind Überschriften, Absätze, Aufzählungen und Hervorhebungen typografisch klar gegliedert, ohne wirkungslose CSS-Klassen

### Requirement: Erscheinungsbild lokal umschaltbar
Die App SHALL das Erscheinungsbild wahlweise am Betriebssystem ausrichten („System“) oder fest auf „Hell“ beziehungsweise „Dunkel“ schalten können. Die Änderung MUST sofort ohne Neustart wirken.

#### Scenario: Wechsel von System auf Dunkel
- **WHEN** der Nutzer in den Einstellungen das Erscheinungsbild auf „Dunkel“ stellt
- **THEN** wechselt die gesamte App sofort in das dunkle Farbschema
- **AND** nach einem Neustart startet die App direkt wieder im dunklen Farbschema

### Requirement: Keine externen Design-Abhängigkeiten oder Datenabflüsse
Das Designsystem in App und Website MUST alle Schriften, Stile und Symbole ausschließlich lokal ausliefern und darf keinerlei externe CDN-, Schrift- oder Tracking-Anfragen auslösen.

#### Scenario: Start der App und Aufruf der Website
- **WHEN** die Desktop-App startet oder eine Seite unter `site/` geladen wird
- **THEN** gehen keine Netzwerkanfragen an externe Schrift- oder Asset-Server raus
