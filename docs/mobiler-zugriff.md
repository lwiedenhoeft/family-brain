# Mobiler Zugriff (Pilot): Einrichtung auf dem Handy

Mit dem mobilen Zugriff sehen Sie Ihre Aufgaben unterwegs in Claude oder ChatGPT, legen neue an, ändern sie und haken sie ab. Das klappt auch, wenn der Familienrechner aus ist. Termine liest die Chat-App direkt aus Ihrem Google-Kalender.

## 1. Am Familienrechner

1. *Einstellungen → Mobiler Zugriff (Pilot)* öffnen, den Hinweis lesen und bestätigen.
2. „Mobilen Zugriff einrichten“ wählen und im Browser bei Notion anmelden. Family Brain legt die Datenbank **„Family Brain – Aufgaben“** an und überträgt Ihre offenen Aufgaben.
3. **Für das zweite Elternteil:** Die Datenbank in Notion öffnen, oben rechts auf „Teilen“ klicken und das zweite Elternteil mit „Kann bearbeiten“ einladen. Ist es schon im selben Notion-Workspace, genügt das ebenfalls.

## 2. Auf jedem Handy

Jedes Elternteil macht das einmal mit seinem eigenen Konto.

**Claude:** In der Claude-App bzw. auf claude.ai unter *Einstellungen → Connectoren*
1. **Notion** verbinden und mit dem eigenen Notion-Konto anmelden.
2. **Google Calendar** verbinden und mit dem Google-Konto anmelden, dessen Kalender Sie nutzen.

**ChatGPT:** Unter *Einstellungen → Apps/Connectoren* Notion und Google Calendar auf dieselbe Weise verbinden. Ob das mit einem persönlichen Konto auch mobil zum Schreiben reicht, prüfen wir im Pilot noch.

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
