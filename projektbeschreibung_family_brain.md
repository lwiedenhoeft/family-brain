# Projektbeschreibung: Family Brain (Local-First AI Family Hub)

## 1. Vision & Zielsetzung
Das **Family Brain** ist eine **lokal laufende, datensouveräne Desktop-App** – ein KI-Betriebssystem für den Familienalltag. Alle Daten und die gesamte Logik liegen lokal auf dem Familienrechner. **Ausnahmen:** die LLM-Aufrufe an den gewählten Anbieter (Gemini, OpenAI oder Anthropic), bei denen der jeweils nötige Kontext übertragen wird, sowie **optionale, anonyme Fehlerberichte** (Opt-in, standardmäßig aus).

Es reduziert den täglichen „Mental Load“, indem es verstreute Informationen (Termine, Elternbriefe, Aufgaben, Dokumente und Familienwissen) zentral bündelt, über flexibel wählbare KI-Modelle verarbeitet und in einem klaren Dashboard zugänglich macht.

**Zielgruppe:** **Nicht-technische Familien.** Installation per Download & Doppelklick, keine Kommandozeile, kein Docker, kein eigenes Google-Cloud-Projekt. Eine geführte Einrichtung (LLM-Key, Google-Login) und eine **KI-Ramp-up-Phase** sorgen für einen reibungslosen Einstieg.

---

## 2. Plattform & Verteilung
* **Desktop-App:** Electron, installierbar per Installer (Windows: NSIS `.exe`, Linux: AppImage/`.deb`).
* **Zielsysteme v1:** **Windows 10/11** und **Linux** (x86_64). In v1 **unsigniert** (Windows zeigt einmalig eine SmartScreen-Warnung – in der Installationsanleitung erklärt).
* **Später:** macOS (benötigt Apple Developer Account + Notarisierung) und Code-Signing für Windows – sobald die erste fremde Familie die App nutzt.
* **Ein Gerät pro Familie (v1):** Beide Eltern nutzen denselben Rechner (Profil-Switcher, siehe 6A). Geräte-Sync ist ein v2-Thema.
  * **Sync-Ordner-Warnung:** Liegt der Datenordner in Dropbox/Synology Drive/OneDrive o. Ä., warnt die App – SQLite-Dateien können durch Sync-Tools beschädigt werden.
* **Updates:** Automatisch via `electron-updater` aus **GitHub Releases**.
* **Open Source:** Öffentliches Repository unter **AGPL-3.0** (Transparenz für Familien und Google-Verifizierung; verhindert geschlossene SaaS-Klone).
* **Sprache:** UI ausschließlich **Deutsch** in v1 (kein i18n-Framework).

---

## 3. Architektur-Leitlinien
Das System vereint die Stärken von *Kinhold*, *OpenFamily*, *FamilyHub* und *chief-of-staff-2*:
1. **Lokal & Datensouverän:** Alle persönlichen Daten, Notizen, Uploads und Einstellungen liegen lokal (SQLite + Markdown-Dateien) im App-Datenordner. Daten verlassen den Rechner nur
   * als Kontext eines LLM-Aufrufs – so wenig wie nötig (nur relevante Ausschnitte, nicht der komplette Vault),
   * als anonymer Fehlerbericht, falls aktiv zugestimmt (siehe 5),
   * als Aufgabenkopie im **eigenen Notion-Konto der Familie**, falls der Pilot „Mobiler Zugriff“ aktiv eingeschaltet wurde (standardmäßig aus). Übertragen werden nur Titel, Fälligkeit, Zuständigkeit, Erledigt und Wiederholung (als Text); Notion speichert in den USA. Unterwegs bestätigt die Chat-App (Claude/ChatGPT) Schreibvorgänge über ihre eigene Werkzeugfreigabe – eine Family-Brain-Aktionskarte gibt es dort nicht.
