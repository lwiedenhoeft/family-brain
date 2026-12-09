# Design

## Context

Aufgaben liegen lokal in SQLite (`tasks`). Erledigen setzt `done_at` und legt bei Wiederholungen eine neue Aufgabe mit dem nächsten Termin an. Termine liegen in Google Calendar, das Family Brain nur über die Google-API anspricht. Claude und ChatGPT bieten eingebaute Connectoren für Notion und Google Calendar an; beide nutzen den Login des jeweiligen Elternteils. Bei ausgeschaltetem Desktop erreicht keine Chat-App Family Brain.

## Goals / Non-Goals

**Ziele:**
- Aufgaben unterwegs lesen, anlegen, ändern (Titel, Fälligkeit, Zuständigkeit) und erledigen, ohne laufenden Desktop.
- Kein Server und keine Daten fremder Familien bei uns.
- Termine unterwegs ohne Kopie.

**Nicht-Ziele:**
- Echtzeit-Abgleich
- Löschen und Wiederholungen ändern vom Handy
- Notizen und Uploads
- ein eigener Connector

## Decisions

### Notion als Ablage der Familie
Family Brain schreibt in eine eigene Datenbank im Notion-Konto der Familie. Spalten:
- `Aufgabe` (Titel)
- `Fällig` (Datum)
- `Zuständig` (Auswahl: Name Elternteil A, Name Elternteil B, „Gemeinsam“)
- `Erledigt` (Checkbox)
- `Wiederholung` (Text, nur Anzeige)
- `FB-ID` (Text)
- `Geändert` (Notions „Zuletzt bearbeitet“; entscheidet bei Konflikten)

Die Seiten-ID liefert Notion mit.

*Alternative eigener Dienst (Supabase o. ä.):* verworfen. Wir wären verantwortlich für die Daten fremder Familien, hätten Betriebskosten und müssten einen eigenen OAuth- und MCP-Server bauen.

### Desktop-Anmeldung über Notion-MCP-OAuth
Der Main-Prozess ist ein MCP-Client von `https://mcp.notion.com/mcp`. Anmeldung:
1. Dynamic Client Registration mit dem Loopback-Redirect `http://127.0.0.1:<port>/callback` (Port pro Anmeldung)
2. PKCE S256, `token_endpoint_auth_method: none`
3. Access- und Refresh-Token in safeStorage

Der Loopback-Server folgt dem bestehenden Google-Login (state-Prüfung, einmaliger Callback). Eine Abmeldung widerruft das Token am Revocation-Endpoint.

*Alternative Notion-API-OAuth:* verlangt ein Client-Secret, das in einer öffentlichen App nicht geheim bleibt. *Alternative persönlicher Zugriffstoken:* bleibt als dokumentierter Notausweg, falls der MCP-Dienst ausfällt. Für nicht-technische Familien ist er zu umständlich.

*Folge:* Der Abgleich nutzt die Werkzeuge des Notion-MCP-Dienstes (Suche, Datenbank lesen, Seite anlegen/ändern), nicht die REST-API. Deren Schemas sind für Sprachmodelle gedacht und können sich ändern. Deshalb kapselt ein Adapter (`notion/mcp-table.ts` hinter der Schnittstelle in `notion/table.ts`) genau diese Aufrufe. Tests laufen gegen aufgezeichnete Antworten, und unerwartete Formen führen zu einem klaren Fehler statt zu falschen Daten.

### Abgleich in beide Richtungen
Lokale Aufgaben erhalten `updated_at`. Die Tabelle `notion_links` ordnet Notion-Seite und Aufgabe zu und speichert die Feldwerte, auf die sich beide Seiten beim letzten Abgleich geeinigt haben (Basis für einen Drei-Wege-Abgleich), dazu den Namen in `Zuständig`, den die Zeile dabei hatte. Wird eine Aufgabe lokal gelöscht, bleibt die Zuordnung ohne Aufgabe stehen, bis die Notion-Zeile archiviert ist. Zwischen zwei Notion-Aufrufen kann die Familie am Desktop weiterarbeiten; der Abgleich liest Aufgabe und Zuordnung deshalb nach jedem Aufruf neu, und lokale Änderungen aus dieser Zeit gehen vor. Ein Lauf:
1. **Aufräumen:** Zeilen von Aufgaben, die seit mehr als 14 Tagen erledigt sind oder am Desktop gelöscht wurden, wandern in den Notion-Papierkorb. Die erledigte Aufgabe bleibt lokal. Das geschieht vor dem Lesen, weil eine Abfrage höchstens 100 Zeilen liefert; sind es trotzdem mehr, hält der Abgleich an und der Desktop sagt das.
2. **Neue Notion-Zeilen** ohne `FB-ID`:
   - prüfen und lokal anlegen;
   - die Zuordnung zur Notion-Seiten-ID wird in derselben Transaktion gespeichert;
   - danach wird `FB-ID` in Notion gesetzt.

   Bricht der Lauf vor dem Setzen von `FB-ID` ab, findet der nächste Lauf die Zuordnung über die Seiten-ID. So entsteht keine doppelte Aufgabe. Eine Zeile mit unserer `FB-ID`, aber ohne Zuordnung (Abbruch nach dem Anlegen in Notion), wird übernommen statt importiert; ohne Basis gewinnt die neuere Seite. Gehört die `FB-ID` zu einer gelöschten Aufgabe, wandert die Zeile in den Papierkorb.
