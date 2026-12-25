<script setup lang="ts">
defineProps<{ label: string; value?: string; open: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <button type="button" class="k-row" :aria-expanded="open" @click="$emit('toggle')">
    <span>{{ label }}</span>
    <span class="k-row-value"><slot name="value">{{ value }}</slot><svg class="k-chev k-form-chev" :class="{ open }" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg></span>
  </button>
  <div v-if="open" class="k-form-panel"><slot /></div>
</template>
