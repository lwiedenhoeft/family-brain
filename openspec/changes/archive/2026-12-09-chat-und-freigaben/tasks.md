# Tasks

## 1. Kern

- [x] 1.1 Einstellungen `profiles`, `activeProfile`, `autoApproveLocal`; verifiziert durch Unit-Test der Standardwerte
- [x] 1.2 `decideApproval` als reine Funktion; verifiziert durch Unit-Tests aller Kombinationen (extern, Auto-Approve, Anhang)
- [x] 1.3 Aktions-Register (propose, confirm mit optional bearbeitetem Inhalt, discard, Fehler bei unbekannter/erledigter ID), Ausführung über Vault mit Quelle `llm`; verifiziert durch Unit-Tests
- [x] 1.4 Upload-Prüfung (Magic Bytes, 10 MB) und Speicherung; verifiziert durch Unit-Tests (JPEG, PNG, WebP, PDF ok; exe, falscher MIME-Typ mit PNG-Inhalt ok, zu groß abgelehnt)

## 2. KI-Anbindung

- [x] 2.1 Chief-of-Staff-Prompt mit Datum und Profil; Werkzeuge `wissen_suchen`, `wissen_lesen`, `notiz_anlegen`, `notiz_aendern`; `chat.send` mit Verlauf (letzte 20) und Anhängen; Fehlerkategorie `no-key`; verifiziert durch Unit-Tests mit Mock-Modell (Werkzeugaufruf erzeugt Aktion; Auto-Approve schreibt direkt; mit Anhang wird gefragt; ungültige Notiz-ID → Tool-Fehler statt Absturz)
- [x] 2.2 IPC `chat:send`, `chat:upload`, `actions:confirm`, `actions:discard`; verifiziert durch Typecheck und E2E-Bridge-Shape

## 3. Oberfläche

- [x] 3.1 Chat-Seite: Verlauf, Eingabe, „Denkt nach …“, Anhang-Button mit Fehlermeldung, Fehler mit „Zu den Einstellungen“; verifiziert durch E2E (falscher Dateityp, kein Key → Meldung)
- [x] 3.2 Action-Card mit Bestätigen, Bearbeiten, Verwerfen und Statusanzeige; verifiziert durch E2E mit Test-Modell
- [x] 3.3 Profil-Auswahl in der Navigation und Namen + Auto-Approve in den Einstellungen; verifiziert durch E2E (umbenennen, Auswahl bleibt nach Neustart)
- [x] 3.4 Test-Modell für E2E: Umgebungsvariable `FAMILY_BRAIN_TEST_MODEL=1` ersetzt den Anbieter durch ein festes Skript-Modell (nur in nicht gepackten Builds); verifiziert durch E2E-Lauf ohne Netzwerk

## 4. Abschluss

- [x] 4.1 Spec-Szenarien abgleichen, `openspec validate chat-und-freigaben --strict`, CI grün, Review-Kommentare bearbeitet; verifiziert durch PR-Beschreibung
