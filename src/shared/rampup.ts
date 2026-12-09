export const RAMPUP_MODULES = [
  { title: 'Familie & Profile', topic: 'Wer gehört zur Familie, Alter der Kinder, Schule/Kita, Arbeitszeiten der Eltern, Notfallkontakte.' },
  { title: 'Wochenrhythmus & Engpässe', topic: 'Feste Termine, Hobbys, Fahrdienste, Tage, an denen es eng wird.' },
  { title: 'Essen & Haushalt', topic: 'Lieblingsessen, Allergien und Unverträglichkeiten, schnelle Gerichte, Haushaltsroutinen und wer was macht.' },
  { title: 'Werte & Spielregeln', topic: 'Was der Familie wichtig ist, No-Gos, wie die KI Vorschläge machen soll.' },
  { title: 'Kalender & Briefing', topic: 'Welche Kalender wichtig sind und wann ein Wochenüberblick hilfreich wäre.' }
] as const

export const isRampupModule = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= RAMPUP_MODULES.length
