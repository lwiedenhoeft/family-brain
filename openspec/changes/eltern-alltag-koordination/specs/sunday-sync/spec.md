## ADDED Requirements

### Requirement: Geführter Sonntags-Sync aus der Briefing-Karte
Auf einer sichtbaren Wochenbriefing-Karte SHALL ein optionaler Button „Woche gemeinsam durchgehen“ einen ruhigen 4-Schritte-Abgleich öffnen: (1) Engpässe & Hol-/Bring-Termine der nächsten 7 Tage, (2) überfällige und offene Aufgaben schnell zuweisen, verschieben oder abhaken, (3) volle Abende prüfen (inkl. Essensplan, sofern genutzt), (4) Vorlauf-Hinweise der nächsten Wochen.

#### Scenario: Sonntags-Sync starten und durchlaufen
- **WHEN** ein Wochenbriefing auf dem Dashboard sichtbar ist und die Eltern „Woche gemeinsam durchgehen“ wählen
- **THEN** öffnet sich der 4-Schritte-Abgleich mit klaren Navigationsknöpfen „Zurück“ und „Weiter“ sowie jederzeit „Schließen“

#### Scenario: Aufgabe direkt im Sync umverteilen
- **WHEN** im Schritt „Aufgaben“ eine überfällige Aufgabe auf das andere Elternteil oder ein neues Datum umgestellt wird
- **THEN** speichert die App die Änderung sofort lokal, ohne den Sync-Dialog zu schließen

### Requirement: Abschluss markiert Briefing auf Wunsch als erledigt
Am Ende des 4-Schritte-Abgleichs SHALL die App eine knappe Zusammenfassung der geänderten Punkte zeigen und anbieten, das Wochenbriefing mit „Abgleich abschließen“ als gelesen auszublenden. Änderungen an Kalendern bleiben auch aus dem Sync heraus bestätigungspflichtig.

#### Scenario: Abgleich abschließen
- **WHEN** die Eltern im letzten Schritt „Abgleich abschließen“ wählen
- **THEN** schließt sich der Dialog und das aktuelle Wochenbriefing wird als gelesen markiert
