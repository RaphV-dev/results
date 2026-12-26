<script setup lang="ts">
import { computed } from 'vue'
import type { Match } from '../types'

const props = defineProps<{ match: Match }>()
const time = computed(() => props.match.timeTbd
  ? 'Heure à venir'
  : new Date(props.match.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))
const state = computed(() => ({ live: 'En direct', postponed: 'Reporté', cancelled: 'Annulé', finished: '', scheduled: '' })[props.match.status])
const context = computed(() => {
  const m = props.match
  return [m.game && `${m.game},`, m.comp, m.stage].filter(Boolean).join(' ')
})
const details = computed(() => [props.match.format, props.match.note].filter(Boolean).join(', '))
const sides = computed(() => [props.match.home, props.match.away].map((team, i) => {
  const score = props.match.score
  return {
    team, score: score?.[i], sets: props.match.sets?.map((s) => s[i]) ?? [],
    lost: props.match.status === 'finished' && !!score && score[i]! < score[1 - i]!,
  }
}))
const hideBroken = (e: Event) => { (e.target as HTMLElement).style.visibility = 'hidden' }
</script>

<template>
  <li class="row" :class="match.sport">
    <p class="context">
      <span class="comp">{{ context }}</span>
      <span v-if="state" class="state" :class="match.status">{{ state }}</span>
      <span v-else class="time">{{ time }}</span>
    </p>

    <template v-if="match.sport === 'f1'">
      <p class="race">{{ match.session }}</p>
      <p class="place">{{ match.title }}, {{ match.place }}</p>
      <template v-if="match.results?.length">
        <ol class="podium">
          <li v-for="r in match.results.slice(0, 3)" :key="r.name">
            <span class="tile small">{{ r.pos }}</span><span class="name">{{ r.name }}</span><span class="gap">{{ r.time }}</span>
          </li>
        </ol>
        <details v-if="match.results.length > 3">
          <summary>Classement complet</summary>
          <ol class="podium">
            <li v-for="r in match.results.slice(3)" :key="r.name">
              <span class="pos">{{ r.pos }}</span><span class="name">{{ r.name }}</span><span class="gap">{{ r.time }}</span>
            </li>
          </ol>
        </details>
      </template>
      <p v-else-if="match.status === 'finished'" class="place">Classement pas encore disponible.</p>
    </template>

    <template v-else>
      <div v-for="(s, i) in sides" :key="i" class="side" :class="{ lost: s.lost }">
        <img v-if="s.team?.logo" :src="s.team.logo" alt="" width="24" height="24" loading="lazy" @error="hideBroken">
        <span v-else class="nologo" />
        <span class="name">{{ s.team?.name }}</span>
        <span v-if="s.sets.length" class="sets"><span v-for="(p, n) in s.sets" :key="n">{{ p }}</span></span>
        <span v-if="s.score != null" class="tile">{{ s.score }}</span>
      </div>
      <p v-if="details || (match.stream && match.status !== 'finished')" class="more">
        <span>{{ details }}</span>
        <a v-if="match.stream && match.status !== 'finished'" :href="match.stream" target="_blank" rel="noopener">Voir le stream</a>
      </p>
    </template>
  </li>
</template>

<style scoped>
.row { background: var(--row); border-left: 6px solid var(--sport); padding: 10px 12px 12px; }
p { margin: 0; }
.context { display: flex; justify-content: space-between; gap: 12px; font-size: .875rem; color: var(--soft); margin-bottom: 6px; }
.comp { min-width: 0; overflow-wrap: anywhere; }
.time, .state { flex: none; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
.state.live { color: var(--live); }
.side { display: flex; align-items: center; gap: 10px; min-height: 36px; }
.side + .side { margin-top: 4px; }
.side img { object-fit: contain; flex: none; }
.nologo { width: 24px; flex: none; }
.name { flex: 1; min-width: 0; font: 600 1.25rem/1.15 'Barlow Condensed', sans-serif; overflow-wrap: anywhere; }
.lost .name { color: var(--soft); }
/* Les chiffres d'un marqueur de table, avec la pliure au milieu. */
.tile {
  flex: none; min-width: 36px; padding: 0 7px; text-align: center; border-radius: 3px;
  font: 700 1.625rem/36px 'Barlow Condensed', sans-serif; font-variant-numeric: tabular-nums; color: var(--tile-ink);
  background: linear-gradient(var(--tile) calc(50% - .5px), var(--row) calc(50% - .5px) calc(50% + .5px), var(--tile) calc(50% + .5px));
}
.lost .tile { opacity: .62; }
.tile.small { min-width: 26px; padding: 0 4px; font-size: 1.125rem; line-height: 26px; }
.sets { display: flex; gap: 8px; color: var(--soft); font-variant-numeric: tabular-nums; font-size: .875rem; }
.sets span { min-width: 1.2em; text-align: right; }
.more { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; font-size: .875rem; color: var(--soft); }
.more a { color: var(--ink); font-weight: 600; }
.race { font: 700 1.375rem/1.15 'Barlow Condensed', sans-serif; }
.place { font-size: .9375rem; color: var(--soft); }
.podium { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 4px; }
.podium li { display: flex; align-items: center; gap: 10px; }
.podium .name { font-size: 1.125rem; }
.pos { width: 26px; text-align: center; font-variant-numeric: tabular-nums; color: var(--soft); }
.gap { font-size: .875rem; color: var(--soft); font-variant-numeric: tabular-nums; }
summary { padding: 10px 0 2px; font-weight: 600; font-size: .9375rem; cursor: pointer; }
</style>
