<script setup lang="ts">
import { computed } from 'vue'
import { siKick, siTwitch, siYoutube } from 'simple-icons'
import CrownIcon from './CrownIcon.vue'
import type { Match, Stream } from '../types'

const props = defineProps<{ match: Match }>()
const PLATFORMS = [
  { host: /(^|\.)twitch\.tv$/, name: 'Twitch', icon: siTwitch },
  { host: /(^|\.)(youtube\.com|youtu\.be)$/, name: 'YouTube', icon: siYoutube },
  { host: /(^|\.)kick\.com$/, name: 'Kick', icon: siKick },
]
const LANGS = new Intl.DisplayNames('fr', { type: 'language' })
const langName = (code: string) => { try { return LANGS.of(code) } catch { return code } }

function describe(s: Stream) {
  const url = new URL(s.url)
  const platform = PLATFORMS.find((p) => p.host.test(url.hostname))
  const first = decodeURIComponent(url.pathname.split('/')[1] ?? '')
  // youtube.com/watch?v=… ne dit pas le nom de la chaîne.
  const channel = platform?.name === 'YouTube' ? (first.startsWith('@') ? first.slice(1) : 'YouTube') : platform ? first : url.hostname.replace(/^www\./, '')
  return { url: s.url, platform, channel: channel || platform?.name, lang: s.lang === 'fr' ? '' : langName(s.lang) }
}

// Toutes les chaînes françaises ; à défaut, la diffusion principale dans une autre langue.
const streams = computed(() => {
  const all = props.match.streams ?? []
  const french = all.filter((s) => s.lang === 'fr').sort((a, b) => Number(b.official) - Number(a.official))
  const other = all.find((s) => s.main) ?? all.find((s) => s.official) ?? all[0]
  const seen = new Set<string>()
  return (french.length ? french : other ? [other] : []).map(describe).filter((s) => {
    const key = `${s.platform?.name}/${s.channel?.toLowerCase()}`
    return !seen.has(key) && seen.add(key)
  })
})
</script>

<template>
  <ul v-if="streams.length || match.tv?.length" class="tv" aria-label="Diffusion">
    <li v-for="s in streams" :key="s.url">
      <a :href="s.url" target="_blank" rel="noopener">
        <svg v-if="s.platform" viewBox="0 0 24 24" width="16" height="16" role="img" :aria-label="s.platform.name"><path :d="s.platform.icon.path" /></svg>
        {{ s.channel }}<span v-if="s.lang" class="soft">({{ s.lang }})</span>
      </a>
    </li>
    <li v-for="b in match.tv" :key="b.name">
      <CrownIcon v-if="b.paid" />{{ b.name }}<span v-if="b.some" class="soft">(certains matchs)</span>
    </li>
  </ul>
</template>

<style scoped>
.tv { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0 16px; font-size: .9375rem; font-weight: 600; }
li, a { display: flex; align-items: center; gap: 6px; min-height: 32px; overflow-wrap: anywhere; }
a { color: inherit; text-underline-offset: 3px; }
a svg { flex: none; fill: currentColor; }
.soft { font-weight: 400; color: var(--soft); }
</style>
