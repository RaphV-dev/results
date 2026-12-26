// Diffuseurs en France. Aucune API gratuite ne les donne : tableau vérifié le 26 décembre 2026.
// La première règle qui correspond gagne. Après `until`, plus rien ne s'affiche : à revérifier.
// paid = abonnement payant (couronne), some = seulement certains matchs.
const CANAL = { name: 'Canal+', paid: true }
const BEIN = { name: 'beIN Sports', paid: true }
const VBTV = { name: 'VBTV', paid: true }
const TF1 = { name: 'TF1' }
const FRANCE_TV = { name: 'France Télévisions' }
const FRANCE = /^france$/i
const SEASON = '2027-07-01'

export const RULES = [
  { sport: 'foot', comp: /^ligue 1$/i, until: SEASON, tv: [{ name: 'Ligue 1+', paid: true }] },
  { sport: 'foot', comp: /ligue des champions/i, until: SEASON, tv: [CANAL] },
  { sport: 'foot', comp: /premier league/i, until: SEASON, tv: [CANAL] },
  { sport: 'foot', comp: /^liga$/i, until: SEASON, tv: [{ name: 'DAZN', paid: true }, { name: 'Disney+', paid: true }] },
  { sport: 'foot', comp: /bundesliga/i, until: '2029-07-01', tv: [BEIN] },
  { sport: 'foot', comp: /ligue des nations/i, team: FRANCE, until: SEASON, tv: [TF1] },
  { sport: 'foot', comp: /ligue des nations/i, until: SEASON, tv: [{ name: "L'Équipe", some: true }] },

  { sport: 'rugby', comp: /top 14/i, until: '2032-07-01', tv: [CANAL] },
  { sport: 'rugby', comp: /champions cup/i, until: '2030-07-01', tv: [BEIN, { name: 'France 2', some: true }] },
  { sport: 'rugby', comp: /six nations/i, until: '2029-07-01', tv: [FRANCE_TV] },
  { sport: 'rugby', comp: /world cup/i, until: '2027-12-31', tv: [TF1] },
  { sport: 'rugby', comp: /nations (championship|cup)/i, until: '2028-12-31', tv: [TF1] },

  { sport: 'volley', comp: /sv\.?\s?league/i, until: SEASON, tv: [VBTV] },
  { sport: 'volley', comp: /nations league/i, until: '2027-12-31', tv: [VBTV] },
  { sport: 'volley', comp: /world champ/i, until: '2027-12-31', tv: [VBTV] },

  { sport: 'f1', comp: /./, until: '2027-12-31', tv: [CANAL] },
]

export function broadcastersFor(m) {
  const rule = RULES.find((r) => r.sport === m.sport && r.comp.test(m.comp)
    && (!r.team || r.team.test(m.home?.name ?? '') || r.team.test(m.away?.name ?? '')))
  return rule && m.start.slice(0, 10) < rule.until ? rule.tv : []
}
