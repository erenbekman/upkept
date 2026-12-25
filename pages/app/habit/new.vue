<script setup lang="ts">
import type { Habit, HabitDraft } from '~/composables/useHabits'

const repo = useHabits()
const reminder = useReminder()
const health = useHealth()
const { show: toast } = useToast()
const router = useRouter()

const existing = ref<Habit[]>([])
const draft = useState<HabitDraft>('new_habit_draft', () => habitDraft(null, HABIT_COLORS[7].hex))
const drafting = useState('new_habit_drafting', () => false)
if (!drafting.value) draft.value = habitDraft(null, HABIT_COLORS[7].hex)
const busy = ref(false)

onMounted(async () => {
  existing.value = await repo.listActive()
  if (!drafting.value) draft.value = { ...draft.value, color: nextHabitColor(existing.value.map(h => h.color)) }
  drafting.value = true
})
onBeforeRouteLeave((to) => { drafting.value = to.path === '/app/plus' })

const groups = computed(() => existing.value.map(h => h.group_name).filter(Boolean) as string[])
const suggestions = computed(() => tList<{ name: string; kind?: 'build' | 'quit'; goal?: number; unit?: string }>('habit.suggestions'))
const canAdd = computed(() => !!draft.value.name.trim() && !busy.value)

function useSuggestion(s: { name: string; kind?: 'build' | 'quit'; goal?: number; unit?: string }) {
  draft.value = { ...draft.value, name: s.name, kind: s.kind ?? 'build', goalOn: !!s.goal, goal: s.goal ?? draft.value.goal, unit: s.unit ?? draft.value.unit, healthMetric: null }
  haptic()
}

function close() {
  if (window.history.state?.back) router.back()
  else navigateTo('/app')
}

async function add() {
  if (!canAdd.value) return
  busy.value = true
  try {
    const id = await repo.create(draftFields(draft.value))
    const problem = await remindProblem(id)
    await health.apply().catch(() => false)
    haptic('success')
    toast(problem ?? t('habit.added', { name: draft.value.name.trim() }), !!problem)
    close()
  } catch {
    toast(t('plus.failed'), true)
  } finally {
    busy.value = false
  }
}

async function remindProblem(id: number) {
  if (!reminder.supported || !draft.value.remind) return null
  try {
    return await reminder.setHabitTime(id, draft.value.remind) ? null : t('reminder.denied')
  } catch (err: any) {
    return t('reminder.failed', { msg: err?.message ?? '' })
  }
}
</script>

<template>
  <div class="k-page k-sheet-page" style="animation: kRise .38s cubic-bezier(.2,.9,.25,1) both;">
    <div class="k-modal-head">
      <button class="k-back" @click="close">{{ t('common.cancel') }}</button>
      <b>{{ t('habits.newLabel') }}</b>
      <button class="k-btn small" :class="{ accent: canAdd }" :disabled="!canAdd" :style="canAdd ? { background: draft.color, color: '#fff' } : undefined" @click="add">{{ t('settings.add') }}</button>
    </div>

    <div class="k-stack" style="padding-top:4px; padding-bottom:40px;">
      <section>
        <input v-model="draft.name" class="k-input" maxlength="60" :placeholder="t('habit.namePlaceholder')" :aria-label="t('habits.nameLabel')" enterkeyhint="done" />
        <div class="k-chips" style="padding-top:10px;">
          <button
            v-for="s in suggestions" :key="s.name" class="k-chip card" :class="{ on: draft.name === s.name }"
            style="height:34px; font-size:14px;" @click="useSuggestion(s)"
          >{{ s.name }}</button>
        </div>
      </section>

      <HabitForm v-model="draft" :groups="groups" />
    </div>
  </div>
</template>
