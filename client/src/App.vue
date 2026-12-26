<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import MatchRow from './components/MatchRow.vue'
import type { Data, Match, Sport } from './types'

const SPORTS: { id: Sport | 'all'; label: string }[] = [
  { id: 'all', label: 'Tout' }, { id: 'foot', label: 'Foot' }, { id: 'rugby', label: 'Rugby' },
  { id: 'volley', label: 'Volley' }, { id: 'f1', label: 'F1' }, { id: 'esport', label: 'Esport' },
]
const SPORT_SOURCES: Record<string, string[]> = { foot: ['football', 'highlightly'], rugby: ['highlightly'], volley: ['highlightly'], f1: ['f1'], esport: ['esport'] }
const PAGE = 60

const saved = (() => { try { return localStorage.getItem('sport') } catch { return null } })()
const sport = ref<Sport | 'all'>(SPORTS.find((s) => s.id === saved)?.id ?? 'all')
const view = ref<'upcoming' | 'results'>('upcoming')
const comp = ref('')
const shown = ref(PAGE)
const data = ref<Data | null>(null)
const failed = ref(false)
const now = ref(Date.now())

async function load() {
  now.value = Date.now()
  try {
    const url = import.meta.env.DEV ? '/api/matches' : `${import.meta.env.BASE_URL}data/matches.json`
    const res = await fetch(url, { cache: 'no-cache' })
    if (!res.ok) throw new Error(String(res.status))
    data.value = await res.json()
    failed.value = false
  } catch { failed.value = true }
}
const onVisible = () => { if (!document.hidden) load() }
let timer: ReturnType<typeof setInterval>
onMounted(() => { load(); timer = setInterval(load, 5 * 60_000); document.addEventListener('visibilitychange', onVisible) })
onUnmounted(() => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) })

watch(sport, (s) => { comp.value = ''; try { localStorage.setItem('sport', s) } catch { /* navigation privée */ } })
watch([sport, view, comp], () => { shown.value = PAGE })

// Un match reste « à venir » 6 h après son début si le score n'est pas encore arrivé.
const isResult = (m: Match) => m.status === 'finished' || (m.status !== 'live' && Date.parse(m.start) < now.value - 6 * 3_600_000)
const group = (m: Match) => m.game ?? m.comp

const ofSport = computed(() => (data.value?.sources ?? []).flatMap((s) => s.matches).filter((m) => sport.value === 'all' || m.sport === sport.value))
const comps = computed(() => [...new Set(ofSport.value.map(group))].sort((a, b) => a.localeCompare(b, 'fr')))
const list = computed(() => ofSport.value
  .filter((m) => (view.value === 'results') === isResult(m) && (!comp.value || group(m) === comp.value))
  .sort((a, b) => (view.value === 'results' ? -1 : 1) * (Date.parse(a.start) - Date.parse(b.start))))
const live = computed(() => view.value === 'upcoming' ? list.value.filter((m) => m.status === 'live') : [])

const dayLabel = (t: string) => {
  const d = new Date(t)
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((midnight(d) - midnight(new Date(now.value))) / 86_400_000)
  const near: Record<string, string> = { '-1': 'Hier', '0': "Aujourd'hui", '1': 'Demain' }
  if (near[diff]) return near[diff]
  const text = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  return text[0]!.toUpperCase() + text.slice(1)
}
const days = computed(() => {
  const out: { label: string; matches: Match[] }[] = []
  for (const m of list.value.filter((x) => !live.value.includes(x)).slice(0, shown.value)) {
    const label = dayLabel(m.start)
    if (out.at(-1)?.label !== label) out.push({ label, matches: [] })
    out.at(-1)!.matches.push(m)
  }
  return out
})
const remaining = computed(() => list.value.length - live.value.length - shown.value)

const problems = computed(() => (data.value?.sources ?? []).filter((s) =>
  s.status !== 'ok' && (sport.value === 'all' || SPORT_SOURCES[sport.value]!.includes(s.id))))
const warnings = computed(() => (data.value?.sources ?? []).filter((s) => s.status !== 'missing-key').flatMap((s) => s.warnings))
const updated = computed(() => data.value && new Date(data.value.generatedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))
</script>

