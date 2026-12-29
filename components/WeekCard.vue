<script setup lang="ts">
import type { ReasonTag } from '~/composables/useEntries'
import type { WeekReview } from '~/composables/useWeek'

const props = defineProps<{ review: WeekReview; reasons: ReasonTag[]; comebacks: number; current: boolean }>()
const emit = defineEmits<{ close: [] }>()

const bars = computed(() => props.review.days.map(d => ({
  date: d.date,
  label: fmtWeekdayMin(d.date),
  height: d.value === null ? '6px' : `${Math.max(6, Math.round(d.value * 52))}px`,
  empty: !d.value,
})))
const line = computed(() => t(props.current ? 'week.active' : 'week.activeLast', { n: props.review.active }))
const notes = computed(() => {
  const reason = props.reasons.find(r => r.id === props.review.reason?.id)
  return [
    props.comebacks ? t('returns.count', { n: props.comebacks }) : '',
    props.review.hardest ? t('week.hardest', { day: fmtWeekdayLong(props.review.hardest) }) : '',
    reason ? t('week.reason', { name: reason.name }) : '',
  ].filter(Boolean)
})
</script>

<template>
  <section class="k-panel k-review" :aria-label="t('week.title')">
    <div class="k-panel-title">
      {{ t('week.title') }}
      <button class="k-icon-btn" :aria-label="t('common.close')" @click="emit('close')">
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" /></svg>
      </button>
    </div>
    <div class="k-week" aria-hidden="true">
      <div v-for="b in bars" :key="b.date"><i :class="{ empty: b.empty }" :style="{ height: b.height }" /><span>{{ b.label }}</span></div>
    </div>
    <b>{{ line }}</b>
    <ul v-if="notes.length"><li v-for="n in notes" :key="n">{{ n }}</li></ul>
  </section>
</template>

<style scoped>
.k-review { margin-top: 18px; animation: kRise .4s ease both; }
.k-review .k-panel-title { align-items: center; }
.k-review .k-icon-btn { margin: -10px -12px -10px 0; color: var(--k-sub); }
.k-review .k-icon-btn svg { width: 14px; height: 14px; }
.k-review .k-week { height: 74px; }
.k-review .k-week i { border-radius: 6px; }
.k-review .k-week i.empty { background: var(--k-empty); }
.k-review b { font-size: 16px; font-weight: 700; line-height: 1.3; }
.k-review ul { list-style: none; margin: -4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; font-size: 14px; font-weight: 500; line-height: 1.4; color: var(--k-sub); }
</style>
