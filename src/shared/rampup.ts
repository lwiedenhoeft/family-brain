export const RAMPUP_MODULES = [
  {
    title: 'Familie & Profile',
    topic:
      'Wer gehört zu Ihrer Familie? Wie alt sind die Kinder, welche Schule oder Kita besuchen sie, wann arbeiten Sie, wen ruft man im Notfall an?'
  },
  {
    title: 'Wochenrhythmus & Engpässe',
    topic:
      'Welche Termine gibt es jede Woche, welche Hobbys, wer fährt wen wohin, und an welchen Tagen wird es eng?'
  },
  {
    title: 'Essen & Haushalt',
    topic:
      'Was essen alle gern, was verträgt jemand nicht, was geht schnell, und wer kümmert sich um Wäsche, Einkauf und Putzen?'
  },
  {
    title: 'Werte & Spielregeln',
    topic:
      'Was ist Ihnen als Familie wichtig, was geht gar nicht, und wie soll Family Brain Ihnen Vorschläge machen?'
  },
  {
    title: 'Kalender & Briefing',
    topic:
      'Welche Kalender nutzen Sie (zum Beispiel Familie, Arbeit, Schule), und an welchem Tag und zu welcher Uhrzeit hätten Sie gern den Wochenüberblick?'
  }
] as const

export const isRampupModule = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= RAMPUP_MODULES.length
