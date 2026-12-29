<script setup lang="ts">
const props = withDefaults(defineProps<{ modelValue: number; label: string; suffix?: string; min?: number }>(), { suffix: '', min: 0 })
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

const shown = (n: number) => (n ? fmtAmount(n) : '')
const root = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | null>(null)
const text = ref(shown(props.modelValue))
let dirty = false

watch(() => props.modelValue, (n) => { if (!dirty) text.value = shown(n) })

function onInput(e: Event) {
  dirty = true
  text.value = (e.target as HTMLInputElement).value
}

function commit() {
  if (!dirty) return
  dirty = false
  const n = parseAmount(text.value)
  const next = n == null || n < props.min ? props.modelValue : n
  text.value = shown(next)
  if (next !== props.modelValue) emit('update:modelValue', next)
}

function onOutside(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) commit()
}

function onFocus() {
  document.addEventListener('click', onOutside, true)
  requestAnimationFrame(() => field.value?.select())
}

function onBlur() {
  document.removeEventListener('click', onOutside, true)
  commit()
}

onBeforeUnmount(onBlur)
</script>

<template>
  <label ref="root" class="k-amount">
    <input
      ref="field" :value="text" class="k-tnum" type="text" inputmode="decimal" autocomplete="off" maxlength="10" enterkeyhint="done" placeholder="0"
      :size="Math.max(1, text.length)" :aria-label="label"
      @input="onInput" @focus="onFocus" @blur="onBlur" @keydown.enter.prevent="field?.blur()"
    />
    <span v-if="suffix">{{ suffix }}</span>
  </label>
</template>
