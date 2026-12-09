# Family Brain

Lokale, datensouveräne KI-Desktop-App für den Familienalltag: Kalender, Aufgaben & Routinen, Familienwissen und ein KI-Chat – alle Daten bleiben auf dem Familienrechner (Ausnahme: LLM-Aufrufe an den selbst gewählten Anbieter).

**Status:** v1 in Entwicklung (Meilensteine M1–M3 umgesetzt, Pilotphase steht aus).

## Installation

1. Neueste Version unter [Releases](https://github.com/lwiedenhoeft/family-brain/releases) herunterladen:
   - **Windows:** `family-brain-<version>-setup.exe` – Windows zeigt eventuell „Der Computer wurde durch Windows geschützt“. Das liegt daran, dass die App (noch) nicht signiert ist: „Weitere Informationen“ → „Trotzdem ausführen“.
   - **Linux:** `family-brain-<version>.AppImage` (ausführbar machen und starten) oder das `.deb`-Paket.
2. Beim ersten Start führt ein Assistent durch die Einrichtung (KI-Key, optional Google-Kalender).
3. Updates kommen automatisch und werden beim Beenden installiert.

Ihre Daten liegen lokal (Windows: `%APPDATA%\Family Brain`, Linux: `~/.config/Family Brain`). Unter *Einstellungen → Backup* sichern Sie sie mit einem Klick.

## Entwicklung

Voraussetzung: Node.js 22 (siehe `.nvmrc`).

```bash
npm install
npm run dev
```

Weitere Befehle (Tests, Migrationen) stehen in [`AGENTS.md`](AGENTS.md). Google-Client, Repo-Secrets, Release und die Prüfungen, die nur ein Mensch machen kann: [`docs/manuelle-pruefungen.md`](docs/manuelle-pruefungen.md).

- Projektbeschreibung: [`projektbeschreibung_family_brain.md`](projektbeschreibung_family_brain.md)
- Spezifikation: [`openspec/`](openspec/) ([OpenSpec](https://github.com/Fission-AI/OpenSpec))

## Lizenz

[AGPL-3.0](LICENSE)
