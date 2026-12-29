<script setup lang="ts">
import type { Habit } from '~/composables/useHabits'
import type { Entry, EntryStatus, ReasonTag } from '~/composables/useEntries'
import type { ReturnState } from '~/composables/useReturns'

const HINT_KEY = 'row_hint_seen'
const WEEK_KEY = 'week_review_closed'

const habitsRepo = useHabits()
const entriesRepo = useEntries()
const db = useDb()
const syncApi = useSync()
const returnsRepo = useReturns()
const { mono, accentHex } = useTheme()

const today = todayStr()
const day = ref(today)
const isToday = computed(() => day.value === today)
const habits = ref<Habit[]>([])
const byHabit = ref<Record<number, Entry>>({})
const history = ref<Entry[]>([])
const reasons = ref<ReasonTag[]>([])
const startDate = ref<string | null>(null)
const counterOn = ref(true)
const keptTotal = ref(0)
const hintSeen = ref(localStorage.getItem(HINT_KEY) === '1')
const returns = ref<ReturnState>({ list: [], gap: 0, missed: null })
const sealing = ref(false)
const cameBack = useState('came_back', () => false)
const dismissedOn = useState<string | null>('return_dismissed', () => null)
const loaded = ref(false)
let sealTimer: ReturnType<typeof setTimeout> | undefined

async function readReturns() {
  const before = returns.value
  const next = await returnsRepo.read()
  const returned = next.list.at(-1)?.date === today && (before.gap > 0 || cameBack.value)
  returns.value = next
  cameBack.value = false
  if (!returned) return
  haptic('success')
  sealing.value = true
  clearTimeout(sealTimer)
  sealTimer = setTimeout(() => { sealing.value = false }, 1900)
}
onUnmounted(() => clearTimeout(sealTimer))

async function load() {
  const target = day.value
  habits.value = await habitsRepo.listActive()
  const list = await entriesRepo.getForDate(target)
  if (target !== day.value) return
  byHabit.value = Object.fromEntries(list.map(e => [e.habit_id, e]))
  history.value = await entriesRepo.getRange(shiftDate(today, -29), today)
  reasons.value = await entriesRepo.listReasons()
  keptTotal.value = await entriesRepo.countKept()
  startDate.value = await db.getMeta('challenge_start_date')
  counterOn.value = (await db.getMeta('day_counter')) !== '0'
  await readReturns()
  loaded.value = true
}
onMounted(load)
watch(syncApi.dataVersion, load)
watch(day, () => {
  openId.value = null
  load()
})

const firstDay = computed(() => startDate.value && startDate.value <= today ? startDate.value : shiftDate(today, -29))
const canGoBack = computed(() => day.value > firstDay.value)

let steppedAt = 0
function stepDay(n: number) {
  if (n < 0 ? !canGoBack.value : isToday.value) return
  day.value = shiftDate(day.value, n)
}
function onStepUp(n: number) {
  steppedAt = performance.now()
  stepDay(n)
}
function onStepClick(n: number) {
  if (performance.now() - steppedAt > 500) stepDay(n)
}

const chromeHidden = useState('chrome_hidden', () => false)
const welcoming = computed(() => loaded.value && !habits.value.length)
const reasonFor = ref<Habit | null>(null)
const sharing = ref(false)
watch(() => welcoming.value || !!reasonFor.value || sharing.value, (v) => { chromeHidden.value = v }, { immediate: true })
onUnmounted(() => { chromeHidden.value = false })

const dayNo = computed(() => (counterOn.value && startDate.value ? challengeDay(startDate.value, day.value) : null))
const numberText = computed(() => String(dayNo.value ?? Number(day.value.slice(8))))
const caption = computed(() => {
  if (dayNo.value != null) return t('today.sinceStart', { n: dayNo.value })
  return isToday.value ? t('today.monthDay', { date: fmtShort(today) }) : fmtShort(day.value)
})
const headDate = computed(() => `${fmtWeekdayLong(day.value)}, ${fmtShort(day.value)}`)

const statusOf = (h: Habit) => byHabit.value[h.id]?.status ?? null
const counting = (h: Habit) => !!h.goal && h.kind !== 'quit'
const colorOf = (h: Habit) => (mono.value ? accentHex.value : h.color || accentHex.value)
const planned = computed(() => habits.value.filter(h => plannedOn(h, day.value, byHabit.value[h.id])))
const offToday = computed(() => habits.value.filter(h => !plannedOn(h, day.value, byHabit.value[h.id])))

