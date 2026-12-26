export const DAY = 86_400_000
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10)

export async function getJson(url, headers = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'RaphV-results/1.0.0 (https://github.com/RaphV-dev/results)', ...headers }, signal: AbortSignal.timeout(20_000) })
    if (res.ok) return res.json()
    // Une seule nouvelle tentative : les quotas gratuits sont petits.
    if (attempt === 0 && (res.status === 429 || res.status >= 500)) {
      const wait = Number(res.headers.get('retry-after')) || 10
      if (wait <= 65) { await sleep(wait * 1000); continue }
    }
    // L'URL n'est pas mise dans le message, qui est publié avec le site.
    const why = { 401: 'clé refusée', 403: 'accès refusé par l\'offre ou la clé', 404: 'introuvable', 429: 'quota atteint' }[res.status]
    throw new Error(why ? `${why} (${res.status})` : `erreur ${res.status}`)
  }
}

/**
 * Exécute chaque partie d'une source. Si l'une échoue, ses anciens matchs
 * sont conservés et un avertissement est ajouté, sans bloquer les autres.
 */
export async function runParts(parts, previous) {
  const matches = []
  const warnings = []
  let failed = 0
  for (const { id, label, run } of parts) {
    try {
      const found = await run((w) => warnings.push(`${label} : ${w}`))
      matches.push(...found.map((m) => ({ ...m, part: id })))
    } catch (e) {
      failed++
      warnings.push(`${label} : ${e.message}`)
      matches.push(...(previous?.matches ?? []).filter((m) => m.part === id))
    }
  }
  // Un même match peut sortir de deux parties (KC contre T1, par exemple).
  const unique = [...new Map(matches.map((m) => [m.id, m])).values()]
  return { matches: unique, warnings, allFailed: parts.length > 0 && failed === parts.length }
}
