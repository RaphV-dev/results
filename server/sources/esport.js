import { ESPORT, WINDOW } from '../config.js'
import { DAY, getJson, runParts } from '../lib.js'

const API = 'https://api.pandascore.co'
const STATUS = { not_started: 'scheduled', running: 'live', finished: 'finished', canceled: 'cancelled', postponed: 'postponed' }

export function normalize(m, g) {
  const teams = (m.opponents ?? []).map((o) => o.opponent)
  const team = (t) => ({ name: t?.name ?? 'À déterminer', logo: t?.image_url ?? null })
  const pts = teams.map((t) => m.results?.find((r) => r.team_id === t.id)?.score)
  const status = STATUS[m.status] ?? 'scheduled'
  const stream = m.streams_list?.find((s) => s.main && s.language === 'fr') ?? m.streams_list?.find((s) => s.language === 'fr') ?? m.streams_list?.find((s) => s.main)
  return {
    id: `ps-${m.id}`, sport: 'esport', game: g.name,
    comp: [m.league?.name, m.serie?.full_name].filter(Boolean).join(' '), stage: m.tournament?.name ?? '',
    start: m.begin_at ?? m.scheduled_at, status, home: team(teams[0]), away: team(teams[1]),
    score: ['live', 'finished'].includes(status) && pts.length === 2 && pts.every((x) => x != null) ? pts : null,
    note: m.forfeit ? 'forfait' : null, format: m.number_of_games ? `BO${m.number_of_games}` : null,
    stream: /^https:\/\//.test(stream?.raw_url ?? '') ? stream.raw_url : null,
  }
}

export async function fetchEsport({ key, previous, now }) {
  const headers = { Authorization: `Bearer ${key}` }
  const iso = (t) => new Date(t).toISOString()
  const range = `${iso(now - WINDOW.pastDays * DAY)},${iso(now + WINDOW.futureDays * DAY)}`
  const ids = { ...previous?.ids }

  const matches = async (game, filter) => {
    const all = []
    for (let page = 1; page <= 15; page++) {
      const q = new URLSearchParams({ 'range[begin_at]': range, sort: 'begin_at', per_page: '100', page: String(page), ...filter })
      const rows = await getJson(`${API}/${game}/matches?${q}`, headers)
      all.push(...rows)
      if (rows.length < 100) break
    }
    return all
  }

  const out = await runParts(ESPORT.map((g) => ({
    id: g.game, label: g.name,
    run: async (warn) => {
      // Les identifiants changent rarement : relus une fois par semaine.
      let known = ids[g.game]
      if (!known || now - known.at > 7 * DAY) {
        known = { at: now, teams: [], leagues: [] }
        for (const [search, exact] of g.teams) {
          const rows = await getJson(`${API}/${g.game}/teams?${new URLSearchParams({ 'search[name]': search, per_page: '100' })}`, headers)
          const hits = rows.filter((t) => exact.test(t.name.trim())).map((t) => t.id)
          if (hits.length) known.teams.push(...hits)
          else if (search !== 'M8') warn(`équipe « ${search} » introuvable`)
        }
        if (g.leagues) {
          const rows = await getJson(`${API}/${g.game}/leagues?per_page=100`, headers)
          known.leagues = rows.filter((l) => g.leagues.test(l.name.trim())).map((l) => l.id)
          if (!known.leagues.length) warn('compétitions internationales introuvables')
        }
        ids[g.game] = known
      }
      const raw = []
      if (known.teams.length) raw.push(...await matches(g.game, { 'filter[opponent_id]': known.teams.join(',') }))
      if (known.leagues.length) raw.push(...await matches(g.game, { 'filter[league_id]': known.leagues.join(',') }))
      if (g.events) {
        raw.push(...(await matches(g.game, {})).filter((m) =>
          g.events.test([m.league?.name, m.serie?.full_name, m.tournament?.name, m.tournament?.region].filter(Boolean).join(' '))))
      }
      return raw.filter((m) => m.begin_at ?? m.scheduled_at).map((m) => normalize(m, g))
    },
  })), previous)
  return { ...out, extra: { ids } }
}