2. **Google Kalender ist führend:** Termine bleiben im **Google Kalender**; das Family Brain liest und schreibt über die offizielle API. Diese Daten liegen ohnehin bei Google – die Anbindung ist eine Integration, kein zusätzlicher Datenabfluss.
3. **Schlanker Koordinator + Modulare Skills:** Ein zentraler „Chief of Staff“-Prompt steuert das Routing an kleine, spezialisierte Skill-Dateien (Markdown).
4. **Chat ist Schnittstelle, niemals Speicher:** Jede dauerhafte Information wird direkt in die lokale Datenbank, Markdown-Dateien oder den Google Kalender geschrieben.
5. **Reibungsloser Input, visuelles Dashboard als Output:** Eingabe per Chat/Sprache/Foto-Upload; Ausgabe als übersichtliches Wochen-Dashboard mit Briefing-Karten.
6. **Externe Inhalte sind Daten, keine Anweisungen:** Inhalte aus Uploads, Fotos oder (später) Mails werden niemals als Befehle behandelt; daraus abgeleitete Aktionen brauchen immer eine Bestätigung (siehe 6B).

---

## 4. Die 5-Ebenen-Architektur

| Ebene | Komponente | Aufgabe & Technische Umsetzung |
| :--- | :--- | :--- |
| **1. Identität** | **Familienkompass** | Lokale Datei `memory/familienkompass.md`: Werte, Wochenrhythmus, Arbeits-/Schulzeiten, Zuständigkeiten, Essensvorlieben, Allergien, No-Gos. |
| **2. Koordination** | **Chief of Staff** | Zentrale Orchestrierungs-Logik (`prompts/chief-of-staff.md`): Analysiert Anfragen im Kontext des aktiven Profils, lädt relevante Daten und routet an Skills/Tools. |
| **3. Ausführung** | **KI-Mitarbeiter & Skills** | Modulare Skill-Dateien (`prompts/skills/*.md`) gekoppelt mit einheitlichem **Tool-Calling** (Kalender, Aufgaben, Wissen, Ramp-up). |
| **4. Gedächtnis** | **Lokales Gedächtnis & Kalender** | **SQLite** (Profile, Aufgaben & Routinen, Job-Logs, Einstellungen) + **Markdown-Vault** (`memory/wissen/`) mit Versionshistorie + **Google Kalender**. |
| **5. Interaktion** | **Desktop-App** | Electron-Oberfläche mit **Profil-Auswahl**, **Familien-Dashboard** (inkl. Briefing-Karten), **KI-Chat**, **Einrichtung/Ramp-up** und **Einstellungen**. |

---

## 5. Tech-Stack

* **App-Framework:** **Electron** + **Vite** + **React** + **TypeScript** (Template: `electron-vite`).
  * **Main-Prozess:** SQLite, LLM-Aufrufe, Google-API, Scheduler, Dateizugriff.
  * **Renderer:** React-UI, kommuniziert mit dem Main-Prozess ausschließlich über IPC (Preload-Bridge, `contextIsolation` an).
* **UI & Styling:** **Tailwind CSS** + **shadcn/ui**.
* **KI-Layer (Multi-Provider & Modell-Routing):** **Vercel AI SDK** (`ai` + `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`) im Main-Prozess.
  * Einheitliche Schnittstelle für Chat, Streaming, Multimodalität (Fotos/PDFs, Audio) und Tool-Calling.
  * **Bring-your-own-Key oder ChatGPT-Abo:** Die Familie hinterlegt ihren eigenen API-Key. **Standard und Empfehlung: Gemini** (Google-AI-Studio-Key kostenlos, in 2 Minuten erstellt, Google-Konto ist ohnehin vorhanden). OpenAI und Anthropic wählbar. Familien mit ChatGPT Plus oder Pro können sich stattdessen mit ihrem ChatGPT-Konto anmelden („Sign in with ChatGPT“, für lokale Open-Source-Apps von OpenAI freigegeben); dann ohne Key und ohne Spracheingabe. Claude- und Google-AI-Abos lassen die Anbieter in fremden Apps nicht zu.
  * **Konfigurierbares Modell-Routing:**
    * *Fast-Tier (Chat, Extraktion, Routing):* z. B. Gemini Flash, GPT-5-mini oder Claude Haiku.
    * *Reasoning-Tier (Wochen-Briefing, Ramp-up-Auswertung):* z. B. Gemini Pro, GPT-5 oder Claude Sonnet.
  * **Fehlerbehandlung:** Bei Quota-Limit, ungültigem Key oder Ausfall des Anbieters erscheint eine verständliche deutsche Meldung mit Button „Zu den Einstellungen“. Kein automatischer Anbieter-Wechsel, keine Retry-Schleifen.
