// Ce que tu suis. Modifie ce fichier pour ajouter ou retirer une équipe.
// Les `match` sont des expressions appliquées au nom renvoyé par chaque API.

export const WINDOW = { pastDays: 60, futureDays: 150 }

// football-data.org : `teams: null` = tous les matchs de la compétition
export const FOOTBALL = [
  { code: 'FL1', name: 'Ligue 1', teams: [/^paris saint-germain/i, /marseille/i, /^toulouse/i] },
  { code: 'CL', name: 'Ligue des champions', teams: null },
  { code: 'PD', name: 'Liga', teams: [/^real madrid/i, /^fc barcelona/i, /atl[eé]tico de madrid/i] },
  { code: 'PL', name: 'Premier League', teams: [/^manchester city/i, /^liverpool/i, /^arsenal/i] },
  { code: 'BL1', name: 'Bundesliga', teams: [/bayern/i] },
  { code: 'EC', name: 'Euro', teams: [/^france$/i, /^spain$/i, /^germany$/i, /^portugal$/i, /^england$/i] },
  { code: 'WC', name: 'Coupe du monde', teams: null },
]

// Highlightly : `names` = orthographes essayées dans l'ordre jusqu'à trouver des matchs
export const HIGHLIGHTLY = [
  { id: 'toulouse', sport: 'rugby', label: 'Stade Toulousain', names: ['Toulouse', 'Stade Toulousain'], leagues: /top 14|champions cup/i },
  { id: 'ubb', sport: 'rugby', label: 'UBB', names: ['Bordeaux Begles', 'Bordeaux-Begles', 'Bordeaux Bègles', 'Union Bordeaux Begles'], leagues: /top 14|champions cup/i },
  { id: 'france-rugby', sport: 'rugby', label: 'France (rugby)', names: ['France'] },
  { id: 'france-volley', sport: 'volleyball', label: 'France (volley)', names: ['France'] },
  { id: 'japon-volley', sport: 'volleyball', label: 'Japon (volley)', names: ['Japan'] },
  { id: 'osaka', sport: 'volleyball', label: 'Osaka Bluteon', names: ['Osaka Bluteon', 'Osaka Blueteon'] },
]
// Équipes féminines, jeunes et à 7 : écartées.
export const HIGHLIGHTLY_EXCLUDE = /women|\bW$|\bU-?\d\d\b|\b7s\b|sevens/i
export const NATIONS_LEAGUE = {
  id: 'nations-league',
  league: 'UEFA Nations League',
  teams: [/^france$/i, /^spain$/i, /^germany$/i, /^portugal$/i, /^england$/i],
}

// PandaScore : `teams` = [recherche, nom exact accepté]
export const ESPORT = [
  { game: 'valorant', name: 'Valorant', teams: [['Mandatory', /^mandatory$/i], ['Karmine', /^karmine corp$/i], ['Gentle Mates', /^(team )?gentle mates$/i], ['T1', /^t1$/i]] },
  { game: 'lol', name: 'LoL', teams: [['Karmine', /^karmine corp$/i], ['T1', /^t1$/i], ['Gen', /^gen\.?g( esports)?$/i]], leagues: /^(worlds|world championship|msi|mid-season invitational|first stand)/i },
  { game: 'rl', name: 'Rocket League', teams: [['Karmine', /^karmine corp$/i], ['Gentle Mates', /^(team )?gentle mates$/i]],
    // Majors, Worlds et playoffs des qualifications européennes
    events: /\bmajor\b|\bworlds?\b|world championship|(?=.*(europe|\beu\b|emea))(?=.*playoff)/i },
  { game: 'csgo', name: 'CS2', teams: [['Vitality', /^(team )?vitality$/i]] },
  { game: 'codmw', name: 'Call of Duty', teams: [['Gentle Mates', /gentle mates$/i], ['M8', /\bm8$/i]] },
]
