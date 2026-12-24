<script setup lang="ts">
import type { StatEntry, StatHabit } from '~/composables/useStats'

const props = defineProps<{
  habits: StatHabit[]
  entries: StatEntry[]
  year: number
  month: number
  today: string
  challengeStart: string | null
}>()

const plus = usePlus()
const { accentHex, theme } = useTheme()
const { show: toast } = useToast()

const WIDTH = 1080
const HEIGHT = 1350
const FONT = '-apple-system, system-ui, sans-serif'

const canvas = ref<HTMLCanvasElement | null>(null)
const scope = ref<'month' | 'year'>('month')
const sharing = ref(false)

const summary = computed(() => periodSummary({
  habits: props.habits,
  entries: props.entries,
  year: props.year,
  month: scope.value === 'month' ? props.month : null,
  today: props.today,
  challengeStart: props.challengeStart,
}))

const percent = (n: number) => (percentFirst() ? `%${n}` : `${n}%`)

function draw() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  const dark = theme.value === 'dark'
  const ink = dark ? '#f4f5f7' : '#111114'
  const sub = dark ? '#9a9ea8' : '#62666f'
  ctx.fillStyle = dark ? '#0e0f12' : '#f3f4f6'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = sub
  ctx.font = `600 52px ${FONT}`
  ctx.fillText(scope.value === 'month' ? fmtMonth(props.year, props.month) : String(props.year), 90, 170)

  ctx.fillStyle = accentHex.value
  ctx.font = `800 300px ${FONT}`
  ctx.fillText(percent(summary.value.consistency), 80, 560)

  ctx.fillStyle = ink
  ctx.font = `650 56px ${FONT}`
  ctx.fillText(t('stats.consistency'), 90, 650)

  const rows = [
    [summary.value.kept, t('summary.kept')],
    [summary.value.activeDays, t('summary.activeDays')],
    [summary.value.bestRun, t('summary.bestRun')],
  ]
  rows.forEach(([value, label], i) => {
    const y = 830 + i * 120
    ctx.fillStyle = ink
    ctx.font = `800 80px ${FONT}`
    ctx.fillText(String(value), 90, y)
    ctx.fillStyle = sub
    ctx.font = `500 46px ${FONT}`
    ctx.fillText(String(label), 300, y)
  })

  ctx.fillStyle = sub
  ctx.font = `700 44px ${FONT}`
  ctx.fillText('upkept', 90, HEIGHT - 90)
}

onMounted(draw)
watch([summary, accentHex, theme, scope], draw)

async function share() {
  if (!canvas.value || sharing.value) return
  sharing.value = true
  try {
    const period = scope.value === 'month' ? `${props.year}-${String(props.month).padStart(2, '0')}` : props.year
    await plus.share(canvas.value.toDataURL('image/png').split(',')[1], `upkept-${period}.png`)
  } catch {
    toast(t('plus.failed'), true)
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <section class="k-summary" :class="{ locked: !plus.isPlus.value }">
    <div class="k-panel-title" style="padding:6px 4px 0; display:flex; justify-content:space-between; align-items:center;">
      {{ t('summary.title') }}
      <span v-if="!plus.isPlus.value" class="k-plus-badge">{{ t('plus.locked') }}</span>
    </div>
    <div class="k-seg" role="tablist" :aria-label="t('summary.title')">
      <button v-for="s in (['month', 'year'] as const)" :key="s" role="tab" :class="{ on: scope === s }" :aria-selected="scope === s" @click="scope = s; haptic()">{{ t(`summary.${s}`) }}</button>
    </div>
    <div class="k-summary-preview">
      <canvas ref="canvas" :width="WIDTH" :height="HEIGHT" :aria-label="t('summary.title')" role="img" />
    </div>
    <button v-if="plus.isPlus.value" class="k-btn accent block" :disabled="sharing" @click="share">{{ t('summary.share') }}</button>
    <NuxtLink v-else to="/app/plus" class="k-btn accent block">{{ t('summary.unlock') }}</NuxtLink>
  </section>
</template>
