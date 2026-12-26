import { WINDOW } from '../config.js'
import { DAY, getJson, runParts, sleep } from '../lib.js'

const JOLPICA = 'https://api.jolpi.ca/ergast/f1'
const OPENF1 = 'https://api.openf1.org/v1'
// [clé Jolpica, nom affiché, durée en minutes, résultat Jolpica s'il existe]
const SESSIONS = [
  ['FirstPractice', 'Essais libres 1', 60], ['SecondPractice', 'Essais libres 2', 60], ['ThirdPractice', 'Essais libres 3', 60],
  ['SprintQualifying', 'Qualif sprint', 45], ['Sprint', 'Sprint', 60, 'sprint'],
  ['Qualifying', 'Qualifications', 60, 'qualifying'], [null, 'Course', 120, 'results'],
]

export const lapTime = (s) => {
  if (s == null) return null
  const ms = Math.round(s * 1000)
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`
}

export function sessionsOf(race) {
  return SESSIONS.flatMap(([k, session, minutes, endpoint]) => {
    const at = k ? race[k] : race
    if (!at?.date) return []
    return [{
      id: `f1-${race.season}-${race.round}-${k ?? 'Race'}`, sport: 'f1', comp: 'Formule 1', title: race.raceName, session,
      place: race.Circuit?.circuitName ?? '', start: `${at.date}T${at.time ?? '00:00:00Z'}`, timeTbd: !at.time,
      _end: Date.parse(`${at.date}T${at.time ?? '00:00:00Z'}`) + minutes * 60_000, _endpoint: endpoint, _race: race,
    }]
  })
}

async function jolpicaResults(s) {
  const data = await getJson(`${JOLPICA}/${s._race.season}/${s._race.round}/${s._endpoint}/?limit=100`)
  await sleep(400)
  const race = data.MRData.RaceTable.Races[0]
  const rows = race?.Results ?? race?.SprintResults ?? race?.QualifyingResults ?? []
  return rows.map((r) => ({
    pos: r.positionText && !/^\d+$/.test(r.positionText) ? 'Ab.' : r.position,
    name: `${r.Driver.givenName} ${r.Driver.familyName}`, team: r.Constructor?.name ?? '',
    time: r.Q3 || r.Q2 || r.Q1 || r.Time?.time || r.status || '',
  }))
}

/** Essais libres et qualif sprint : seul OpenF1 les fournit. */
function openF1() {
  const years = {}, meetings = {}
  // OpenF1 répond 404 quand il n'a aucune ligne : ce n'est pas une panne.
  const get = async (path) => {
    try { return await getJson(`${OPENF1}/${path}`) } catch (e) {
      if (/404/.test(e.message)) return []
      throw e
    } finally { await sleep(2100) }
  }
  return async (s) => {
    const list = (years[s._race.season] ??= await get(`sessions?year=${s._race.season}`))
    const found = list.find((x) => Math.abs(Date.parse(x.date_start) - Date.parse(s.start)) < 45 * 60_000)
    if (!found) return []
    const rows = await get(`session_result?session_key=${found.session_key}`)
    if (!rows.length) return []
    if (!meetings[found.meeting_key]?.length) meetings[found.meeting_key] = await get(`drivers?session_key=${found.session_key}`)
    const drivers = meetings[found.meeting_key]
    const best = (v) => (Array.isArray(v) ? v.filter((x) => x != null).at(-1) : v)
    return rows.filter((r) => r.position != null).sort((a, b) => a.position - b.position).map((r) => {
      const d = drivers.find((x) => x.driver_number === r.driver_number)
      return { pos: String(r.position), name: d ? `${d.first_name} ${d.last_name}` : `N° ${r.driver_number}`, team: d?.team_name ?? '', time: lapTime(best(r.duration)) ?? '' }
    })
  }
}

export async function fetchF1({ previous, now }) {
  const cached = new Map((previous?.matches ?? []).filter((m) => m.results?.length).map((m) => [m.id, m.results]))
  const year = new Date(now).getUTCFullYear()
  const month = new Date(now).getUTCMonth()
  const years = [...(month < 2 ? [year - 1] : []), year, ...(month > 9 ? [year + 1] : [])]
  const practice = openF1()
  return runParts(years.map((y) => ({
    id: String(y), label: `F1 ${y}`,
    run: async (warn) => {
      const data = await getJson(`${JOLPICA}/${y}/races/?limit=100`)
      await sleep(400)
      const sessions = data.MRData.RaceTable.Races.flatMap(sessionsOf)
        .filter((s) => Date.parse(s.start) > now - WINDOW.pastDays * DAY && Date.parse(s.start) < now + WINDOW.futureDays * DAY)
      if (y > year && !data.MRData.RaceTable.Races.length) warn('calendrier pas encore publié')
      const errors = new Set()
      for (const s of sessions) {
        if (now < s._end) { s.status = now < Date.parse(s.start) ? 'scheduled' : 'live'; continue }
        s.status = 'finished'
        s.results = cached.get(s.id) ?? []
        // Relu pendant deux jours : des pénalités peuvent changer le classement.
        if (s.results.length && now - s._end > 2 * DAY) continue
        try {
          const rows = await (s._endpoint ? jolpicaResults(s) : practice(s))
          if (rows.length) s.results = rows
        } catch (e) { errors.add(`${s._endpoint ? 'résultats' : 'essais'} ${e.message}`) }
      }
      errors.forEach(warn)
      const missing = sessions.filter((s) => s.status === 'finished' && !s.results.length)
      if (missing.length) warn(`${missing.length} séances sans classement (${[...new Set(missing.map((s) => s.session))].join(', ')})`)
      return sessions.map(({ _end, _endpoint, _race, ...s }) => s)
    },
  })), previous)
}