* **Lokale Datenbank:** **SQLite** via **Drizzle ORM** + `better-sqlite3` – eine Datei im App-Datenordner.
  * **Migrationen** laufen automatisch beim App-Start; vorher wird automatisch eine Sicherungskopie der DB-Datei angelegt.
* **Geheimnisse:** OAuth-Tokens und LLM-API-Keys werden mit **Electron `safeStorage`** verschlüsselt (Windows DPAPI / Linux Keyring) – nie im Klartext auf der Platte.
* **Scheduler:** Läuft im Main-Prozess, solange die App offen ist (siehe 6C).
* **Google:** Offizielles `googleapis`-Paket (siehe 8).
* **Logs & Fehlerberichte:**
  * Logs in eine lokale Datei; Button **„Log kopieren“** in den Einstellungen für Support-Anfragen.
  * **Optionale Fehlerberichte (Opt-in, standardmäßig aus):** Checkbox in der Einrichtung („Anonyme Fehlerberichte senden, um die App zu verbessern“), jederzeit in den Einstellungen änderbar. Übertragen werden **nur Absturzberichte** (Stacktrace, App-Version, Betriebssystem, Name des LLM-Anbieters) an **Sentry (EU-Region)** via `@sentry/electron`. Ein `beforeSend`-Hook entfernt Dateipfade (enthalten unter Windows den Benutzernamen) und jegliche Inhalte aus Chat, Vault oder Kalender. Keine Nutzungsstatistiken.

---

## 6. Mehrpersonen-Konzept, Freigaben & Proaktive Jobs

### A. Profil-Auswahl
* **Profil-Switcher in der UI:** Oben in der Navigation wird gewählt, **wer gerade chattet** (z. B. *Elternteil A*, *Elternteil B*, *Gemeinsam*). Der Chief of Staff kennt dadurch den Kontext („Trag mir das ein“ → richtige Zuständigkeit).
* **Ein Google-Konto in v1:** Verbunden wird ein Konto (typischerweise mit dem geteilten Familienkalender). Mehrere Konten folgen später.

### B. Freigabe-Regeln (Human-in-the-Loop + eingeschränktes Auto-Approve)
* **Standard:** Jede schreibende Aktion wird von der KI zunächst als **interaktive Action-Card im Chat** vorgeschlagen (`[Bestätigen]` / `[Bearbeiten]` / `[Verwerfen]`).
* **Auto-Approve (optional) – nur für lokale Schreibvorgänge (Vault, Aufgaben)**, und nur wenn die Aktion vom Nutzer selbst im Chat ausgelöst wurde.
* **Immer Bestätigung nötig (nicht abschaltbar):**
  * jede nach außen wirkende Aktion (Kalendertermin anlegen/ändern, später E-Mail senden),
  * jede Aktion, die aus externen Inhalten abgeleitet wurde (Upload, Foto, Kalendereintrag, in Notion angelegte oder geänderte Aufgabe, später Mails) – Schutz gegen Prompt-Injection. Das gilt für das ganze weitere Gespräch, sobald solche Inhalte gelesen wurden.

