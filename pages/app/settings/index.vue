<script setup lang="ts">
import type { Habit } from '~/composables/useHabits'

const db = useDb()
const habitsRepo = useHabits()
const syncApi = useSync()
const { pref, mono, setMono } = useTheme()
const { locale, setLocale } = useLocale()
const reminder = useReminder()
const plus = usePlus()
const updater = useUpdater()
const { show: toast } = useToast()
const native = useTabBar().enabled

const habits = ref<Habit[]>([])
const archivedCount = ref(0)
const today = todayStr()
const startDate = ref('')
const counterOn = ref(true)
const hapticsOn = ref(hapticsEnabled())
const reminderAt = ref(reminder.time.value ?? DEFAULT_REMINDER)

async function load() {
  startDate.value = (await db.getMeta('challenge_start_date')) ?? today
  counterOn.value = (await db.getMeta('day_counter')) !== '0'
  habits.value = await habitsRepo.listActive()
  archivedCount.value = (await habitsRepo.listArchived()).length
}
onMounted(load)
watch(syncApi.dataVersion, load)

async function toggleCounter() {
  counterOn.value = !counterOn.value
  haptic()
  await db.setMeta('day_counter', counterOn.value ? '1' : '0')
}
async function saveStart() {
  if (!startDate.value || startDate.value > today) startDate.value = today
  await db.setMeta('challenge_start_date', startDate.value)
  toast(t('settings.startDateSaved'))
}
function toggleHaptics() {
  hapticsOn.value = !hapticsOn.value
  localStorage.setItem('haptics', hapticsOn.value ? '1' : '0')
  haptic()
}

function habitSub(h: Habit) {
  const W = 0b0111110
  const E = 0b1000001
  const days = !h.days ? t('habit.plan.all') : h.days === W ? t('habit.plan.weekdays') : h.days === E ? t('habit.plan.weekends') : t('habit.plan.custom')
  return [h.kind === 'quit' ? t('habits.kindQuit') : '', days, h.goal && h.kind !== 'quit' ? `${fmtAmount(h.goal)}${h.unit ? ` ${h.unit}` : ''}` : '', h.group_name ?? ''].filter(Boolean).join(' · ')
}

const drag = ref<{ from: number; to: number; dy: number } | null>(null)
const settling = ref(false)
let startY = 0
let rowStep = 0

function onGrab(e: PointerEvent, i: number) {
  const handle = e.currentTarget as HTMLElement
  rowStep = (handle.closest('.k-reorder') as HTMLElement).offsetHeight
  startY = e.clientY
  handle.setPointerCapture(e.pointerId)
  drag.value = { from: i, to: i, dy: 0 }
  haptic()
}
function onDrag(e: PointerEvent) {
  const d = drag.value
  if (!d) return
  const last = habits.value.length - 1
  const dy = Math.min(Math.max(e.clientY - startY, -d.from * rowStep), (last - d.from) * rowStep)
  const to = d.from + Math.round(dy / rowStep)
  if (to !== d.to) haptic()
  drag.value = { ...d, dy, to }
}
async function onDrop() {
  const d = drag.value
  if (!d) return
  settling.value = true
  drag.value = null
  if (d.from !== d.to) {
    const list = [...habits.value]
    list.splice(d.to, 0, ...list.splice(d.from, 1))
    habits.value = list
    requestAnimationFrame(() => requestAnimationFrame(() => { settling.value = false }))
    for (const [i, h] of list.entries()) await habitsRepo.reorder(h.id, i)
  } else {
    requestAnimationFrame(() => { settling.value = false })
  }
}
function rowStyle(i: number) {
  const d = drag.value
  if (!d) return undefined
  if (i === d.from) return { transform: `translateY(${d.dy}px)` }
  if (d.from < d.to && i > d.from && i <= d.to) return { transform: `translateY(${-rowStep}px)` }
  if (d.from > d.to && i < d.from && i >= d.to) return { transform: `translateY(${rowStep}px)` }
  return undefined
}
async function onHandleKey(e: KeyboardEvent, i: number) {
  const dir = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
  if (!dir || !habits.value[i + dir]) return
  e.preventDefault()
  const list = [...habits.value]
  list.splice(i + dir, 0, ...list.splice(i, 1))
  habits.value = list
  for (const [j, h] of list.entries()) await habitsRepo.reorder(h.id, j)
}

