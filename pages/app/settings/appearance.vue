<script setup lang="ts">
import type { AccentId } from '~/composables/useTheme'

const { pref, apply: applyTheme, accent, applyAccent } = useTheme()
const plus = usePlus()
const { show: toast } = useToast()

const accents = computed(() => ACCENTS.filter(a => !a.plus || plus.supported))
const accentColor = (a: typeof ACCENTS[number]) => (a.id === 'ink' ? 'var(--k-ink)' : a.hex)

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
  </SubPage>
</template>
