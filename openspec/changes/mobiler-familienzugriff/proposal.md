# Proposal

## Why

Eltern möchten unterwegs in ihrer gewohnten Claude- oder ChatGPT-App den Familienalltag organisieren: sehen, was ansteht, Aufgaben anlegen, ändern und abhaken. Der Familienrechner ist dabei oft aus. Ein eigener Cloud-Dienst für Family Brain würde den Betreiber zum Verantwortlichen für die Daten fremder Familien machen und Betriebskosten verursachen. Die Familie hat mit Notion und Google bereits Konten, für die beide Chat-Apps fertige Connectoren anbieten.

## What Changes

Optionaler Pilot nach M3. Die Familie verbindet Family Brain am Desktop einmalig mit **ihrem eigenen Notion-Konto**. Family Brain legt dort eine Datenbank „Family Brain – Aufgaben“ an und gleicht die freigegebenen Aufgaben **in beide Richtungen** ab. Unterwegs nutzen die Eltern in Claude bzw. ChatGPT den **eingebauten Notion-Connector** mit ihrem eigenen Notion-Login, um Aufgaben zu lesen, **anzulegen, zu ändern und zu erledigen**. Termine liest die Chat-App direkt über ihren **eingebauten Google-Kalender-Connector**. Family Brain kopiert dafür keine Termine. Ein LLM-API-Key und ein von uns betriebener Server sind nicht nötig.

Die Desktop-Anmeldung bei Notion läuft über den OAuth-Server von Notions gehostetem MCP-Dienst (`mcp.notion.com`). Er erlaubt öffentliche Clients mit Dynamic Client Registration, PKCE (S256) und Loopback-Redirect, also ohne Client-Secret in der App. Das wurde am 2026-12-09 geprüft. Die klassische Notion-API-OAuth verlangt dagegen ein Client-Secret.

Außerhalb des Piloten:
- Löschen von Aufgaben vom Handy
- Ändern von Wiederholungen vom Handy
- Vault/Notizen, Uploads oder Briefings in Notion
- Kalenderänderungen über Family Brain
- ein eigener Family-Brain-Connector
- Abgleich mehrerer Desktop-Installationen

## Capabilities

### New Capabilities

- `mobile-family-access`: Notion-Verbindung, Freigabe, beidseitiger Aufgabenabgleich, Umgang mit Konflikten und mobilen Eingaben, Trennen und Entfernen der Kopie.

### Modified Capabilities

Keine. Das Verhalten der Aufgabenverwaltung und der Freigaben im Abgleichsfall ist in `mobile-family-access` beschrieben; lokale Bedienung bleibt unverändert.

## Impact

Betroffen sind die Desktop-Einstellungen (neuer Abschnitt „Mobiler Zugriff“), die Aufgabenverwaltung, der Scheduler, eine DB-Migration und eine neue Abhängigkeit (`@modelcontextprotocol/sdk`). Der Pilot erweitert die Datenschutzregel: Freigegebene Aufgabenfelder liegen danach zusätzlich im Notion-Konto der Familie (Speicherort USA). Die Familie wählt das ausdrücklich, und es ist standardmäßig aus. Projektbeschreibung, Produkt-Invarianten in `AGENTS.md` und Einrichtungstexte müssen diese Ausnahme vor dem Pilot abbilden.
