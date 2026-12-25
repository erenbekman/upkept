<script setup lang="ts">
import type { ReasonTag } from '~/composables/useEntries'

const reasonsRepo = useReasons()
const reasons = ref<ReasonTag[]>([])

async function load() {
  reasons.value = await reasonsRepo.list()
}
onMounted(load)
watch(useSync().dataVersion, load)

async function addReason() {
  const n = await useAsk().text({ title: t('settings.newReason'), input: t('settings.newReasonInput'), okLabel: t('settings.add') })
  if (!n?.trim()) return
  await reasonsRepo.create(n.trim())
  reasons.value = await reasonsRepo.list()
}
async function removeReason(r: ReasonTag) {
  await reasonsRepo.remove(r.id)
  reasons.value = await reasonsRepo.list()
}
</script>

<template>
  <SubPage :title="t('settings.reasons')">
    <section>
      <div class="k-group" style="padding:14px 16px;">
        <div class="k-chips">
          <span v-for="r in reasons" :key="r.id" class="k-chip" style="cursor:default;">
            {{ r.name }}
            <button class="k-chip-x" :aria-label="t('settings.removeReason', { name: r.name })" @click="removeReason(r)">✕</button>
          </span>
          <button class="k-chip dashed" @click="addReason">{{ t('settings.addReason') }}</button>
        </div>
      </div>
      <p class="k-foot">{{ t('settings.reasonsFoot') }}</p>
    </section>
  </SubPage>
</template>
