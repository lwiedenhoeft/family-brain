## ADDED Requirements

### Requirement: Optionale E-Mail-Adressen für Termin-Einladungen
In der Einstellungskarte „Erscheinungsbild & Familie“ SHALL jedes Elternteil optional eine E-Mail-Adresse für Google-Kalender-Einladungen eintragen oder wieder leeren können. Ungültige E-Mail-Formate werden abgelehnt; leere Felder schalten die Einladungs-Option auf Kalender-Action-Cards unsichtbar aus.

#### Scenario: Einladungs-E-Mail speichern
- **WHEN** der Nutzer in den Einstellungen für Elternteil B eine gültige E-Mail-Adresse speichert
- **THEN** bleibt sie nach einem Neustart erhalten und steht auf Kalender-Action-Cards als optionale Einladung bereit

#### Scenario: Ungültiges Format abweisen
- **WHEN** der Nutzer eine offensichtlich ungültige Adresse ohne `@` speichern will
- **THEN** lehnt die App die Eingabe mit einem kurzen deutschen Hinweis ab