async function setReminder(on: boolean) {
  haptic()
  try {
    if (!on) {
      await reminder.disable()
      toast(t('reminder.off'))
      return
    }
    if (await reminder.enable(reminderAt.value)) {
      toast(t('reminder.set', { time: reminderAt.value }))
      return
    }
    const open = await useAsk().confirm({ title: t('reminder.deniedTitle'), message: t('reminder.deniedText'), okLabel: t('reminder.openSettings') })
    if (open) window.location.href = 'app-settings:'
  } catch (err: any) {
    toast(t('reminder.failed', { msg: err?.message ?? '' }), true)
  }
}
async function changeReminderTime() {
  if (!reminderAt.value) {
    reminderAt.value = reminder.time.value ?? DEFAULT_REMINDER
    return
  }
  if (reminder.time.value) await setReminder(true)
}

async function checkUpdate() {
  const msg = await updater.check(true)
  if (msg) toast(msg)
}

const syncValue = computed(() => {
  if (!syncApi.code.value) return ''
  return ['error', 'outdated'].includes(syncApi.status.value) ? t('settings.syncProblem') : t('settings.on')
})
</script>

<template>
  <div class="k-page">
    <div class="k-head"><h1 class="k-large">{{ t('settings.title') }}</h1></div>

    <div class="k-stack" style="padding-top:18px;">
      <section>
        <h2 class="k-eyebrow">{{ t('settings.todayScreen') }}</h2>
        <div class="k-group">
          <div class="k-row tall">
            <span class="k-row-label">
              <span>{{ t('settings.challenge') }}</span>
              <small style="white-space:normal;">{{ counterOn ? t('settings.counterOnFoot') : t('settings.counterOffFoot') }}</small>
            </span>
            <button type="button" role="switch" class="k-switch" :class="{ on: counterOn }" :aria-checked="counterOn" :aria-label="t('settings.challenge')" @click="toggleCounter"><span /></button>
          </div>
          <div v-if="counterOn" class="k-row">
            <span>{{ t('settings.startDate') }}</span>
            <label class="k-pill-input k-date-pill">
              <span aria-hidden="true">{{ fmtDate(startDate || today) }}</span>
              <input v-model="startDate" type="date" :max="today" :aria-label="t('settings.startDateLabel')" @change="saveStart" />
            </label>
          </div>
          <div class="k-row tall">
            <span class="k-row-label">
              <span>{{ t('settings.mono') }}</span>
              <small style="white-space:normal;">{{ t(mono ? 'settings.monoOnSub' : 'settings.monoSub') }}</small>
            </span>
            <button type="button" role="switch" class="k-switch" :class="{ on: mono }" :aria-checked="mono" :aria-label="t('settings.mono')" @click="setMono(!mono); haptic()"><span /></button>
          </div>
        </div>
      </section>

      <section>
        <h2 class="k-eyebrow">{{ t('habits.title') }}</h2>
        <div class="k-group" :class="{ 'k-settling': settling }">
          <div v-for="(h, i) in habits" :key="h.id" class="k-row tall k-reorder" :class="{ dragging: drag?.from === i }" :style="rowStyle(i)">
            <button
              class="k-drag" data-no-ptr :aria-label="t('habits.reorder', { name: h.name })"
              @pointerdown.prevent="onGrab($event, i)" @pointermove="onDrag" @pointerup="onDrop" @pointercancel="onDrop" @keydown="onHandleKey($event, i)"
            >
              <svg viewBox="0 0 14 20" aria-hidden="true"><circle v-for="p in [[4, 4], [10, 4], [4, 10], [10, 10], [4, 16], [10, 16]]" :key="p.join()" :cx="p[0]" :cy="p[1]" r="1.6" /></svg>
            </button>
            <NuxtLink :to="`/app/habit/${h.id}`" style="display:flex; align-items:center; gap:12px; flex:1; min-width:0; color:inherit; text-decoration:none; align-self:stretch;" :aria-label="t('habits.edit', { name: h.name })">
              <span class="k-dot" style="width:12px; height:12px; border-radius:6px;" :style="{ background: h.color || 'var(--k-accent)' }" />
              <span class="k-row-label">
                <span style="font-weight:600;">{{ h.name }}</span>
                <small>{{ habitSub(h) }}</small>
              </span>
              <svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg>
            </NuxtLink>
          </div>
          <NuxtLink to="/app/habit/new" class="k-row accent" style="justify-content:flex-start;">
            <span aria-hidden="true" style="font-size:20px; width:14px;">+</span>{{ t('habits.newLabel') }}
          </NuxtLink>
          <NuxtLink v-if="archivedCount" to="/app/archive" class="k-row">
            <span>{{ t('habits.archive') }}</span>
            <span class="k-row-value">{{ archivedCount }}<svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
          </NuxtLink>
        </div>
      </section>

      <section>
        <div class="k-group">
          <NuxtLink to="/app/settings/appearance" class="k-row">
            <span>{{ t('settings.appearance') }}</span>
            <span class="k-row-value">{{ t(`settings.${pref}`) }}<svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
          </NuxtLink>
          <template v-if="reminder.supported">
            <div class="k-row">
              <span>{{ t('reminder.label') }}</span>
              <button type="button" role="switch" class="k-switch" :class="{ on: !!reminder.time.value }" :aria-checked="!!reminder.time.value" :aria-label="t('reminder.label')" @click="setReminder(!reminder.time.value)"><span /></button>
            </div>
            <div v-if="reminder.time.value" class="k-row">
              <span>{{ t('reminder.time') }}</span>
              <input v-model="reminderAt" type="time" class="k-pill-input" :aria-label="t('reminder.time')" @change="changeReminderTime" />
            </div>
          </template>
          <div v-if="native" class="k-row">
            <span>{{ t('settings.haptics') }}</span>
            <button type="button" role="switch" class="k-switch" :class="{ on: hapticsOn }" :aria-checked="hapticsOn" :aria-label="t('settings.haptics')" @click="toggleHaptics"><span /></button>
          </div>
          <div class="k-row">
            <span>{{ t('settings.language') }}</span>
            <div class="k-seg" role="radiogroup" :aria-label="t('settings.language')">
              <button v-for="l in LOCALES" :key="l.code" role="radio" :lang="l.code" :class="{ on: locale === l.code }" :aria-checked="locale === l.code" @click="setLocale(l.code); haptic()">{{ l.label }}</button>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div class="k-group">
          <NuxtLink to="/app/settings/reasons" class="k-row">
            <span>{{ t('settings.reasons') }}</span>
            <span class="k-row-value"><svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
          </NuxtLink>
          <NuxtLink to="/app/settings/data" class="k-row">
            <span>{{ t('settings.syncData') }}</span>
            <span class="k-row-value">{{ syncValue }}<svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
          </NuxtLink>
        </div>
      </section>

      <section>
        <div class="k-group">
          <NuxtLink v-if="plus.supported" to="/app/plus" class="k-row">
            <span>{{ t('plus.settingsRow') }}</span>
            <span class="k-row-value">{{ plus.isPlus.value ? t('plus.active') : '' }}<svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
          </NuxtLink>
          <button v-if="isDesktop()" class="k-row" :disabled="updater.busy.value" @click="checkUpdate">
            <span>{{ updater.busy.value ? t('settings.checking') : t('settings.checkNow') }}</span>
          </button>
          <NuxtLink to="/app/settings/privacy" class="k-row">
            <span>{{ t('settings.privacy') }}</span>
            <svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg>
          </NuxtLink>
        </div>
        <p class="k-foot" style="text-align:center; padding-top:14px;">{{ syncApi.code.value ? t('settings.footerSynced') : t('settings.footerLocal') }}</p>
      </section>
    </div>
  </div>
</template>