const sections = computed(() => {
  const groups = new Map<string, Habit[]>()
  for (const h of planned.value) {
    const key = h.group_name ?? ''
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(h)
  }
  const ordered = [...groups].sort(([a], [b]) => Number(!!a) - Number(!!b))
  const named = ordered.some(([k]) => k)
  return [
    ...ordered.map(([name, list]) => ({ key: `g:${name}`, title: named ? name || t('today.otherGroup') : '', list, off: false })),
    { key: 'off', title: isToday.value ? t('today.notToday') : t('day.unplanned'), list: offToday.value, off: true },
  ].filter(s => s.list.length)
})

const holding = ref<number | null>(null)
const openId = ref<number | null>(null)
const popId = ref<number | null>(null)
const flash = ref(false)

const layers = computed(() => {
  const n = planned.value.length
  if (!n) return []
  return planned.value.map((h) => {
    let w = habitWeight(h, byHabit.value[h.id])
    if (holding.value === h.id) w = statusOf(h) === 'done' ? 0 : 1
    return { id: h.id, color: colorOf(h), value: w / n, faded: statusOf(h) === 'rest' && holding.value !== h.id }
  })
})
const fraction = computed(() => {
  const n = planned.value.length
  return n ? planned.value.reduce((a, h) => a + habitWeight(h, byHabit.value[h.id]), 0) / n : 0
})
const pct = computed(() => Math.round(fraction.value * 100))
const dayComplete = computed(() => planned.value.length > 0
  && planned.value.every(h => statusOf(h) === 'done' || statusOf(h) === 'rest')
  && planned.value.some(h => statusOf(h) === 'done'))

const recentDates = Array.from({ length: 30 }, (_, i) => shiftDate(today, i - 29))
const recent = computed(() => fractionsByDate(habits.value, history.value, recentDates))
const trace = computed(() => {
  if (!isToday.value || returns.value.gap || planned.value.some(h => statusOf(h))) return 0
  const past = recentDates.slice(0, -1).filter(d => d >= firstDay.value).map(d => recent.value[d]).filter((v): v is number => v != null)
  return past.length < 3 ? 0 : past.reduce((a, b) => a + b, 0) / past.length
})
const subCaption = computed(() => {
  if (!keptTotal.value) return ''
  return [t('today.keptTotal', { n: keptTotal.value }), trace.value > 0 ? t('today.traceNote') : ''].filter(Boolean).join(' · ')
})
const tubes = computed(() => {
  const f = recent.value
  return recentDates.map(d => d === day.value ? fraction.value : f[d] ?? 0).map(v => ({ h: `${Math.round(v * 34)}px`, op: v >= 1 ? 1 : 0.5 }))
})
const hour = ref(new Date().getHours())
const updateHour = () => { hour.value = new Date().getHours() }
onMounted(() => document.addEventListener('visibilitychange', updateHour))
onUnmounted(() => document.removeEventListener('visibilitychange', updateHour))
const closedWeek = ref(localStorage.getItem(WEEK_KEY))
const review = computed(() => {
  const start = reviewStart(today, hour.value)
  return isToday.value && start && closedWeek.value !== start ? weekReview(habits.value, history.value, start, today) : null
})
const weekComebacks = computed(() => {
  const days = review.value?.days
  return days ? returns.value.list.filter(r => r.date >= days[0].date && r.date <= days[6].date).length : 0
})
function closeReview() {
  const start = review.value?.start
  if (!start) return
  closedWeek.value = start
  localStorage.setItem(WEEK_KEY, start)
}
const firstTube = computed(() => fmtShort(shiftDate(today, -29)))