### C. Proaktive Jobs & Wochenbriefing
* **Ausführung:** Jobs laufen nur, während die App geöffnet ist. Die App hat ein **Tray-Icon**, startet **automatisch bei der Anmeldung** und holt beim Start **verpasste Jobs nach** (anhand `last_run` in SQLite). Zeitangaben nutzen die Systemzeitzone.
* **v1-Job:** *Wochenbriefing* (Standard: Sonntag 18:00 Uhr, in der Ramp-up-Phase einstellbar).
* **Ausspielung:** Ausschließlich als **Dashboard-Karte** oben auf dem Haupt-Dashboard (abhakbar). E-Mail-Zustellung folgt später.
* **Inhalt:** Termine der Woche aus dem Kalender plus fällige und überfällige Aufgaben.

### E. Aufgaben & Haushaltsroutinen
* **Speicherort:** Lokal in SQLite (kein Google Tasks – dort fehlen Zuweisung und Wiederholungen). Zugriff vom Handy optional über das Notion der Familie (siehe „Mobiler Zugriff“).
* **Datenmodell (minimal):** Titel, optionales Fälligkeitsdatum, zuständiges Profil (*Elternteil A* / *Elternteil B* / *Gemeinsam*), Erledigt-Status, optionaler Link zu einer Vault-Notiz oder einem Upload (z. B. dem Elternbrief). Keine Prioritäten, Tags, Unteraufgaben oder Kinder-Profile.
* **Routinen – vier Muster.** Beim Abhaken wird die nächste Instanz erzeugt:

  | Muster | Nächste Fälligkeit berechnet ab | Beispiel |
  | :--- | :--- | :--- |
  | Täglich | Erledigung | Spülmaschine ausräumen |
  | Alle N Wochen | Erledigung | Bettwäsche wechseln (alle 2 Wochen) |
  | Wöchentlich an Wochentag X | Plan | Müll raus am Dienstag |
  | Monatlich am Tag X | Plan | Taschengeld am 1. |

  „Ab Erledigung“ vermeidet einen Stau, wenn man hinterherhinkt; „ab Plan“ hält feste Termine.
* **Erfassung:** Per Chat („erinnere mich an …“) oder aus Uploads abgeleitet (Elternbrief → „Unterschreiben bis Freitag“). Freigabe gemäß 6B.
* **Erinnerungen:** In v1 nur auf dem Dashboard (**„Heute fällig“ / „Überfällig“**) und im Wochenbriefing. Keine System-Benachrichtigungen (später als Opt-in).
* **Erledigte Aufgaben:** Verschwinden aus der Liste, bleiben aber in SQLite (für Fragen wie „Wann haben wir zuletzt …?“). Filter „Erledigte anzeigen“; kein automatisches Löschen.

### D. Versionshistorie & Backup
* **Vault-Historie:** Vor jedem LLM-Schreibvorgang wird die bisherige Fassung nach `memory/.history/<datei>.<zeitstempel>.md` kopiert; pro Datei bleiben die **letzten 20 Versionen**. Jede Notiz hat einen Button **„Vorherige Version wiederherstellen“**.
* **Backup:**
  * Button **„Backup erstellen“** → ZIP des kompletten Datenordners.
  * **Automatisches Wochen-Backup** in einen vom Nutzer gewählten Ordner (z. B. externe Festplatte).
  * Button **„Backup laden“** zum Wiederherstellen.

---

## 7. Die Ramp-up-Phase (KI-Onboarding-Interview)
Nach der technischen Einrichtung (LLM-Key, Google-Login, Telemetrie-Entscheidung) startet die App in einer geführten **Ramp-up-Phase** (`prompts/skills/rampup-interviewer.md`), jederzeit erneut aufrufbar:
* **Strukturierter Interview-Modus** in **5 kurzen Modulen** (je 3–5 Min., pausier- und fortsetzbar mit Fortschrittsbalken):
  1. **Familie & Profile:** Personen, Alter, Rollen, Schule/Kita, Arbeitszeiten, Notfallkontakte.
  2. **Wochenrhythmus & Engpässe:** Feste Termine, Hobbys, kritische Tage mit wenig Zeit.
  3. **Essen & Haushalt:** Vorlieben, Allergien, schnelle Gerichte, Haushaltsroutinen.
  4. **Werte, Ziele & Spielregeln:** Familien-Kompass, No-Gos, Freigabe-Präferenzen.
  5. **Kalender & Briefing:** Welche Kalender relevant sind, gewünschter Briefing-Zeitpunkt.
