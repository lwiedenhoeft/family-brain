## MODIFIED Requirements

### Requirement: Automatische Updates
Eine installierte App SHALL beim Start und danach alle 6 Stunden nach dem neuesten Release auf GitHub suchen, es im Hintergrund laden und spätestens beim Beenden installieren. Die Einstellungen zeigen die aktuelle Version sowie den Update-Zustand. Fehler bei automatischen Hintergrund-Prüfungen MUST still ins Log geschrieben werden.

#### Scenario: Update bereit
- **WHEN** eine neue Version geladen wurde
- **THEN** zeigen die Einstellungen „Update auf <Version> bereit“ mit dem Hinweis, dass es beim Beenden oder sofort per Button installiert werden kann

#### Scenario: Stiller Fehler im Hintergrund
- **WHEN** eine automatische Hintergrund-Prüfung ohne Internetverbindung fehlschlägt
- **THEN** wird der Fehler nur ins Log geschrieben und kein Fehlerbanner in der Oberfläche angezeigt

## ADDED Requirements

### Requirement: Sichtbare Update-Benachrichtigung in der Oberfläche
Sobald ein neues Update geladen wird oder zur Installation bereitliegt, SHALL die App den Nutzer live über ein ruhiges Banner oberhalb des Inhaltsbereichs informieren, ohne dass dieser erst die Einstellungen öffnen muss. Das Banner lässt sich für die jeweilige Version während der laufenden Sitzung mit „Später“ ausblenden; ein dezenter Hinweis an der Versionsanzeige bleibt sichtbar.

#### Scenario: Update geladen während App im Hintergrund lief
- **WHEN** die App geöffnet ist und ein neues Update fertig heruntergeladen wurde
- **THEN** erscheint das Update-Banner mit der Zielversion und dem Button „Jetzt aktualisieren & neu starten“

#### Scenario: Banner mit „Später“ schließen
- **WHEN** der Nutzer im Update-Banner „Später“ wählt
- **THEN** verschwindet das Banner, das Update bleibt aber für das Beenden und in den Einstellungen weiter bereit

#### Scenario: Neue Version nach „Später“
- **WHEN** der Nutzer Version 0.2.0 mit „Später“ ausgeblendet hat und in derselben Sitzung Version 0.3.0 bereitliegt
- **THEN** erscheint das Banner für Version 0.3.0 erneut

### Requirement: Manuelles Prüfen und sofortiges Aktualisieren per Button
In den Einstellungen SHALL ein Button „Nach Updates suchen“ jederzeit das neueste verfügbare Release prüfen und bei Fund direkt herunterladen, ohne dass der Nutzer die App neu installieren muss. Sobald ein Update bereitliegt, startet „Jetzt aktualisieren & neu starten“ (im Banner und in den Einstellungen) die direkte Installation und den Neustart.

#### Scenario: Manuell nach Updates suchen – aktuell
- **WHEN** der Nutzer auf „Nach Updates suchen“ klickt und keine neuere Version existiert
- **THEN** zeigt die App „Family Brain ist auf dem neuesten Stand“

#### Scenario: Manuell nach Updates suchen – neuere Version verfügbar
- **WHEN** der Nutzer auf „Nach Updates suchen“ klickt und auf GitHub eine neuere Version vorliegt
- **THEN** lädt die App diese neueste Version direkt herunter (mit sichtbarem Fortschritt) und bietet anschließend „Jetzt aktualisieren & neu starten“ an

#### Scenario: Fehler bei manueller Prüfung
- **WHEN** der Nutzer auf „Nach Updates suchen“ klickt und GitHub nicht erreichbar ist
- **THEN** zeigt die Oberfläche eine verständliche deutsche Fehlermeldung neben dem Button

#### Scenario: Erneute Prüfung eines bereits geladenen Updates
- **WHEN** Version 0.2.0 bereitliegt und ein manueller Recheck dieselbe Version als verfügbar meldet
- **THEN** bleibt sie ohne erneute sichtbare Ladephase installierbar

#### Scenario: Fehlgeschlagene Prüfung bei bereitliegendem Update
- **WHEN** ein manueller Recheck bei bereits geladenem Update offline fehlschlägt
- **THEN** erscheint ein verständlicher Prüfhinweis und das geladene Update bleibt installierbar

#### Scenario: Prüfung während laufendem Download
- **WHEN** ein Download noch läuft und eine weitere Prüfung angefordert wird
- **THEN** startet keine konkurrierende Prüfung oder weiterer Download

### Requirement: Sicherer In-Place-Neustart ohne Datenverlust
Beim Auslösen von „Jetzt aktualisieren & neu starten“ MUST die App offene ungespeicherte Notizen vorher per Dialog abfragen, den Tray-Schutz (`hideOnClose`) für den Neustart aufheben, das Update ohne Neuinstallation einspielen und alle lokalen Daten (Datenbank, Wissen, Uploads, Geheimnisse) erhalten.

#### Scenario: Ungespeicherte Notiz vor Neustart
- **WHEN** im Bereich „Wissen“ ungespeicherte Änderungen offen sind und der Nutzer im Banner „Jetzt aktualisieren & neu starten“ klickt
- **THEN** fragt die App vor dem Neustart nach, ob die ungespeicherten Änderungen verworfen werden sollen

#### Scenario: Installationsstart schlägt fehl
- **WHEN** der Installationsstart fehlschlägt und die App geöffnet bleibt
- **THEN** bleiben Datenbank, Dienste und Tray-Verhalten funktionsfähig und die Oberfläche zeigt einen Fehler

#### Scenario: Entwicklungs-Build ohne Installer
- **WHEN** die App nicht als installierte Version läuft (Entwicklungsmodus)
- **THEN** sind Update-Buttons deaktiviert mit dem Hinweis, dass automatische Updates nur in der installierten App aktiv sind