const seams = computed(() => returns.value.list.filter(r => r.date <= day.value).map(r => ({ seed: r.date, gap: r.gap })))
const lastReturn = computed(() => returns.value.list.at(-1) ?? null)
const todayReturn = computed(() => (isToday.value && lastReturn.value?.date === today ? lastReturn.value : null))
const crack = computed(() => {
  if (!isToday.value) return null
  if (returns.value.gap) return { seed: today, gap: returns.value.gap }
  return sealing.value && todayReturn.value ? { seed: today, gap: todayReturn.value.gap } : null
})
const smallOptions = computed(() => {
  const open = planned.value.filter(h => !statusOf(h))
  const build = open.filter(h => h.kind !== 'quit')
  return build.length ? build : open
})
const returning = computed(() => isToday.value && returns.value.gap > 0 && dismissedOn.value !== today
  && smallOptions.value.length > 0 && !planned.value.some(h => statusOf(h) === 'rest'))
const smallPick = ref<number | null>(null)
const smallHabit = computed(() => smallOptions.value.find(h => h.id === smallPick.value) ?? smallOptions.value[0] ?? null)
const returnTitle = computed(() => {
  const { gap, missed } = returns.value
  if (gap >= 14) return t('returns.titleLong')
  if (gap > 1) return t('returns.titleDays', { n: gap })
  return missed === shiftDate(today, -1) ? t('returns.titleYesterday') : t('returns.titleOne')
})
const filling = ref(false)
let fillTimer: ReturnType<typeof setTimeout> | undefined

async function comeBack() {
  const h = smallHabit.value
  if (!h) return
  const { status, amount } = smallEntry(h)
  await write(h, status, { amount })
}
function startFill(e: PointerEvent) {
  if (e.button > 0) return
  filling.value = true
  clearTimeout(fillTimer)
  fillTimer = setTimeout(() => {
    filling.value = false
    comeBack()
  }, 800)
}
function stopFill() {
  clearTimeout(fillTimer)
  filling.value = false
}
onUnmounted(stopFill)

function fixMissed() {
  if (returns.value.missed) day.value = returns.value.missed
}

const missedHabits = computed(() => {
  const date = todayReturn.value?.missed
  if (!date) return []
  return habits.value.flatMap((h) => {
    const entry = history.value.find(e => e.habit_id === h.id && e.date === date)
    return h.kind !== 'quit' && plannedOn(h, date, entry) && (!entry || entry.status === 'missed') ? [{ h, entry }] : []
  })
})
const missedReason = computed(() => missedHabits.value.find(m => m.entry?.reason_tag_id != null)?.entry?.reason_tag_id ?? null)

async function setMissedReason(id: number) {
  const date = todayReturn.value?.missed
  if (!date) return
  haptic()
  const reason = missedReason.value === id ? null : id
  for (const { h, entry } of missedHabits.value) await entriesRepo.upsert({ habit_id: h.id, date, status: 'missed', reason_tag_id: reason, note: entry?.note ?? null })
  history.value = await entriesRepo.getRange(shiftDate(today, -29), today)
}

const numberLabel = computed(() => [
  caption.value,
  t('today.filled', { n: pct.value }),
  seams.value.length ? t('returns.count', { n: seams.value.length }) : '',
].filter(Boolean).join(', '))

function words(h: Habit, s: EntryStatus | null) {
  return statusMeta(s, h.kind)
}

function rowLabel(h: Habit) {
  const s = statusOf(h)
  const e = byHabit.value[h.id]
  if (holding.value === h.id) return s === 'done' ? t('today.draining') : t('today.filling')
  if (e?.reason_tag_id != null) {
    const r = reasons.value.find(x => x.id === e.reason_tag_id)
    if (r) return `${words(h, s).label} · ${r.name}`
  }
  if (e?.note && s === 'missed') return `${words(h, s).label} · ${e.note}`
  if (counting(h) && (!s || s === 'partial' || (s === 'done' && (e?.amount ?? 0) > h.goal!))) return fmtProgress(e?.amount, h.goal!, h.unit)
  if (!s) return t('status.empty')
  return words(h, s).label
}

function learnHint() {
  if (hintSeen.value) return
  hintSeen.value = true
  localStorage.setItem(HINT_KEY, '1')
}

const stepping = (h: Habit) => counting(h) && (!statusOf(h) || statusOf(h) === 'partial')

function quickLabel(h: Habit) {
  if (stepping(h)) return `${h.name}: ${t('editor.more', { step: fmtAmount(goalStep(h.goal!)) })}`
  return `${h.name}: ${statusOf(h) ? t('today.options') : words(h, 'done').label}`
}

