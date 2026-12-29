<script setup lang="ts">
import type { Comeback } from '~/composables/useReturns'

const router = useRouter()
const repo = useReturns()
const today = todayStr()
const list = ref<Comeback[]>([])
const loaded = ref(false)
const sharing = ref(false)

async function load() {
  list.value = (await repo.read()).list
  loaded.value = true
}
onMounted(load)
watch(useSync().dataVersion, load)

const recent = computed(() => [...list.value].reverse())
const longest = computed(() => Math.max(1, ...list.value.map(r => r.gap)))
const seams = computed(() => list.value.map(r => ({ seed: r.date, gap: r.gap })))
const summary = computed(() => {
  const trend = returnTrend(list.value)
  if (trend) return t('returns.quicker', { before: average(trend.before), now: average(trend.now) })
  return t('returns.longest', { n: longest.value })
})
const average = (n: number) => n.toLocaleString(dateLocale(), { maximumFractionDigits: 1 })
const dateOf = (d: string) => (d.slice(0, 4) === today.slice(0, 4) ? fmtShort(d) : fmtDate(d))

const from = String(window.history.state?.back ?? '')
const backLabel = from.startsWith('/app/progress') ? t('tabs.progress') : t('tabs.today')
function back() {
  if (from) router.back()
  else navigateTo('/app')
}
</script>

<template>
  <div class="k-page k-push">
    <div class="k-nav">
      <button class="k-back" @click="back">
        <svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2L2 10l8 8" /></svg>
        {{ backLabel }}
      </button>
    </div>
    <div v-if="loaded && list.length" class="k-stack" style="padding-top:8px; padding-bottom:40px; gap:18px;">
      <FillNumber :text="String(list.length)" :layers="[]" :label="t('returns.count', { n: list.length })" :seams="seams" />
      <div style="padding:0 4px;">
        <h1 class="k-large">{{ t('returns.count', { n: list.length }) }}</h1>
        <p style="margin:8px 0 0; font-size:15.5px; font-weight:500; line-height:1.4; color:var(--k-sub);">{{ summary }}</p>
      </div>
      <button class="k-btn primary block" @click="sharing = true">{{ t('returns.share') }}</button>
      <ul class="k-log">
        <li v-for="r in recent" :key="r.date">
          <span>{{ dateOf(r.date) }}</span>
          <i aria-hidden="true" :style="{ width: `${Math.max(6, (r.gap / longest) * 100)}%` }" />
          <b>{{ t('returns.after', { n: r.gap }) }}</b>
        </li>
      </ul>
    </div>
    <div v-else-if="loaded" class="k-empty">
      <b>{{ t('returns.emptyTitle') }}</b>
      <span>{{ t('returns.emptyText') }}</span>
    </div>
  </div>
  <ReturnCard v-if="sharing" @close="sharing = false" />
</template>
