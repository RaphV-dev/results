import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchAll } from '../fetcher.js'
import { normalize as foot } from '../sources/football.js'
import { seasons, status } from '../sources/highlightly.js'
import { lapTime } from '../sources/f1.js'
import { broadcastersFor } from '../broadcasters.js'
import { ESPORT } from '../config.js'

const now = Date.parse('2026-12-26T12:00:00Z')
const json = (body, code = 200) => new Response(JSON.stringify(body), { status: code })
const keys = { FOOTBALL_DATA_KEY: 'a', HIGHLIGHTLY_KEY: 'b', PANDASCORE_TOKEN: 'c' }
const src = (d, id) => d.sources.find((s) => s.id === id)

function mock(calls = []) {
  globalThis.fetch = async (url) => {
    const u = new URL(url); calls.push(u)
    if (u.host === 'api.football-data.org') {
      if (u.pathname.includes('/EC/')) return json({}, 404)
      if (!u.pathname.includes('/FL1/')) return json({ matches: [] })
      const t = (name) => ({ name, shortName: name, crest: 'x' })
      return json({ matches: [
        { id: 1, utcDate: '2026-12-20T20:00:00Z', status: 'FINISHED', homeTeam: t('Toulouse FC'), awayTeam: t('RC Lens'), score: { duration: 'REGULAR', fullTime: { home: 2, away: 1 } } },
        { id: 2, utcDate: '2026-12-20T20:00:00Z', status: 'FINISHED', homeTeam: t('AS Monaco'), awayTeam: t('RC Lens'), score: { fullTime: { home: 0, away: 0 } } },
      ] })
    }
    if (u.host === 'sports.highlightly.net') {
      const p = u.searchParams
      const m = (id, league, home, away, state) => ({ id, date: '2026-12-26T11:00:00Z', homeTeam: { name: home }, awayTeam: { name: away }, league: { name: league }, state })
      if (p.get('homeTeamName') === 'Stade Toulousain') return json({ data: [m(5, 'Top 14', 'Stade Toulousain', 'Pau', { description: 'Second half', score: '20 - 3' })] })
      if (p.get('homeTeamName') === 'Osaka Bluteon') return json({ data: [m(6, 'SV.League', 'Osaka Bluteon', 'Tokyo', { description: 'Finished', score: { current: '3 - 1', firstSet: '25 - 20', secondSet: '20 - 25' } })] })
      if (p.get('homeTeamName') === 'France') return json({ data: [m(7, 'Six Nations Women', 'France W', 'Italy W', { description: 'Not started' })] })
      return json({ data: [] })
    }
    if (u.host === 'api.jolpi.ca') {
      if (u.pathname.includes('/2026/races')) return json({ MRData: { RaceTable: { Races: [{ season: '2026', round: '24', raceName: 'Abu Dhabi Grand Prix', date: '2026-12-06', time: '13:00:00Z', Circuit: { circuitName: 'Yas Marina' }, FirstPractice: { date: '2026-12-04', time: '09:30:00Z' } }] } } })
      if (u.pathname.includes('/results')) return json({ MRData: { RaceTable: { Races: [{ Results: [{ position: '1', positionText: '1', Driver: { givenName: 'Max', familyName: 'V' }, Constructor: { name: 'RB' }, Time: { time: '1:26:07' } }] }] } } })
      return json({ MRData: { RaceTable: { Races: [] } } })
    }
    if (u.host === 'api.openf1.org') return json({}, 401)
    if (u.host === 'api.pandascore.co') {
      if (u.pathname.endsWith('/teams')) return json([{ id: 9, name: 'Karmine Corp' }, { id: 10, name: 'Karmine Corp Blue' }])
      if (u.pathname.endsWith('/leagues')) return json([{ id: 3, name: 'Worlds' }])
      return json([{ id: 77, status: 'finished', begin_at: '2026-12-01T17:00:00Z', number_of_games: 3, league: { name: 'L' }, serie: { full_name: '2026' }, tournament: { name: 'Playoffs' }, opponents: [{ opponent: { id: 9, name: 'Karmine Corp' } }, { opponent: { id: 2, name: 'X' } }], results: [{ team_id: 2, score: 1 }, { team_id: 9, score: 2 }], streams_list: [] }])
    }
    throw new Error(`appel inattendu ${url}`)
  }
}

