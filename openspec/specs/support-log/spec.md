# support-log Specification

## Purpose
Erleichtert Hilfe im Fehlerfall, ohne dass Familien Dateipfade suchen müssen, und verhindert, dass das Log unbegrenzt wächst.

## Requirements

### Requirement: Log kopieren
Die Einstellungen SHALL einen Button „Log kopieren“ bieten, der die letzten 300 Zeilen des Logs in die Zwischenablage legt.

#### Scenario: Log teilen
- **WHEN** der Nutzer „Log kopieren“ wählt
- **THEN** enthält die Zwischenablage die letzten Log-Zeilen und die App bestätigt „Log kopiert“

### Requirement: Log-Rotation
Ist das Log beim Start größer als 1 MB, SHALL die App es nach `main.1.log` verschieben (ein älteres `main.1.log` wird ersetzt) und neu beginnen.

#### Scenario: Großes Log
- **WHEN** `main.log` beim Start 2 MB groß ist
- **THEN** heißt es danach `main.1.log` und `main.log` ist neu
