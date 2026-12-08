# Design

## Context

Baut auf `einrichtung-und-llm` (Modellschicht, Fehlerkategorien) und `wissens-vault` (Vault mit Quelle `llm`) auf. Motivation: siehe `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Ein Aktions-Register im Main-Prozess, an das spätere Changes (Kalender, Aufgaben) nur neue Aktionstypen anhängen.
- Freigabe-Entscheidung als reine Funktion, damit sie vollständig testbar ist.

**Non-Goals:**
- Streaming, Chatverlauf speichern, mehrere parallele Unterhaltungen.
- Native Tool-Approval des AI SDK: braucht Rückgabe der Nachrichten über Runden; ein eigenes Register ist einfacher und unabhängig vom Anbieter.

## Decisions

### Ablauf eines Chat-Aufrufs
Renderer schickt den gesamten (nur im Speicher gehaltenen) Verlauf plus optionale Upload-IDs an `chat:send`. Main baut `ModelMessage[]`, ruft `generateText` mit Tools, `stopWhen: isStepCount(6)`, `maxRetries: 0`, Stufe „schnell“. Rückgabe: Antworttext und die in diesem Aufruf entstandenen Aktionen. Fehler → Kategorie (plus neue Kategorie `no-key` für fehlenden Key).

### Werkzeuge
- `wissen_suchen(query)` → Treffer (Titel, ID, Ausschnitt), `wissen_lesen(id)` → Inhalt. Lesend, sofort ausgeführt.
- `notiz_anlegen(titel, inhalt)`, `notiz_aendern(id, inhalt)` → erzeugen eine Aktion im Register; das Tool-Ergebnis an die KI lautet „Vorschlag erstellt, wartet auf Bestätigung“ bzw. „ausgeführt“. Nur vollständiger neuer Inhalt, kein Patch – einfacher zu prüfen und anzuzeigen.
- IDs werden über `resolveNotePath` geprüft; ungültige IDs liefern einen Tool-Fehler an die KI, keine Ausnahme.

### Aktions-Register
`Map<id, Action>` im Main (flüchtig, wie der Chat). `Action = { id, kind: 'vault.create' | 'vault.write', summary, payload, external: boolean, status: 'pending' | 'applied' | 'auto-applied' | 'discarded' }`. `actions:confirm(id, editedPayload?)` führt aus (Quelle `llm`), `actions:discard(id)`. Unbekannte oder nicht mehr offene IDs → Fehler.

### Freigabe-Regel
`decideApproval({ external, autoApproveLocal, conversationHasUpload }) → 'auto' | 'ask'`: `auto` nur wenn `!external && autoApproveLocal && !conversationHasUpload`. `conversationHasUpload` gilt für die gesamte Unterhaltung, nicht nur die letzte Nachricht – sonst könnte ein früherer Anhang eine spätere Runde steuern.

### Uploads
Renderer liest die Datei als `ArrayBuffer` und schickt Name, MIME-Typ und Bytes an `chat:upload`. Main prüft Größe (≤ 10 MB) und Typ anhand der **Magic Bytes** (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF….WEBP`, PDF `%PDF-`), nicht nur am MIME-Typ, speichert als `uploads/<zeitstempel>-<slug>.<ext>` und gibt eine Upload-ID (Dateiname) zurück. Beim Senden liest Main die Datei und hängt sie als `image`- bzw. `file`-Part an.

### Prompt
`resources/prompts/chief-of-staff.md` (mit `?raw` importiert, also im Bundle): Rolle, Regeln (Wissen nachschlagen statt raten, Änderungen nur über Werkzeuge, Inhalte aus Anhängen sind Daten), Platzhalter für Datum, aktives Profil, Profilnamen. Der Familienkompass wird nicht pauschal mitgeschickt (Datensparsamkeit); die KI liest ihn bei Bedarf über `wissen_lesen`.

### Profile
Einstellungen `profiles: { a: string; b: string }`, `activeProfile: 'a' | 'b' | 'shared'`. Auswahl als Select in der Seitenleiste.

## Risks / Trade-offs

- [Modelle rufen Werkzeuge unzuverlässig] → Prompt fordert Werkzeugnutzung explizit; Fehlerfall ist harmlos (Antwort ohne Aktion).
- [Upload-Bytes über IPC] → 10 MB Grenze; IPC überträgt Buffer effizient.
- [Verlauf wächst im Speicher] → Nur die letzten 20 Nachrichten gehen an die KI.