async function quick(h: Habit) {
  if (stepping(h)) return setAmount(h, stepAmount(byHabit.value[h.id]?.amount ?? 0, h.goal!, 1))
  if (statusOf(h)) {
    openId.value = h.id
    return
  }
  haptic('soft')
  await complete(h)
}

function rowGlyph(h: Habit) {
  const s = statusOf(h)
  return !s || stepping(h) ? '+' : words(h, s).glyph
}

function fillWidth(h: Habit) {
  const s = statusOf(h)
  if (holding.value === h.id) return s === 'done' ? '0%' : '100%'
  if (s === 'rest' || s === 'missed') return '0%'
  return `${Math.round(habitWeight(h, byHabit.value[h.id]) * 100)}%`
}

function fillOpacity(h: Habit) {
  if (holding.value === h.id) return 1
  return statusOf(h) === 'partial' ? 0.3 : 1
}

const solid = (h: Habit) => statusOf(h) === 'done' && holding.value !== h.id

function celebrate(wasComplete: boolean) {
  if (dayComplete.value && !wasComplete) {
    haptic('success')
    flash.value = false
    requestAnimationFrame(() => { flash.value = true })
    setTimeout(() => { flash.value = false }, 1700)
  }
}

function pop(id: number) {
  popId.value = id
  setTimeout(() => { if (popId.value === id) popId.value = null }, 420)
}

async function write(h: Habit, status: EntryStatus | null, extra: Partial<Entry> = {}) {
  const was = dayComplete.value
  const cur = byHabit.value[h.id]
  if (!status) {
    const { [h.id]: _, ...rest } = byHabit.value
    byHabit.value = rest
  } else {
    byHabit.value = { ...byHabit.value, [h.id]: { ...(cur ?? {}), habit_id: h.id, date: day.value, status, reason_tag_id: null, note: null, amount: null, ...extra } as Entry }
  }
  pop(h.id)
  celebrate(was)
  const wasKept = cur?.status === 'done' || cur?.status === 'partial'
  const isKept = status === 'done' || status === 'partial'
  keptTotal.value += Number(isKept) - Number(wasKept)
  if (!status) await entriesRepo.remove(h.id, day.value)
  else await entriesRepo.upsert({ habit_id: h.id, date: day.value, status, amount: extra.amount ?? null, reason_tag_id: extra.reason_tag_id ?? null, note: extra.note ?? null })
  await readReturns()
}

async function complete(h: Habit) {
  const s = statusOf(h)
  if (s === 'done') return write(h, null)
  return write(h, 'done', counting(h) ? { amount: h.goal } : {})
}

async function setAmount(h: Habit, n: number) {
  const amount = Math.max(0, Math.round(n * 100) / 100)
  const s = amountStatus(h.goal!, amount)
  haptic()
  const cur = byHabit.value[h.id]
  await write(h, s, s === 'partial' ? { amount, reason_tag_id: cur?.reason_tag_id ?? null, note: cur?.note ?? null } : s ? { amount } : {})
}

const reasonPick = ref<number | null>(null)
const reasonNote = ref('')

async function pick(h: Habit, s: EntryStatus) {
  openId.value = null
  haptic()
  if (statusOf(h) === s) return write(h, null)
  await write(h, s)
  if (s === 'missed') {
    reasonFor.value = h
    reasonPick.value = null
    reasonNote.value = ''
  }
}

async function saveReason() {
  const h = reasonFor.value
  if (!h) return
  reasonFor.value = null
  const note = reasonNote.value.trim() || null
  if (reasonPick.value == null && !note) return
  await write(h, 'missed', { reason_tag_id: reasonPick.value, note })
}

let holdTimer: ReturnType<typeof setTimeout> | undefined
let held = false
let downAt: { x: number; y: number } | null = null

function onDown(h: Habit, e: PointerEvent) {
  if (e.button > 0) return
  clearTimeout(holdTimer)
  held = false
  downAt = { x: e.clientX, y: e.clientY }
  holding.value = h.id
  holdTimer = setTimeout(() => {
    held = true
    learnHint()
    holding.value = null
    haptic('soft')
    complete(h)
  }, 620)
}

function onMove(e: PointerEvent) {
  if (!downAt || holding.value == null) return
  if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) cancelHold()
}