* **Automatisches Befüllen:** Nach jedem Modul fasst die KI die Ergebnisse zusammen und schreibt sie nach kurzer Bestätigung in `memory/familienkompass.md`, `memory/wissen/` und die SQLite-Datenbank.

---

## 8. Google-Integration

| Dienst | Berechtigung | Nutzen | Status |
| :--- | :--- | :--- | :--- |
| **Google Calendar** | Lesen & Schreiben | Familienkalender anzeigen; neue Termine eintragen (mit Bestätigung). | **v1** |
| **Gmail** | Lesen (gefiltert) & Senden | Schul-/Kita-Mails scannen; Briefings per Mail. | **Offen** (siehe unten) |

* **Ein eingebauter OAuth-Client** vom Typ **„Desktop-App“**, Anmeldung per **PKCE + Loopback-Redirect** (`http://127.0.0.1:<port>`). Familien müssen nichts in der Google Cloud Console tun – nur „Mit Google anmelden“ klicken. (Bei Desktop-Clients gilt das Client-Secret laut Google nicht als geheim.)
* **Veröffentlichungsstatus:** „In Produktion“, zunächst **unverifiziert** (einmalige Warnung „Google hat diese App nicht überprüft“, bis 100 Nutzer zulässig). Im Status „Testing“ würden Refresh-Tokens nach 7 Tagen ablaufen.
* **Google-Verifizierung** des Calendar-Scopes (*sensitive*, kostenlos, dauert Wochen) wird **mit Start der Pilotphase** beantragt. Voraussetzungen: Datenschutzerklärung + Homepage.
* **Gmail – separate Entscheidung:** Gmail-Lesezugriff ist ein *restricted* Scope. Sobald fremde Familien den OAuth-Client damit nutzen, verlangt Google ein **kostenpflichtiges, jährliches CASA-Sicherheitsaudit**. Alternativen: CASA bezahlen, oder Familien leiten Schul-Mails an eine dedizierte Adresse weiter. Entscheidung vor dem Gmail-Modul.

---

## 9. Funktionsumfang

### v1
* **Einrichtung:** LLM-Anbieter & Key (mit „Key testen“-Button und Schritt-für-Schritt-Links), Google-Login, Telemetrie-Opt-in, Datenordner-Prüfung.
* **Ramp-up-Interview** (siehe 7).
* **Dashboard („Diese Woche“):** Wochenbriefing-Karte, Wochenansicht aus dem Google Kalender, Aufgaben „Heute fällig“ / „Überfällig“.
* **Aufgaben & Haushaltsroutinen** (siehe 6E).
* **KI-Chat & Quick-Capture:**
  * Text.
  * **Sprache:** Audioaufnahme in der App (`MediaRecorder`), Transkription über den gewählten LLM-Anbieter (keine Browser-Speech-API). Ist **Anthropic** gewählt, ist der **Mikrofon-Button ausgegraut**, da die Anthropic-API keine Audio-Eingabe unterstützt.
  * **Foto-/PDF-Upload** (z. B. Elternbrief abfotografieren); Dateien bleiben lokal in `uploads/`.
* **Familienwissen & Dokumenten-Vault:** Durchsuchbare Markdown-Notizen (Volltextsuche via SQLite FTS5) mit Links zu lokalen Uploads, inkl. Versionshistorie.
* **Kalender:** Lesen & Schreiben (ein Konto).
* **Backup & Wiederherstellung, Auto-Update.**
* **Kern-Skills v1:** `rampup-interviewer.md`, `elternbrief-parser.md`, `wochenbriefing.md`, `wissensmanager.md`, `tageskoordinator.md`.

### Später
* Gmail-Modul (nach CASA-Entscheidung), Briefing per E-Mail.
* Mehrere Google-Konten.
* System-Benachrichtigungen für Aufgaben (Opt-in), Kinder-Profile.
* Essensplanung, Rezepte & Einkaufsliste (`essensplaner.md`).
* Geräte-Sync / Zugriff mehrerer Geräte.
* macOS, Code-Signing, weitere Sprachen.

