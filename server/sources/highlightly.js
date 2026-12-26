import { HIGHLIGHTLY, HIGHLIGHTLY_EXCLUDE, NATIONS_LEAGUE, WINDOW } from '../config.js'
import { DAY, getJson, isoDay, runParts } from '../lib.js'

const HOUR = 3_600_000
const BASE = 'https://sports.highlightly.net'
const SPORT = { rugby: 'rugby', volleyball: 'volley', football: 'foot' }

export function status(description = '') {
  if (/^finished|^awarded/i.test(description)) return 'finished'
  if (/postponed|suspended|interrupted/i.test(description)) return 'postponed'
  if (/cancelled|abandoned/i.test(description)) return 'cancelled'
  if (/not started|unknown|to be announced/i.test(description)) return 'scheduled'
  return 'live'
}

const pair = (s) => {
  const m = /^\s*(\d+)\s*-\s*(\d+)/.exec(s ?? '')
  return m ? [Number(m[1]), Number(m[2])] : null
}

export function normalize(m, api) {
  const raw = m.state?.score
  const sets = raw && typeof raw === 'object'
    ? ['firstSet', 'secondSet', 'thirdSet', 'fourthSet', 'fifthSet'].map((k) => pair(raw[k])).filter(Boolean) : []
  const team = (t) => ({ name: t?.name ?? 'À déterminer', logo: t?.logo ?? null })
  return {
    id: `hl-${api}-${m.id}`, sport: SPORT[api], comp: m.league?.name ?? '', start: m.date,
    timeTbd: /to be announced/i.test(m.state?.description ?? ''), status: status(m.state?.description),
    home: team(m.homeTeam), away: team(m.awayTeam),
    score: pair(typeof raw === 'string' ? raw : raw?.current), sets, note: null,
  }
}

// Les saisons à cheval portent l'année de leur début.
export function seasons(now) {
  const d = new Date(now)
  const y = d.getUTCFullYear()
  return d.getUTCMonth() >= 6 ? [y] : [y - 1, y]
}

/** Quota : 100 requêtes par jour. Tout est relu 3 fois par jour, et entre-temps seulement les matchs en cours. */
export async function fetchHighlightly({ key, previous, now, force }) {
  const headers = { 'x-rapidapi-key': key }
  const query = async (api, params) =>
    (await getJson(`${BASE}/${api}/matches?${new URLSearchParams(params)}`, headers)).data ?? []

  if (!force && previous?.nextFull && now < previous.nextFull) {
    const running = previous.matches.filter((m) => {
      const age = now - Date.parse(m.start)
      return age > 0 && age < 4 * HOUR && ['scheduled', 'live'].includes(m.status)
    }).slice(0, 3)
    const matches = [...previous.matches]
    for (const m of running) {
      const api = m.id.split('-')[1]
      try {
        const fresh = (await query(api, { date: isoDay(Date.parse(m.start)), homeTeamName: m.home.name })).find((x) => `hl-${api}-${x.id}` === m.id)
        if (fresh) matches[matches.indexOf(m)] = { ...normalize(fresh, api), part: m.part }
      } catch { /* la prochaine lecture complète rattrapera */ }
    }
    return { matches, warnings: previous.warnings, extra: { nextFull: previous.nextFull, names: previous.names } }
  }

  const names = { ...previous?.names }
  const inWindow = (m) => Math.abs(Date.parse(m.start) - now) < WINDOW.futureDays * DAY && Date.parse(m.start) > now - WINDOW.pastDays * DAY
  const parts = HIGHLIGHTLY.map((t) => ({
    id: t.id, label: t.label,
    run: async (warn) => {
      for (const name of names[t.id] ? [names[t.id]] : t.names) {
        const raw = []
        for (const season of seasons(now)) {
          for (const side of ['homeTeamName', 'awayTeamName']) raw.push(...await query(t.sport, { [side]: name, season }))
        }
        if (!raw.length) continue
        names[t.id] = name
        return raw
          .filter((m) => ![m.homeTeam?.name, m.awayTeam?.name, m.league?.name].some((n) => HIGHLIGHTLY_EXCLUDE.test(n ?? '')))
          .filter((m) => !t.leagues || t.leagues.test(m.league?.name ?? ''))
          .map((m) => normalize(m, t.sport)).filter(inWindow)
      }
      delete names[t.id]
      warn('aucun match trouvé sous ce nom')
      return []
    },
  }))
  parts.push({
    id: NATIONS_LEAGUE.id, label: 'Ligue des nations',
    run: async (warn) => {
      const raw = []
      for (const season of seasons(now)) raw.push(...await query('football', { leagueName: NATIONS_LEAGUE.league, season }))
      if (!raw.length) warn('aucun match renvoyé, sans doute hors de l\'offre gratuite')
      return raw.map((m) => ({ ...normalize(m, 'football'), comp: 'Ligue des nations' }))
        .filter((m) => NATIONS_LEAGUE.teams.some((r) => r.test(m.home.name) || r.test(m.away.name))).filter(inWindow)
    },
  })
  const out = await runParts(parts, previous)
  return { ...out, extra: { names, nextFull: now + (out.allFailed ? 2 : 8) * HOUR - 5 * 60_000 } }
}
