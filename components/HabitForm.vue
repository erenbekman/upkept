<script setup lang="ts">
import type { HabitDraft } from '~/composables/useHabits'

const props = defineProps<{ modelValue: HabitDraft; groups?: string[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: HabitDraft] }>()
const reminder = useReminder()
const plus = usePlus()
const health = useHealth()
const { show: toast } = useToast()

const d = computed(() => props.modelValue)
function set<K extends keyof HabitDraft>(key: K, value: HabitDraft[K]) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
  haptic()
}

const WEEK = [1, 2, 3, 4, 5, 6, 0].map(day => ({ bit: 1 << day, date: shiftDate('2024-01-07', day) }))
const WEEKDAYS = 0b0111110
const WEEKENDS = 0b1000001
const mask = computed(() => d.value.days ?? ALL_DAYS)
const plan = computed(() => (mask.value === ALL_DAYS ? 'all' : mask.value === WEEKDAYS ? 'weekdays' : mask.value === WEEKENDS ? 'weekends' : 'custom'))
const PLANS = [
  { id: 'all', days: null },
  { id: 'weekdays', days: WEEKDAYS },
  { id: 'weekends', days: WEEKENDS },
] as const

function toggleDay(bit: number) {
  const next = mask.value ^ bit
  if (!next) return
  set('days', normalizeDays(next))
}

const swatches = computed(() => {
  const c = d.value.color
  return c && !HABIT_COLORS.some(x => x.hex === c) ? [{ hex: c, name: '' }, ...HABIT_COLORS.slice(0, 15)] : HABIT_COLORS.slice(0, 16)
})
const units = computed(() => tList<string>('habit.units'))
const groupChoices = computed(() => [...new Set([...tList<string>('habit.groups'), ...(props.groups ?? [])])])
const quit = computed(() => d.value.kind === 'quit')

onMounted(health.check)

async function pickHealth(metric: typeof HEALTH_METRICS[number] | null) {
  haptic()
  if (!metric || d.value.healthMetric === metric.id) return set('healthMetric', null)
  if (!plus.isPlus.value) return navigateTo('/app/plus')
  try {
    await health.requestAccess()
  } catch {
    return toast(t('plus.failed'), true)
  }
  emit('update:modelValue', {
    ...props.modelValue,
    healthMetric: metric.id,
    goalOn: true,
    goal: metric.goal,
    unit: t(`health.units.${metric.id}`),
  })
}

function toggleGoal() {
  emit('update:modelValue', { ...props.modelValue, goalOn: !d.value.goalOn, healthMetric: d.value.goalOn ? null : d.value.healthMetric })
}

function step(dir: 1 | -1) {
  const g = d.value.goal
  const s = g >= 1000 ? 500 : g >= 10 ? 5 : 1
  set('goal', Math.max(1, g + dir * s))
}

type RowId = 'kind' | 'days' | 'goal' | 'color' | 'small' | 'group' | 'health'
const openRow = ref<RowId | null>(null)
const showMore = ref(false)
function toggleRow(id: RowId) {
  openRow.value = openRow.value === id ? null : id
  haptic()
}
const daysValue = computed(() => (plan.value === 'custom'
  ? WEEK.filter(w => mask.value & w.bit).map(w => fmtWeekdayMin(w.date)).join(' ')
  : t(`habit.plan.${plan.value}`)))
const goalValue = computed(() => (d.value.goalOn ? `${fmtAmount(d.value.goal)} ${d.value.unit}`.trim() : t('habit.noGroup')))
</script>