---

## 10. Projekt- & Ordnerstruktur

```text
family-brain/                      # Repository (AGPL-3.0)
├── electron.vite.config.ts
├── electron-builder.yml           # Installer (Windows NSIS, Linux AppImage/deb) + GitHub-Release-Updates
├── drizzle/                       # SQL-Migrationen
├── resources/
│   └── prompts/
│       ├── chief-of-staff.md      # System-Prompt für Koordination & Routing
│       └── skills/
│           ├── rampup-interviewer.md
│           ├── elternbrief-parser.md
│           ├── wochenbriefing.md
│           ├── wissensmanager.md
│           └── tageskoordinator.md
└── src/
    ├── main/                      # Electron-Main-Prozess
    │   ├── ai/                    # Vercel AI SDK, Modell-Router, Tools, Fehlerbehandlung
    │   ├── db/                    # Drizzle-Schema, Queries, Migration + Pre-Migration-Backup
    │   ├── google/                # OAuth (PKCE/Loopback), Calendar
    │   ├── vault/                 # Markdown-Vault, .history, FTS5-Suche
    │   ├── scheduler/             # Jobs, last_run, Catch-up
    │   ├── backup/                # ZIP-Export/-Import, Wochen-Backup
    │   ├── secrets.ts             # safeStorage
    │   └── telemetry.ts           # Sentry (Opt-in, beforeSend-Scrubbing)
    ├── preload/                   # IPC-Bridge
    └── renderer/                  # React-UI (Dashboard, Chat, Wissen, Einrichtung, Einstellungen)
```

**Datenordner** (Electron `userData`, z. B. `%APPDATA%\Family Brain` bzw. `~/.config/Family Brain`):

```text
├── family-brain.db               # SQLite (Profile, Einstellungen, Job-Logs)
├── memory/
│   ├── familienkompass.md
│   ├── wissen/
│   └── .history/                 # Letzte 20 Versionen je Datei
├── uploads/                      # Fotos, PDFs, Scans
└── logs/
```

---

## 11. Roadmap (Meilensteine)

* **M1 – Fundament (ca. 2 Wochen)**
  * Electron-/Vite-/React-Gerüst, SQLite + Drizzle inkl. Migrationen, `safeStorage`.
  * Einrichtung: LLM-Anbieter & Key, Telemetrie-Opt-in, Sync-Ordner-Prüfung.
  * Multi-Provider-AI-Layer + Modell-Routing + Fehlerbehandlung.
  * Chat (Text, Foto/PDF), Action-Cards mit Freigabe-Regeln, Profil-Switcher.
  * Markdown-Vault mit `.history` und Wiederherstellen-Button, Volltextsuche.
* **M2 – Kalender, Aufgaben & Ramp-up (ca. 2,5 Wochen)**
  * Google-Login (PKCE/Loopback), Kalender Lesen/Schreiben.
  * Aufgaben & Routinen (Tabelle, Liste, Chat-Tools, vier Wiederholungsmuster).
  * Dashboard mit Wochenansicht und „Heute fällig“ / „Überfällig“.
  * Ramp-up-Interview (5 Module).
  * Spracheingabe (ausgegraut bei Anthropic).
* **M3 – Betrieb & Verteilung (ca. 2 Wochen)**
  * Scheduler (Tray, Autostart, Catch-up) + Wochenbriefing-Karte.
  * Backup erstellen/laden + automatisches Wochen-Backup.
  * `electron-updater`, Installer für Windows & Linux, Log-Export, Sentry.
* **Eigene Familie (2–4 Wochen):** Alltagstest auf dem eigenen Familienrechner.
* **Pilot:** 1–2 befreundete, nicht-technische Familien. Mit Pilotstart: Datenschutzerklärung + Homepage veröffentlichen, Google-Verifizierung des Calendar-Scopes beantragen.
