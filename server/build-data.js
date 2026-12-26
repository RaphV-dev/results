// Écrit client/public/data/matches.json. Lancé par GitHub Actions avant chaque publication.
import { mkdir, writeFile } from 'node:fs/promises'
import { fetchAll } from './fetcher.js'

let previous = null
if (process.env.PREVIOUS_URL) {
  try {
    const res = await fetch(`${process.env.PREVIOUS_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(20_000) })
    if (res.ok) previous = await res.json()
    else console.log(`Pas de données publiées à reprendre (${res.status}).`)
  } catch (e) { console.log(`Données publiées illisibles : ${e.message}`) }
}

const data = await fetchAll({ previous, force: process.env.FORCE === 'true' })
const dir = new URL('../client/public/data/', import.meta.url)
await mkdir(dir, { recursive: true })
await writeFile(new URL('matches.json', dir), JSON.stringify(data))

for (const s of data.sources) {
  console.log(`${s.label} : ${s.status}, ${s.matches.length} matchs`)
  const byPart = Object.groupBy(s.matches, (m) => m.part)
  for (const [part, list] of Object.entries(byPart)) console.log(`   ${part} : ${list.length}`)
  s.warnings.forEach((w) => console.log(`   attention, ${w}`))
}

// Bilan visible en haut de l'exécution, dans l'onglet Actions.
if (process.env.GITHUB_ACTIONS) {
  for (const s of data.sources) {
    const lines = [`${s.status}, ${s.matches.length} matchs`, ...s.warnings]
    if (s.id !== 'f1') {
      const comps = Object.entries(Object.groupBy(s.matches, (m) => `${m.sport} ${m.game ?? m.comp}`)).map(([c, l]) => `${c} (${l.length})`)
      lines.push(`Compétitions : ${comps.join(' ; ')}`)
      const none = new Set(s.matches.filter((m) => m.status === 'scheduled' && m.tv && !m.tv.length).map((m) => m.comp))
      if (none.size) lines.push(`Diffuseur inconnu : ${[...none].join(' ; ')}`)
    }
    if (s.id === 'esport') {
      const urls = s.matches.flatMap((m) => (m.streams ?? []).map((x) => `${m.game} ${x.lang}${x.official ? '*' : ''} ${x.url}`))
      lines.push(`Streams : ${[...new Set(urls)].slice(0, 90).join(' ; ')}`, `Sans stream : ${s.matches.filter((m) => !m.streams?.length).length}`)
    }
    console.log(`::notice title=${s.label.replaceAll(',', '%2C')}::${lines.join('%0A')}`)
  }
}
