<script setup lang="ts">
import type { CardTheme, ReturnCard } from '~/composables/useReturnCard'

const emit = defineEmits<{ close: [] }>()
const { theme: appTheme, mono, accent, accentHex } = useTheme()
const { show: toast } = useToast()
const db = useDb()
const habits = useHabits()
const returns = useReturns()

const theme = ref<CardTheme>(appTheme.value)
const card = ref<ReturnCard | null>(null)
const files = reactive<Partial<Record<CardTheme, File>>>({})
const previews = reactive<Partial<Record<CardTheme, string>>>({})

const colorsFor = (own: (string | null)[], look: CardTheme) => {
  const base = accent.value === 'ink' ? (look === 'dark' ? '#f4f5f7' : '#111114') : accentHex.value
  return mono.value || !own.length ? [base] : own.map(c => c || base)
}

async function render() {
  const today = todayStr()
  const [active, { list }, start, counter] = await Promise.all([
    habits.listActive(), returns.read(), db.getMeta('challenge_start_date'), db.getMeta('day_counter'),
  ])
  const dayNo = start && counter !== '0' ? challengeDay(start, today) : null
  const own = active.map(h => h.color)
  for (const look of [theme.value, theme.value === 'dark' ? 'light' : 'dark'] as const) {
    card.value = {
      number: String(dayNo ?? list.length),
      caption: dayNo == null ? '' : t('today.dayN', { n: dayNo }),
      line: t('returns.cardLine', { n: list.length }),
      colors: colorsFor(own, look),
      seams: list.map(r => ({ seed: r.date, gap: r.gap })),
    }
    const blob = await drawReturnCard(card.value, look)
    files[look] = new File([blob], 'upkept.png', { type: 'image/png' })
    previews[look] = URL.createObjectURL(blob)
  }
}
onMounted(() => render().catch(fail))
onUnmounted(() => { for (const url of Object.values(previews)) URL.revokeObjectURL(url) })

function fail(err: unknown) {
  console.warn('return card:', err)
  toast(t('returns.shareFailed'), true)
}
async function share() {
  const file = files[theme.value]
  if (!file) return
  haptic()
  await shareImage(file).catch(fail)
}
</script>

<template>
  <div class="k-sheet-scrim" @click="emit('close')" />
  <div class="k-sheet" role="dialog" aria-modal="true" :aria-label="t('returns.share')" @keydown.esc="emit('close')">
    <span class="k-grabber" aria-hidden="true" />
    <span class="k-title">{{ t('returns.share') }}</span>
    <div class="k-card-shot">
      <img v-if="previews[theme]" :src="previews[theme]" :alt="card ? `${card.caption} ${card.line}`.trim() : ''" width="1080" height="1920">
    </div>
    <div class="k-seg" role="radiogroup" :aria-label="t('settings.theme')">
      <button v-for="look in (['light', 'dark'] as const)" :key="look" role="radio" :class="{ on: theme === look }" :aria-checked="theme === look" @click="theme = look; haptic()">{{ t(`settings.${look}`) }}</button>
    </div>
    <p class="k-micro">{{ t('returns.cardNote') }}</p>
    <div style="display:grid; grid-template-columns:1fr 1.6fr; gap:8px;">
      <button class="k-btn" @click="emit('close')">{{ t('common.close') }}</button>
      <button class="k-btn primary" :disabled="!files[theme]" @click="share">{{ t('returns.shareAction') }}</button>
    </div>
  </div>
</template>

<style scoped>
.k-card-shot { align-self: center; height: min(48vh, 460px); aspect-ratio: 9 / 16; border-radius: 22px; overflow: hidden; background: var(--k-fill); box-shadow: 0 0 0 1px var(--k-line); }
.k-card-shot img { display: block; width: 100%; height: 100%; }
</style>