function swallowClick() {
  const stop = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  const release = () => {
    clearTimeout(timer)
    document.removeEventListener('click', stop, true)
    document.removeEventListener('pointerdown', release, true)
  }
  const timer = setTimeout(release, 350)
  document.addEventListener('click', stop, true)
  document.addEventListener('pointerdown', release, true)
}

function onUp(h: Habit) {
  clearTimeout(holdTimer)
  if (!held && holding.value === h.id) {
    learnHint()
    openId.value = h.id
    swallowClick()
  }
  holding.value = null
  held = false
  downAt = null
}

function cancelHold() {
  clearTimeout(holdTimer)
  holding.value = null
  downAt = null
}

function onKey(h: Habit, e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    openId.value = h.id
  }
}

function onDocDown(e: PointerEvent) {
  if (openId.value == null) return
  if (!(e.target as Element).closest('.k-hopts')) openId.value = null
}
onMounted(() => document.addEventListener('pointerdown', onDocDown))
onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocDown)
  clearTimeout(holdTimer)
})

const OPTIONS: EntryStatus[] = ['done', 'partial', 'missed', 'rest']
function options(h: Habit) {
  return OPTIONS.map(s => ({ s, label: h.kind === 'quit' && s !== 'partial' && s !== 'rest' ? statusMeta(s, 'quit').label : t(`status.${s}Short`) }))
}

const unlogged = computed(() => planned.value.filter(h => !statusOf(h)))
const restLabel = computed(() => {
  const scope = isToday.value ? 'today' : 'day'
  return unlogged.value.length ? t(`${scope}.restDay`) : t(`${scope}.restUndo`)
})
const canUndoRest = computed(() => planned.value.length > 0 && !unlogged.value.length && planned.value.some(h => statusOf(h) === 'rest'))

async function toggleRestDay() {
  haptic()
  if (unlogged.value.length) {
    for (const h of unlogged.value) await entriesRepo.upsert({ habit_id: h.id, date: day.value, status: 'rest' })
  } else {
    for (const h of planned.value) if (statusOf(h) === 'rest') await entriesRepo.remove(h.id, day.value)
  }
  await load()
}
</script>