test('assemble les sources et isole les pannes', { timeout: 60_000 }, async () => {
  mock()
  const d = await fetchAll({ env: keys, now })
  assert.deepEqual(src(d, 'football').matches.map((m) => m.id), ['fd-1'])
  assert.match(src(d, 'football').warnings[0], /Euro.*404/)
  const h = src(d, 'highlightly')
  assert.equal(h.names.toulouse, 'Stade Toulousain')
  assert.deepEqual(h.matches.find((m) => m.part === 'toulouse').score, [20, 3])
  assert.deepEqual(h.matches.find((m) => m.part === 'osaka').sets, [[25, 20], [20, 25]])
  assert.ok(!h.matches.some((m) => /W$/.test(m.home.name)))
  const f1 = src(d, 'f1')
  assert.equal(f1.matches.find((m) => m.session === 'Course').results[0].name, 'Max V')
  assert.match(f1.warnings.join(), /essais/)
  assert.deepEqual(src(d, 'esport').matches[0].score, [2, 1])
  assert.deepEqual(src(d, 'esport').ids.valorant.teams, [9])

  // Entre deux lectures complètes, seul le match en cours est redemandé.
  const calls = []
  mock(calls)
  await fetchAll({ env: { HIGHLIGHTLY_KEY: 'b' }, now: now + 1_800_000, previous: d })
  assert.equal(calls.filter((u) => u.host === 'sports.highlightly.net').length, 1)
})

test('sans clé, la source est signalée', async () => {
  mock()
  const d = await fetchAll({ env: {}, now, previous: { sources: [] } })
  assert.equal(src(d, 'esport').status, 'missing-key')
})

test('détails de format', () => {
  const m = foot({ id: 1, status: 'FINISHED', score: { duration: 'PENALTY_SHOOTOUT', fullTime: { home: 5, away: 4 }, regularTime: { home: 1, away: 1 }, extraTime: { home: 0, away: 0 }, penalties: { home: 4, away: 3 } } }, { name: 'x' })
  assert.deepEqual([m.score, m.note], [[1, 1], '4-3 aux tirs au but'])
  assert.equal(lapTime(77.565), '1:17.565')
  assert.equal(lapTime(59.9999), '1:00.000')
  assert.deepEqual(seasons(now), [2026])
  assert.equal(status('Finished after extra time'), 'finished')
  assert.equal(status('Half time'), 'live')
  const rl = ESPORT.find((g) => g.game === 'rl').events
  assert.ok(rl.test('RLCS Boston Major 2026 Playoffs') && rl.test('RLCS Open 1 Europe 2026 Playoffs'))
  assert.ok(!rl.test('RLCS Open 1 Europe 2026 Swiss') && !rl.test('RLCS Open 1 North America Playoffs'))
})

test('diffuseurs', () => {
  const tv = (sport, comp, home = 'x', start = '2027-03-01T20:00:00Z') => broadcastersFor({ sport, comp, start, home: { name: home }, away: { name: 'y' } }).map((b) => b.name)
  assert.deepEqual(tv('foot', 'Ligue 1'), ['Ligue 1+'])
  assert.deepEqual(tv('foot', 'Ligue des nations', 'France'), ['TF1'])
  assert.deepEqual(tv('foot', 'Ligue des nations', 'Spain'), ["L'Équipe"])
  assert.deepEqual(tv('rugby', 'European Rugby Champions Cup'), ['beIN Sports', 'France 2'])
  assert.deepEqual(tv('foot', 'Ligue 1', 'x', '2027-08-20T20:00:00Z'), [])
})
