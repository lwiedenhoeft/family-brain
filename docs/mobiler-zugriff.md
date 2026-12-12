# Mobiler Zugriff (Pilot): Einrichtung auf dem Handy

Mit dem mobilen Zugriff sehen Sie Ihre Aufgaben unterwegs auf dem Handy, legen neue an, ändern sie und haken sie ab. Das klappt auch, wenn der Familienrechner aus ist. Termine liest die Handy-App direkt aus Ihrem Google-Kalender.

Family Brain führt Sie Schritt für Schritt durch die Einrichtung: im Ersteinrichtungs-Assistenten (Schritt „Auf dem Handy“, mit „Später“ überspringbar) oder jederzeit unter *Einstellungen → Kalender & Mobil → Mobiler Zugriff*. Solange der mobile Zugriff aus ist, steht unter „Aufgaben“ außerdem ein kleiner Hinweis mit „Einrichten“.

## Welche Handy-App?

| App | Aufgaben | Termine | Hinweis |
|---|---|---|---|
| **Claude** (empfohlen) | lesen, anlegen, ändern, abhaken | über den Google-Calendar-Connector | kein API-Key nötig |
| **ChatGPT** (OpenAI) | lesen; schreiben je nach Konto | über den Google-Calendar-Connector | fehlt der Schreibzugriff, in der Notion-App abhaken |
| **Gemini** (Google) | in der kostenlosen Notion-App (oder ergänzend in Claude) | direkt in Gemini über Google Workspace | Gemini hat keinen eingebauten Notion-Connector |

Jedes Elternteil kann eine andere App nutzen. Über „Einrichtungs-Hilfe öffnen“ zeigt Family Brain die Anleitung jederzeit wieder, ohne Notion neu zu verbinden.

## 1. Am Familienrechner

1. **App wählen und einverstanden sein.** Der Assistent zeigt, was übertragen wird. Erst nach Ihrer Bestätigung geht es weiter.
2. **Mit Notion verbinden.** Im Browser bei Notion anmelden und „Family Brain“ freigeben. Noch kein Notion-Konto? Der Link „Kostenlos anlegen“ öffnet die Registrierung bei Notion. Family Brain legt die Datenbank **„Family Brain – Aufgaben“** an und überträgt Ihre offenen Aufgaben.
3. **Handy verbinden.** Der Assistent zeigt die zwei, drei Schritte für die gewählte App und einen QR-Code zum Scannen mit dem Handy. Der QR-Code wird auf Ihrem Rechner erzeugt; dafür geht nichts ins Internet.
4. **Zweites Elternteil einladen.** „Datenbank in Notion zum Teilen öffnen“ wählen, in Notion oben rechts auf „Teilen“ klicken und das zweite Elternteil mit „Kann bearbeiten“ einladen. Ist es schon im selben Notion-Workspace, genügt das ebenfalls.
5. **Kurz prüfen.** Auf dem Handy eine Aufgabe anlegen, z. B. „Test vom Handy“, und am Rechner „Jetzt prüfen“ wählen. Kommt sie an, ist alles verbunden; die Testaufgabe lässt sich direkt wieder löschen.

## 2. Auf jedem Handy

Jedes Elternteil macht das einmal mit seinem eigenen Konto.

**Claude:** In der Claude-App bzw. auf claude.ai unter *Einstellungen → Connectoren*
1. **Notion** verbinden und mit dem eigenen Notion-Konto anmelden.
2. **Google Calendar** verbinden und mit dem Google-Konto anmelden, dessen Kalender Sie nutzen.
3. Die fertige Anweisung aus Family Brain („Anweisung kopieren“) als neues Projekt „Familie“ einfügen.

**ChatGPT:** Unter *Einstellungen → Apps & Connectoren* Notion und Google Calendar auf dieselbe Weise verbinden und die fertige Anweisung als Projekt oder erste Nachricht einfügen. Ob ein persönliches Konto auch mobil schreiben darf, prüfen wir im Pilot noch; sonst haken Sie Aufgaben in der Notion-App ab.

**Gemini:** In der Gemini-App unter *Erweiterungen* **Google Workspace** einschalten, dann kennt Gemini Ihre Termine. Für Aufgaben den QR-Code scannen: Er öffnet „Family Brain – Aufgaben“ in der Notion-App. Am besten als Verknüpfung auf den Startbildschirm legen.

### Die fertige Anweisung

Family Brain setzt Ihre Namen ein. Für die Eltern „Anna“ und „Ben“ lautet sie:

> Du hilfst unserer Familie mit den Aufgaben in der Notion-Datenbank „Family Brain – Aufgaben“.
> Die Spalte „Zuständig“ kennt nur „Anna“, „Ben“ und „Gemeinsam“ (für beide).
> Neue Aufgaben bekommen einen Titel, eine Zuständigkeit und, wenn genannt, ein Fälligkeitsdatum. Die Spalten „FB-ID“ und „Wiederholung“ nie ändern.
> Frag vor jeder Änderung an der Datenbank kurz nach und warte auf mein Okay.

## 3. So fragen Sie unterwegs

- „Was steht morgen in meinem Kalender?“
- „Welche Aufgaben sind in *Family Brain – Aufgaben* offen?“
- „Leg in *Family Brain – Aufgaben* an: Geschenk für Lena kaufen, fällig Freitag, zuständig Gemeinsam.“
- „Hake *Turnbeutel waschen* in *Family Brain – Aufgaben* ab.“

Nennen Sie die Datenbank ausdrücklich. Der Notion-Connector sieht Ihren ganzen Notion-Workspace, nicht nur diese Datenbank.

## Wichtig

- **Schreibzugriffe nicht dauerhaft erlauben.** Die Chat-App fragt vor jeder Änderung in Notion nach. Bestätigen Sie jedes Mal einzeln; „Immer erlauben“ schaltet diese Sicherung ab.
- **Zuständig** muss genau einer der Namen aus der Auswahlliste sein (die Elternnamen aus Family Brain oder „Gemeinsam“). Andere Werte übernimmt Family Brain nicht und zeigt sie am Rechner als Hinweis an.
- **Spalten nicht umbenennen oder löschen.** Sonst hält der Abgleich an; Family Brain bietet dann „Spalten wiederherstellen“ an.
- **Löschen geht nur am Rechner.** Eine in Notion gelöschte Zeile legt Family Brain beim nächsten Abgleich wieder an.
- **Wiederholungen** ändern Sie am Rechner; die Spalte „Wiederholung“ in Notion ist nur Anzeige.
- In Notion stehen alle offenen Aufgaben. Erledigte bleiben dort zwei Wochen sichtbar, aber nur solche, die nach dem Einrichten erledigt wurden. Ältere erledigte Aufgaben bleiben nur am Rechner.
- Der Rechner gleicht beim Start, alle 5 Minuten und nach Änderungen ab. Was Sie unterwegs eintragen, erscheint am Rechner, sobald er das nächste Mal läuft.