<template>
  <div v-if="loaded && habits.length" class="k-page k-today">
    <div class="k-today-head">
      <span class="k-today-date">{{ headDate }}</span>
      <span style="display:flex; align-items:center; gap:10px;">
        <span class="k-today-pct">{{ percentFirst() ? `%${pct}` : `${pct}%` }}</span>
        <NuxtLink to="/app/habit/new" class="k-fab" :aria-label="t('common.addHabit')">
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 3v12M3 9h12" /></svg>
        </NuxtLink>
      </span>
    </div>

    <FillNumber :text="numberText" :layers="layers" :label="numberLabel" live :flash="flash" :slow-id="holding" :glow="accentHex" :trace="trace" :seams="seams" :crack="crack" :sealing="sealing">
      <div v-if="flash" class="k-number-flash">{{ t('today.complete') }}</div>
    </FillNumber>

    <div class="k-caption">
      <span class="k-caption-text"><b>{{ caption }}</b><small v-if="subCaption">{{ subCaption }}</small></span>
      <div class="k-day-nav">
        <button :aria-label="t('today.prevDay')" :disabled="!canGoBack" @pointerup="onStepUp(-1)" @click="onStepClick(-1)">
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 9H3M8 4 3 9l5 5" /></svg>
        </button>
        <button :aria-label="t('today.nextDay')" :disabled="isToday" @pointerup="onStepUp(1)" @click="onStepClick(1)">
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5" /></svg>
        </button>
      </div>
    </div>

    <div v-if="!returning" class="k-tubes" aria-hidden="true">
      <span v-for="(tb, i) in tubes" :key="i" class="k-tube"><i :style="{ height: tb.h, opacity: tb.op }" /></span>
    </div>
    <div v-if="!returning" class="k-tube-legend" aria-hidden="true"><span>{{ firstTube }}</span><span>{{ t('common.today').toLocaleLowerCase(dateLocale()) }}</span></div>

    <div class="k-side">
    <section v-if="returning && smallHabit" class="k-return" :aria-label="returnTitle">
      <h2>{{ returnTitle }}</h2>
      <p>{{ t('returns.kept', { n: keptTotal }) }}</p>
      <div class="k-rows k-glass" role="radiogroup" :aria-label="t('returns.pick')">
        <button
          v-for="h in smallOptions" :key="h.id" role="radio" class="k-small" :class="{ on: h.id === smallHabit.id }"
          :aria-checked="h.id === smallHabit.id" @click="smallPick = h.id; haptic()"
        >
          <span class="k-dot" :style="{ background: colorOf(h) }" />
          <b>{{ h.name }}</b>
          <em>{{ smallLabel(h) }}</em>
        </button>
      </div>
      <button
        class="k-hold" :class="{ on: filling }" data-no-ptr
        @pointerdown="startFill" @pointerup="stopFill" @pointercancel="stopFill" @pointerleave="stopFill"
        @contextmenu.prevent @click="$event.detail === 0 && comeBack()"
      ><i aria-hidden="true" /><span>{{ t('returns.hold') }}</span></button>
      <div class="k-return-links">
        <button class="k-link" @click="dismissedOn = today">{{ t('returns.showAll') }}</button>
        <button class="k-link" @click="fixMissed">{{ t('returns.fix') }}</button>
      </div>
    </section>

    <template v-else>
    <NuxtLink v-if="todayReturn" to="/app/returns" class="k-count">
      <strong>{{ returns.list.length }}</strong>
      <span>{{ t('returns.countText') }}<br>{{ t('returns.countSub') }}</span>
      <svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l8 8-8 8" /></svg>
    </NuxtLink>
    <button v-if="todayReturn" class="k-btn block" style="margin-top:8px;" @click="sharing = true">{{ t('returns.share') }}</button>
    <WeekCard v-if="review" :review="review" :reasons="reasons" :comebacks="weekComebacks" :current="review.days[6].date === today" @close="closeReview" />
    <div class="k-rows k-glass">
      <template v-for="sec in sections" :key="sec.key">
        <div v-if="sec.title" class="k-rows-label">{{ sec.title }}</div>
        <div v-for="h in sec.list" :key="h.id" class="k-hrow" :class="{ off: sec.off, open: openId === h.id }">
          <button v-if="openId === h.id" class="k-hhead" :aria-label="`${h.name}, ${t('common.close')}`" @click="openId = null"><span class="k-dot" :style="{ background: colorOf(h) }" />{{ h.name }}</button>
          <button
            v-if="openId !== h.id"
            class="k-hbtn" :class="{ holding: holding === h.id, pop: popId === h.id }"
            :style="{ color: solid(h) ? '#fff' : 'var(--k-ink)' }"
            :aria-label="`${h.name}, ${rowLabel(h)}. ${t('today.rowHelp')}`"
            data-no-ptr
            @pointerdown="onDown(h, $event)" @pointermove="onMove" @pointerup="onUp(h)"
            @pointercancel="cancelHold" @pointerleave="cancelHold" @keydown="onKey(h, $event)"
            @contextmenu.prevent
          >
            <span class="k-hfill" :style="{ width: fillWidth(h), background: colorOf(h), opacity: fillOpacity(h) }" />
            <span class="k-hdot" :style="{ background: statusOf(h) ? (solid(h) ? '#fff' : colorOf(h)) : 'transparent', boxShadow: `0 0 0 3px ${solid(h) ? 'rgba(255,255,255,0.35)' : colorOf(h) + '33'}` }" />
            <span class="k-htext">
              <b>{{ h.name }}</b>
              <small>{{ rowLabel(h) }}</small>
            </span>
          </button>
          <button v-if="openId !== h.id" class="k-hquick" data-no-ptr :aria-label="quickLabel(h)" @click="quick(h)">
            <span
              class="k-hglyph" aria-hidden="true"
              :style="{ background: solid(h) ? 'rgba(255,255,255,0.95)' : 'var(--k-fill)', color: solid(h) ? colorOf(h) : 'var(--k-ink)' }"
            >{{ rowGlyph(h) }}</span>
          </button>
          <div v-if="openId === h.id && counting(h)" class="k-hopts goal" role="group" :aria-label="h.name">
            <button class="big" :aria-label="t('editor.less', { step: fmtAmount(goalStep(h.goal!)) })" @mousedown.prevent @click="setAmount(h, stepAmount(byHabit[h.id]?.amount ?? 0, h.goal!, -1))">−</button>
            <AmountInput
              :class="{ on: statusOf(h) === 'done' }" :style="statusOf(h) === 'done' ? { background: colorOf(h) } : undefined"
              :model-value="byHabit[h.id]?.amount ?? 0" :label="t('editor.amount', { name: h.name })" :suffix="`/ ${fmtAmount(h.goal!)}`" @update:model-value="setAmount(h, $event)"
            />
            <button class="big" :aria-label="t('editor.more', { step: fmtAmount(goalStep(h.goal!)) })" @mousedown.prevent @click="setAmount(h, stepAmount(byHabit[h.id]?.amount ?? 0, h.goal!, 1))">+</button>
            <button :class="{ on: statusOf(h) === 'rest' }" :style="statusOf(h) === 'rest' ? { background: colorOf(h) } : undefined" :aria-pressed="statusOf(h) === 'rest'" @click="pick(h, 'rest')">{{ t('status.restShort') }}</button>
          </div>
          <div v-else-if="openId === h.id" class="k-hopts" role="group" :aria-label="h.name">
            <button
              v-for="o in options(h)" :key="o.s" :class="{ on: statusOf(h) === o.s }"
              :style="statusOf(h) === o.s ? { background: colorOf(h) } : undefined" :aria-pressed="statusOf(h) === o.s"
              @click="pick(h, o.s)"
            >{{ o.label }}</button>
          </div>
        </div>
      </template>
    </div>
    <section v-if="todayReturn && missedHabits.length && reasons.length" class="k-why">
      <b>{{ t('returns.why') }}</b>
      <div class="k-chips" role="group" :aria-label="t('returns.why')">
        <button
          v-for="r in reasons" :key="r.id" class="k-chip card" :class="{ on: missedReason === r.id }" :aria-pressed="missedReason === r.id"
          @click="setMissedReason(r.id)"
        >{{ r.name }}</button>
      </div>
      <small>{{ missedReason == null ? t('returns.whyNote') : t('returns.whySaved') }}</small>
    </section>
    </template>
    </div>

    <div class="k-today-rest" style="display:flex; flex-direction:column; align-items:center; gap:4px; padding-top:10px;">
      <p v-if="!hintSeen && !returning" class="k-micro">{{ t('today.holdHint') }}</p>
      <button v-if="unlogged.length || canUndoRest" class="k-link" style="font-size:15px;" @click="toggleRestDay">
        {{ restLabel }}
      </button>
    </div>
  </div>

  <WelcomeFlow v-if="welcoming" @done="load" />
  <ReturnCard v-if="sharing" @close="sharing = false" />

  <template v-if="reasonFor">
    <div class="k-sheet-scrim" @click="reasonFor = null" />
    <div class="k-sheet" role="dialog" aria-modal="true" :aria-label="reasonFor.name">
      <span class="k-grabber" aria-hidden="true" />
      <div style="display:flex; flex-direction:column; gap:3px;">
        <span class="k-title">{{ reasonFor.name }} · {{ statusMeta('missed', reasonFor.kind).label.toLocaleLowerCase(dateLocale()) }}</span>
        <span style="font-size:14px; font-weight:500; color:var(--k-sub);">{{ t('today.reasonAsk') }}</span>
      </div>
      <div class="k-chips" role="group" :aria-label="t('editor.reasonTitle')">
        <button
          v-for="r in reasons" :key="r.id" class="k-chip" :class="{ on: reasonPick === r.id }" :aria-pressed="reasonPick === r.id"
          @click="reasonPick = reasonPick === r.id ? null : r.id"
        >{{ r.name }}</button>
      </div>
      <input v-model="reasonNote" class="k-input soft" :placeholder="t('editor.notePlaceholder')" :aria-label="t('editor.note')" maxlength="140" />
      <span style="font-size:13px; font-weight:500; color:var(--k-faint);">{{ t('editor.micro') }}</span>
      <div style="display:grid; grid-template-columns:1fr 1.6fr; gap:8px;">
        <button class="k-btn" @click="reasonFor = null">{{ t('today.skip') }}</button>
        <button class="k-btn primary" @click="saveReason">{{ t('common.save') }}</button>
      </div>
    </div>
  </template>
</template>