3. **Geänderte Felder:** Jedes Feld wird mit der Basis verglichen. Nur in Notion geändert → lokal übernehmen; nur lokal geändert → nach Notion schreiben.
4. **Konflikt:** Wurde dasselbe Feld auf beiden Seiten geändert, gewinnt die neuere Änderung. Der Desktop zeigt einen Hinweis mit beiden Werten.
5. **Erledigt in Notion** ruft `tasks.complete()` auf. Eine daraus entstehende Folgeaufgabe wird als neue Zeile angelegt.
6. **Archivierte oder gelöschte Zeilen** werden wieder angelegt, weil Löschen nur am Desktop geht. Das Löschen am Desktop verschiebt die Zeile in den Notion-Papierkorb.
7. **Namensänderung:** Werden die Elternnamen am Desktop geändert, ergänzt der Desktop die Auswahlliste in Notion um die neuen Namen (die alten bleiben, sonst leert Notion die Zeilen) und schreibt die Zeilen auf die neuen Namen um. Solange eine Zeile noch den zuletzt abgeglichenen Namen trägt, gilt die alte Zuständigkeit; das übersteht auch einen Neustart und vertauschte Namen. Die Namen müssen verschieden sein, dürfen nicht „Gemeinsam“ heißen und kein Komma enthalten.

Auslöser des Abgleichs:
- App-Start
- alle 5 Minuten im bestehenden Scheduler-Tick
- nach jeder lokalen Aufgabenänderung (entprellt; eine Änderung während eines Laufs bekommt einen eigenen Lauf, Schreibvorgänge des Abgleichs selbst nicht)

Ein Lauf zur Zeit; auch „Spalten wiederherstellen“ läuft darin. Konflikthinweise bleiben stehen, bis die Familie sie ausblendet.

### Prüfung mobiler Eingaben
Notion-Inhalte sind Daten. Eine Zeile wird nur übernommen, wenn diese Bedingungen gelten:
- der Titel ist nicht leer, höchstens 200 Zeichen lang (dieselbe Grenze gilt am Desktop) und ohne Steuerzeichen;
- `Fällig` ist leer oder ein gültiges Datum;
- `Zuständig` ist einer der drei Werte.

Ungültige Zeilen bleiben unverändert und erscheinen in der Hinweisliste am Desktop. Weil Notion von Dritten bearbeitet werden kann, gelten in Notion entstandene oder geänderte Titel im Chat als externe Inhalte. Die Markierung sitzt an der Aufgabe selbst (`tasks.external`), geht auf die nächste Wiederholung über und bleibt nach dem Beenden des mobilen Zugriffs. `aufgaben_auflisten` markiert den Zug, wenn eine solche Aufgabe in der Antwort ist; die Markierung gilt für den Rest des Gesprächs, und Auto-Approve greift dann nicht.

### Bestätigung unterwegs
Family Brain kann auf dem Handy keine eigene Aktionskarte zeigen. Die Bestätigung leistet dort die Werkzeugfreigabe der jeweiligen Chat-App. Die Einrichtungsanleitung empfiehlt, Schreibzugriffe nicht dauerhaft freizugeben. Die Spec verlangt hier deshalb weniger als die Invariante für Desktop-Aktionen, und die Projektbeschreibung muss das als Ausnahme benennen.

### Termine
Kein Abgleich: Die Chat-App liest Google Calendar mit dem Konto des Elternteils. Family Brain dokumentiert nur die Einrichtung des Connectors.

### Trennen
„Mobilen Zugriff beenden“ fragt, ob die Notion-Datenbank in den Notion-Papierkorb verschoben werden soll. Danach widerruft die App das Token, löscht die lokalen Zuordnungen und die gemerkte Datenbank und behält die Aufgaben. Ohne Entfernen bleibt die Kopie im Notion der Familie; ein späteres Einrichten legt eine neue Datenbank an. Der Dialog sagt das ausdrücklich. Ist Notion nicht erreichbar, endet der Zugriff trotzdem, und der Desktop bittet, die Kopie selbst zu löschen.

Lehnt Notion die Anmeldung ab (abgelaufen oder widerrufen), bleibt der mobile Zugriff an und der Desktop bittet um eine neue Anmeldung. Ein Backup enthält weder die Anmeldung noch die Zuordnungen; nach einer Wiederherstellung ist der mobile Zugriff aus.

## Risks / Trade-offs

- **MCP-Werkzeuge ändern sich:** Der Adapter ist die einzige Stelle, an der Notion-Formen bekannt sind. Die Aufzeichnungen werden mit jedem Notion-MCP-Update neu geprüft, und der Desktop meldet „Notion-Abgleich gestört“ statt still zu scheitern.
- **Spalten umbenannt oder gelöscht:** Der Abgleich prüft das Schema vor jedem Lauf und hält bei Abweichung an. Der Desktop bietet an, die Spalten wiederherzustellen.
- **Notion-Connector sieht mehr:** Der Connector der Chat-App hat Zugriff auf den Workspace des Elternteils, nicht nur auf unsere Datenbank. Das liegt außerhalb unseres Einflusses und wird in der Einrichtung erklärt.
- **Speicherort USA:** Das ist eine bewusste Wahl der Familie, und der Einrichtungsdialog nennt es.
- **Beide Eltern brauchen Zugriff:** Beide müssen Mitglieder desselben Workspace sein oder die Datenbank geteilt bekommen. Die Einrichtung führt durch das Teilen.
- **ChatGPT:** Ob der Notion-Connector bei persönlichen Konten mobil schreiben darf, ist offen. Die Abnahme bleibt bis zum Gerätenachweis offen.
