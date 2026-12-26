import { FOOTBALL, WINDOW } from '../config.js'
import { DAY, getJson, isoDay, runParts } from '../lib.js'

const STATUS = {
  SCHEDULED: 'scheduled', TIMED: 'scheduled', IN_PLAY: 'live', PAUSED: 'live', EXTRA_TIME: 'live', PENALTY_SHOOTOUT: 'live',
  FINISHED: 'finished', AWARDED: 'finished', SUSPENDED: 'postponed', POSTPONED: 'postponed', CANCELLED: 'cancelled',
}

export function normalize(m, comp) {
  const s = m.score ?? {}
  let score = s.fullTime?.home == null ? null : [s.fullTime.home, s.fullTime.away]
  let note = null
  // Après des tirs au but, fullTime additionne les tirs : on affiche le vrai score.
  if (s.duration === 'PENALTY_SHOOTOUT' && s.regularTime && s.penalties) {
    score = ['home', 'away'].map((k) => s.regularTime[k] + (s.extraTime?.[k] ?? 0))
    note = `${s.penalties.home}-${s.penalties.away} aux tirs au but`
  } else if (s.duration === 'EXTRA_TIME') note = 'après prolongation'
  const team = (t) => ({ name: t?.shortName ?? t?.name ?? 'À déterminer', logo: t?.crest ?? null })
  return {
    id: `fd-${m.id}`, sport: 'foot', comp: comp.name, start: m.utcDate,
    timeTbd: m.status === 'SCHEDULED', status: STATUS[m.status] ?? 'scheduled',
    home: team(m.homeTeam), away: team(m.awayTeam), score, note,
  }
}

export async function fetchFootball({ key, previous, now }) {
  const range = `dateFrom=${isoDay(now - WINDOW.pastDays * DAY)}&dateTo=${isoDay(now + WINDOW.futureDays * DAY)}`
  return runParts(FOOTBALL.map((comp) => ({
    id: comp.code, label: comp.name,
    run: async () => {
      const data = await getJson(`https://api.football-data.org/v4/competitions/${comp.code}/matches?${range}`, { 'X-Auth-Token': key })
      const followed = (t) => comp.teams.some((r) => r.test(t?.name ?? '') || r.test(t?.shortName ?? ''))
      return data.matches
        .filter((m) => !comp.teams || followed(m.homeTeam) || followed(m.awayTeam))
        .map((m) => normalize(m, comp))
    },
  })), previous)
}