<template>
  <section>
    <div class="k-group">
      <FormRow :label="t('habits.kind')" :value="quit ? t('habits.kindQuit') : t('habits.kindBuild')" :open="openRow === 'kind'" @toggle="toggleRow('kind')">
        <div class="k-kinds" role="radiogroup" :aria-label="t('habits.kind')">
          <button
            v-for="k in (['build', 'quit'] as const)" :key="k" role="radio" class="k-kind" :class="{ on: d.kind === k }"
            :aria-checked="d.kind === k" :style="{ '--k-kind': d.color }" @click="set('kind', k)"
          >
            <b>{{ k === 'build' ? t('habits.kindBuild') : t('habits.kindQuit') }}</b>
            <span>{{ k === 'build' ? t('habit.buildSub') : t('habit.quitSub') }}</span>
          </button>
        </div>
      </FormRow>
      <FormRow :label="t('habits.days')" :value="daysValue" :open="openRow === 'days'" @toggle="toggleRow('days')">
        <div class="k-seg" role="radiogroup" :aria-label="t('habits.days')">
          <button
            v-for="p in PLANS" :key="p.id" role="radio" :class="{ on: plan === p.id }" :aria-checked="plan === p.id"
            @click="set('days', p.days)"
          >{{ t(`habit.plan.${p.id}`) }}</button>
        </div>
        <div class="k-days">
          <button
            v-for="w in WEEK" :key="w.bit" class="k-day" :class="{ on: mask & w.bit }" :style="{ '--k-day': d.color }"
            :aria-pressed="!!(mask & w.bit)" :aria-label="fmtWeekdayLong(w.date)" @click="toggleDay(w.bit)"
          >{{ fmtWeekdayMin(w.date) }}</button>
        </div>
      </FormRow>
      <FormRow v-if="!quit" :label="t('habits.goal')" :value="goalValue" :open="openRow === 'goal'" @toggle="toggleRow('goal')">
        <div class="k-form-line">
          <span>{{ t('habit.amountTrack') }}</span>
          <button type="button" role="switch" class="k-switch" :class="{ on: d.goalOn }" :aria-checked="d.goalOn" :aria-label="t('habit.amountTrack')" @click="toggleGoal"><span /></button>
        </div>
        <template v-if="d.goalOn">
          <div class="k-stepper">
            <button class="k-round" :aria-label="t('habit.less')" @click="step(-1)">−</button>
            <span style="display:flex; align-items:baseline; gap:6px;">
              <span class="k-tnum" style="font-size:40px; font-weight:850; letter-spacing:-0.04em;">{{ fmtAmount(d.goal) }}</span>
              <span style="font-size:17px; font-weight:600; color:var(--k-sub);">{{ d.unit }}</span>
            </span>
            <button class="k-round" :aria-label="t('habit.more')" @click="step(1)">+</button>
          </div>
          <div v-if="!d.healthMetric" class="k-chips" role="radiogroup" :aria-label="t('habits.unit')">
            <button
              v-for="u in units" :key="u" role="radio" class="k-chip" :class="{ on: d.unit === u }" :aria-checked="d.unit === u"
              style="height:32px; font-size:14px;" @click="set('unit', u)"
            >{{ u }}</button>
          </div>
        </template>
      </FormRow>
      <template v-if="reminder.supported">
        <div class="k-row">
          <span>{{ t('habit.remindMe') }}</span>
          <button
            type="button" role="switch" class="k-switch" :class="{ on: !!d.remind }" :aria-checked="!!d.remind"
            :aria-label="t('habit.remindMe')" @click="set('remind', d.remind ? null : '20:00')"
          ><span /></button>
        </div>
        <div v-if="d.remind" class="k-row">
          <span>{{ t('reminder.time') }}</span>
          <input :value="d.remind" type="time" class="k-pill-input" :aria-label="t('reminder.time')" @change="set('remind', ($event.target as HTMLInputElement).value || '20:00')" />
        </div>
      </template>
      <button v-if="!showMore" type="button" class="k-row accent" @click="showMore = true; haptic()"><span>{{ t('habit.moreOptions') }}</span></button>
      <template v-else>
        <FormRow :label="t('habits.color')" :value="''" :open="openRow === 'color'" @toggle="toggleRow('color')">
          <template #value><span class="k-dot" style="width:18px; height:18px; border-radius:50%;" :style="{ background: d.color }" /></template>
          <div class="k-swatches k-form-swatches" role="radiogroup" :aria-label="t('habits.color')">
            <button
              v-for="c in swatches" :key="c.hex" role="radio" class="k-swatch" :class="{ on: d.color === c.hex }"
              :style="{ background: c.hex, '--k-swatch': c.hex }" :aria-checked="d.color === c.hex"
              :aria-label="c.name ? t(`colors.${c.name}`) : t('habits.customColor')" @click="set('color', c.hex)"
            />
          </div>
        </FormRow>
        <FormRow v-if="!quit" :label="t('returns.small')" :value="d.smallStep || t('habit.noGroup')" :open="openRow === 'small'" @toggle="toggleRow('small')">
          <input
            :value="d.smallStep" class="k-input soft" maxlength="40" :placeholder="t('returns.smallPlaceholder')" :aria-label="t('returns.small')" enterkeyhint="done"
            @input="emit('update:modelValue', { ...props.modelValue, smallStep: ($event.target as HTMLInputElement).value })"
          />
          <p class="k-foot">{{ t('returns.smallFoot') }}</p>
        </FormRow>
        <FormRow :label="t('habit.dayTime')" :value="d.group ?? t('habit.noGroup')" :open="openRow === 'group'" @toggle="toggleRow('group')">
          <div class="k-chips" role="radiogroup" :aria-label="t('habits.group')">
            <button class="k-chip" role="radio" :class="{ on: !d.group }" :aria-checked="!d.group" @click="set('group', null)">{{ t('habit.noGroup') }}</button>
            <button
              v-for="g in groupChoices" :key="g" role="radio" class="k-chip" :class="{ on: d.group === g }" :aria-checked="d.group === g"
              @click="set('group', d.group === g ? null : g)"
            >{{ g }}</button>
          </div>
          <p class="k-foot">{{ t('habit.timeFoot') }}</p>
        </FormRow>
        <FormRow v-if="health.available.value && !quit" :label="t('health.title')" :value="d.healthMetric ? t(`health.metrics.${d.healthMetric}`) : plus.isPlus.value ? t('health.none') : t('plus.locked')" :open="openRow === 'health'" @toggle="toggleRow('health')">
          <div class="k-chips" role="radiogroup" :aria-label="t('health.title')">
            <button class="k-chip" role="radio" :class="{ on: !d.healthMetric }" :aria-checked="!d.healthMetric" @click="pickHealth(null)">{{ t('health.none') }}</button>
            <button
              v-for="m in HEALTH_METRICS" :key="m.id" class="k-chip" role="radio" :class="{ on: d.healthMetric === m.id }" :aria-checked="d.healthMetric === m.id"
              @click="pickHealth(m)"
            >{{ t(`health.metrics.${m.id}`) }}</button>
          </div>
          <p class="k-foot">{{ t('health.foot') }}</p>
        </FormRow>
      </template>
    </div>
  </section>
</template>
