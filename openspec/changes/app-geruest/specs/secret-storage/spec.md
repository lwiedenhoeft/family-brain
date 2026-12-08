# Spec Delta

## Purpose

Speichert Geheimnisse wie LLM-API-Keys und OAuth-Tokens verschlüsselt über die Schlüsselverwaltung des Betriebssystems, damit sie nie im Klartext auf der Festplatte liegen.

## ADDED Requirements

### Requirement: Verschlüsselte Ablage
Die App SHALL Geheimnisse ausschließlich verschlüsselt über die Schlüsselverwaltung des Betriebssystems speichern. Ein Geheimnis MUST nie im Klartext in Datenbank, Dateien oder Log erscheinen.

#### Scenario: Geheimnis speichern und lesen
- **WHEN** ein Geheimnis unter einem Namen gespeichert und anschließend gelesen wird
- **THEN** erhält der App-Kern den ursprünglichen Wert zurück

#### Scenario: Kein Klartext auf der Platte
- **WHEN** ein Geheimnis gespeichert wurde
- **THEN** enthält keine Datei im App-Datenordner den Klartext-Wert

### Requirement: Geheimnisse bleiben im App-Kern
Die Oberfläche SHALL Geheimnisse setzen und deren Vorhandensein prüfen können, aber MUST nie den gespeicherten Wert zurückerhalten.

#### Scenario: Vorhandensein prüfen
- **WHEN** die Oberfläche fragt, ob ein Geheimnis gesetzt ist
- **THEN** erhält sie nur „ja“ oder „nein“

### Requirement: Keine Verschlüsselung verfügbar
Ist die Verschlüsselung des Betriebssystems nicht verfügbar (z. B. Linux ohne Schlüsselbund), SHALL die App das Speichern von Geheimnissen verweigern und eine deutsche Meldung mit Lösungshinweis anzeigen, statt unverschlüsselt zu speichern.

#### Scenario: Linux ohne Schlüsselbund
- **WHEN** die Verschlüsselung nicht verfügbar ist und ein Geheimnis gespeichert werden soll
- **THEN** wird nichts gespeichert
- **AND** die Oberfläche zeigt eine Meldung mit Hinweis zur Einrichtung eines Schlüsselbunds

### Requirement: Geheimnis löschen
Die App SHALL ein gespeichertes Geheimnis auf Anfrage vollständig entfernen.

#### Scenario: Löschen
- **WHEN** ein Geheimnis gelöscht wird
- **THEN** meldet die Prüfung auf Vorhandensein danach „nein“