<template>
  <header>
    <div class="top">
      <h1>Results</h1>
      <p v-if="updated">Mis à jour le {{ updated }}</p>
    </div>
    <nav aria-label="Sports">
      <button v-for="s in SPORTS" :key="s.id" :class="s.id" :aria-pressed="sport === s.id" @click="sport = s.id">{{ s.label }}</button>
    </nav>
  </header>

  <main>
    <div class="controls">
      <div class="views">
        <button :aria-pressed="view === 'upcoming'" @click="view = 'upcoming'">À venir</button>
        <button :aria-pressed="view === 'results'" @click="view = 'results'">Résultats</button>
      </div>
      <select v-if="comps.length > 1" v-model="comp" aria-label="Compétition ou jeu">
        <option value="">Toutes les compétitions</option>
        <option v-for="c in comps" :key="c">{{ c }}</option>
      </select>
    </div>

    <p v-if="failed" class="notice">Impossible de charger les matchs. Vérifie ta connexion. <button @click="load">Réessayer</button></p>
    <p v-for="s in problems" :key="s.id" class="notice">
      <template v-if="s.status === 'missing-key'">{{ s.label }} : ajoute la clé d'API sur GitHub pour afficher ces matchs.</template>
      <template v-else>{{ s.label }} : la dernière mise à jour a échoué, les données peuvent dater.</template>
    </p>

    <section v-if="live.length">
      <h2 class="live">En direct</h2>
      <ul><MatchRow v-for="m in live" :key="m.id" :match="m" /></ul>
    </section>
    <section v-for="d in days" :key="d.label">
      <h2>{{ d.label }}</h2>
      <ul><MatchRow v-for="m in d.matches" :key="m.id" :match="m" /></ul>
    </section>

    <button v-if="remaining > 0" class="load" @click="shown += PAGE">Afficher plus de matchs</button>
    <p v-if="data && !list.length" class="empty">
      {{ view === 'upcoming' ? 'Aucun match programmé pour le moment.' : 'Aucun résultat sur les 60 derniers jours.' }}
    </p>
    <p v-else-if="!data && !failed" class="empty">Chargement des matchs…</p>
  </main>

  <footer v-if="data">
    <details v-if="warnings.length">
      <summary>Données manquantes ({{ warnings.length }})</summary>
      <ul><li v-for="w in warnings" :key="w">{{ w }}</li></ul>
    </details>
    <p>Données : football-data.org, Highlightly, Jolpica, OpenF1, PandaScore.</p>
  </footer>
</template>

<style scoped>
header, main, footer { max-width: 720px; margin: 0 auto; padding-inline: 16px; }
header { position: sticky; top: 0; z-index: 1; background: var(--board); padding-top: calc(12px + env(safe-area-inset-top)); }
.top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
h1 { margin: 0; font: 700 1.75rem/1 'Barlow Condensed', sans-serif; }
.top p { margin: 0; font-size: .8125rem; color: var(--soft); }
nav { display: flex; overflow-x: auto; scrollbar-width: none; margin: 8px -16px 0; padding-inline: 10px; border-bottom: 1px solid var(--line); }
nav::-webkit-scrollbar { display: none; }
nav button { flex: none; min-height: 44px; padding: 0 10px; border: 0; border-bottom: 4px solid transparent; background: none; color: var(--soft); font-weight: 600; cursor: pointer; }
nav button:focus-visible { outline-offset: -3px; }
nav button[aria-pressed=true] { color: var(--ink); border-color: var(--sport, var(--ink)); }
.controls { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.views { display: flex; border: 1px solid var(--ink); border-radius: 4px; }
.views button { min-height: 42px; padding: 0 16px; border: 0; background: none; font-weight: 600; cursor: pointer; }
.views button[aria-pressed=true] { background: var(--ink); color: var(--board); }
select { flex: 1 1 180px; min-width: 0; min-height: 44px; padding: 0 10px; border: 1px solid var(--line); border-radius: 4px; background: var(--row); }
h2 { margin: 24px 0 8px; font: 700 1.25rem/1.2 'Barlow Condensed', sans-serif; }
h2.live { color: var(--live); }
section ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
.notice { margin: 14px 0 0; padding: 10px 12px; border: 1px solid var(--line); font-size: .9375rem; }
.notice button, .load { min-height: 44px; padding: 0 16px; border: 1px solid var(--ink); border-radius: 4px; background: none; font-weight: 600; cursor: pointer; }
.load { width: 100%; margin-top: 16px; }
.empty { margin: 32px 0; color: var(--soft); }
footer { padding-block: 32px calc(32px + env(safe-area-inset-bottom)); font-size: .875rem; color: var(--soft); }
summary { cursor: pointer; padding: 8px 0; }
footer ul { padding-left: 20px; }
</style>
