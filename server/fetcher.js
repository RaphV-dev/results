import { broadcastersFor } from './broadcasters.js'
import { fetchFootball } from './sources/football.js'
import { fetchHighlightly } from './sources/highlightly.js'
import { fetchF1 } from './sources/f1.js'
import { fetchEsport } from './sources/esport.js'

export const SOURCES = [
  { id: 'football', label: 'Foot', env: 'FOOTBALL_DATA_KEY', run: fetchFootball },
  { id: 'highlightly', label: 'Rugby, volley et Ligue des nations', env: 'HIGHLIGHTLY_KEY', run: fetchHighlightly },
  { id: 'f1', label: 'F1', env: null, run: fetchF1 },
  { id: 'esport', label: 'Esport', env: 'PANDASCORE_TOKEN', run: fetchEsport },
]

/** Lit toutes les sources. `previous` est le dernier résultat publié : il sert de cache et de secours. */
export async function fetchAll({ env = process.env, previous = null, now = Date.now(), force = false } = {}) {
  const sources = await Promise.all(SOURCES.map(async (s) => {
    const base = { id: s.id, label: s.label }
    const old = previous?.sources?.find((x) => x.id === s.id)
    const key = s.env ? env[s.env]?.trim() : null
    if (s.env && !key) return { ...base, status: 'missing-key', matches: [], warnings: [] }
    try {
      const { matches, warnings = [], allFailed, extra } = await s.run({ key, previous: old, now, force })
      return { ...base, ...extra, status: allFailed ? 'error' : 'ok', updatedAt: allFailed ? old?.updatedAt ?? null : new Date(now).toISOString(), matches, warnings }
    } catch (e) {
      return { ...base, ...old, status: 'error', matches: old?.matches ?? [], warnings: [e.message] }
    }
  }))
  // Recalculé à chaque fois, y compris pour les matchs repris du cache.
  for (const s of sources) s.matches = s.matches.map((m) => (m.sport === 'esport' ? m : { ...m, tv: broadcastersFor(m) }))
  return { generatedAt: new Date(now).toISOString(), sources }
}
