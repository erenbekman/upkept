<script setup lang="ts">
defineProps<{ title: string }>()
const router = useRouter()

function back() {
  if (window.history.state?.back) router.back()
  else navigateTo('/app/settings')
}
</script>

<template>
  <div class="k-page k-push">
    <div class="k-nav">
      <button class="k-back" @click="back">
        <svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2L2 10l8 8" /></svg>
        {{ t('tabs.settings') }}
      </button>
    </div>
    <div class="k-head" style="padding-top:4px;"><h1 class="k-large">{{ title }}</h1></div>
    <div class="k-stack" style="padding-top:18px; padding-bottom:40px;">
      <slot />
    </div>
  </div>
</template>
