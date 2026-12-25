<script setup lang="ts">
import type { AccentId } from '~/composables/useTheme'

const db = useDb()
const { pref, apply: applyTheme, accent, applyAccent, mono, setMono } = useTheme()
const plus = usePlus()
const { show: toast } = useToast()
const native = useTabBar().enabled

const today = todayStr()
const startDate = ref('')
const counterOn = ref(true)
const hapticsOn = ref(hapticsEnabled())
const accents = computed(() => ACCENTS.filter(a => !a.plus || plus.supported))
const accentColor = (a: typeof ACCENTS[number]) => (a.id === 'ink' ? 'var(--k-ink)' : a.hex)

async function load() {
  startDate.value = (await db.getMeta('challenge_start_date')) ?? today
  counterOn.value = (await db.getMeta('day_counter')) !== '0'
}
onMounted(load)
watch(useSync().dataVersion, load)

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

function pickAccent(id: AccentId, locked: boolean) {
  haptic()
  if (locked) return navigateTo('/app/plus')
  applyAccent(id)
}

async function pickIcon(name: string) {
  haptic()
  if (!plus.isPlus.value) return navigateTo('/app/plus')
  await plus.setIcon(plus.icon.value === name ? null : name).catch(() => toast(t('plus.failed'), true))
}
</script>

<template>
  <SubPage :title="t('settings.appearance')">
    <div class="k-group">
      <div class="k-row">
        <span>{{ t('settings.theme') }}</span>
        <div class="k-seg" role="radiogroup" :aria-label="t('settings.theme')">
          <button v-for="th in (['light', 'dark', 'auto'] as const)" :key="th" role="radio" :class="{ on: pref === th }" :aria-checked="pref === th" @click="applyTheme(th); haptic()">{{ t(`settings.${th}`) }}</button>
        </div>
      </div>
      <div class="k-row k-row-stack">
        <span>{{ t('settings.accent') }}</span>
        <div role="radiogroup" :aria-label="t('settings.accent')" class="k-accents">
          <button
            v-for="a in accents" :key="a.id" role="radio" class="k-swatch" :class="{ on: accent === a.id, locked: a.plus && !plus.isPlus.value }" :aria-checked="accent === a.id"
            :aria-label="a.plus && !plus.isPlus.value ? `${t(`settings.accents.${a.id}`)}, ${t('plus.locked')}` : t(`settings.accents.${a.id}`)"
            :style="{ background: accentColor(a), '--k-swatch': accentColor(a) }" @click="pickAccent(a.id, !!a.plus && !plus.isPlus.value)"
          />
        </div>
      </div>
      <div v-if="plus.supported" class="k-row" style="min-height:62px;">
        <span class="k-row-label" style="flex-direction:row; align-items:center; gap:6px;">{{ t('settings.appIcon') }}<span v-if="!plus.isPlus.value" class="k-plus-badge">{{ t('plus.locked') }}</span></span>
        <div class="k-icon-choices" role="radiogroup" :aria-label="t('settings.appIcon')">
          <button
            v-for="i in PLUS_ICONS" :key="i.id" role="radio" class="k-icon-choice" :class="{ on: plus.icon.value === i.name, locked: !plus.isPlus.value }"
            :aria-checked="plus.icon.value === i.name" :aria-label="t(`settings.icons.${i.id}`)" @click="pickIcon(i.name)"
          ><img :src="`/plus-icons/${i.id}.png`" alt="" /></button>
        </div>
      </div>
    </div>

    <div class="k-group">
      <div class="k-row tall">
        <span class="k-row-label">
          <span>{{ t('settings.challenge') }}</span>
          <small style="white-space:normal;">{{ counterOn ? t('settings.counterSince', { date: fmtSince(startDate || today) }) : t('settings.counterOffFoot') }}</small>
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
          <small style="white-space:normal;">{{ t('settings.monoSub') }}</small>
        </span>
        <button type="button" role="switch" class="k-switch" :class="{ on: mono }" :aria-checked="mono" :aria-label="t('settings.mono')" @click="setMono(!mono); haptic()"><span /></button>
      </div>
    </div>

    <div v-if="native" class="k-group">
      <div class="k-row">
        <span>{{ t('settings.haptics') }}</span>
        <button type="button" role="switch" class="k-switch" :class="{ on: hapticsOn }" :aria-checked="hapticsOn" :aria-label="t('settings.haptics')" @click="toggleHaptics"><span /></button>
      </div>
    </div>
  </SubPage>
</template>
