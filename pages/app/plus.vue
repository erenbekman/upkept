<script setup lang="ts">
const plus = usePlus()
const { show: toast } = useToast()
const { locale } = useLocale()
const router = useRouter()

const selected = ref('')
const busy = ref(false)
const loaded = ref(false)

const annual = computed(() => plus.products.value.find(p => p.kind === 'annual') ?? null)
const lifetime = computed(() => plus.products.value.find(p => p.kind === 'lifetime') ?? null)
const privacyPath = computed(() => (locale.value === 'en' ? '/privacy' : '/gizlilik'))
const FEATURES = [
  { title: 'plus.health', sub: 'plus.healthSub', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  { title: 'plus.summary', sub: 'plus.summarySub', icon: 'M5 19V11M12 19V5M19 19v-6' },
  { title: 'plus.look', sub: 'plus.lookSub', icon: 'M12 4a8 8 0 1 0 0 16c1.1 0 1.6-.8 1.6-1.6 0-1.2-1-1.6-1-2.6 0-.9.7-1.4 1.6-1.4H17a3 3 0 0 0 3-3c0-4-3.6-7.4-8-7.4zM7.5 12h.01M9.5 8h.01M14.5 8h.01' },
]

async function load() {
  loaded.value = false
  await plus.loadProducts()
  selected.value = annual.value?.id ?? lifetime.value?.id ?? ''
  loaded.value = true
}

onMounted(() => {
  if (!plus.supported) return navigateTo('/app/settings', { replace: true })
  load()
})

function close() {
  if (window.history.state?.back) router.back()
  else navigateTo('/app/settings')
}

async function buy() {
  if (!selected.value || busy.value) return
  busy.value = true
  try {
    const result = await plus.purchase(selected.value)
    if (result === 'purchased') {
      haptic('success')
      toast(t('plus.purchased'))
    } else if (result === 'pending') {
      toast(t('plus.pending'))
    }
  } catch {
    toast(t('plus.failed'), true)
  } finally {
    busy.value = false
  }
}

async function restore() {
  if (busy.value) return
  busy.value = true
  try {
    toast(t(await plus.restore() ? 'plus.restored' : 'plus.nothingRestored'))
  } catch {
    toast(t('plus.failed'), true)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="k-page k-sheet-page" style="animation: kRise .38s cubic-bezier(.2,.9,.25,1) both;">
    <div class="k-modal-head">
      <button class="k-back" @click="close">{{ t('common.close') }}</button>
      <b>{{ t('plus.title') }}</b>
      <span style="width:44px;" />
    </div>

    <div class="k-stack k-plus">
      <header class="k-plus-hero">
        <span class="k-plus-mark" aria-hidden="true">+</span>
        <h1>{{ t('plus.title') }}</h1>
        <p>{{ t('plus.lead') }}</p>
      </header>

      <section class="k-group">
        <div v-for="f in FEATURES" :key="f.title" class="k-plus-feature">
          <span class="k-plus-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path :d="f.icon" /></svg>
          </span>
          <span class="k-row-label">
            <b>{{ t(f.title) }}</b>
            <small>{{ t(f.sub) }}</small>
          </span>
        </div>
      </section>

      <section v-if="plus.isPlus.value" class="k-group">
        <div class="k-row">
          <span>{{ t('plus.title') }}</span>
          <span class="k-row-value" style="color:var(--k-ok); font-weight:650;">{{ t('plus.active') }}</span>
        </div>
      </section>

      <template v-else>
        <section v-if="!loaded" class="k-plus-plans" aria-busy="true">
          <div class="k-plus-plan skeleton" />
          <div class="k-plus-plan skeleton" />
        </section>
        <section v-else-if="plus.products.value.length" class="k-plus-plans" role="radiogroup" :aria-label="t('plus.title')">
          <button
            v-if="annual" type="button" role="radio" class="k-plus-plan" :class="{ on: selected === annual.id }"
            :aria-checked="selected === annual.id" @click="selected = annual.id; haptic()"
          >
            <span class="k-plus-radio" aria-hidden="true" />
            <span class="k-row-label">
              <b>{{ t('plus.annual') }}</b>
              <small>{{ annual.trialDays ? t('plus.trial', { n: annual.trialDays }) : t('plus.annualNote') }}</small>
            </span>
            <span class="k-plus-price">{{ t('plus.annualPrice', { price: annual.price }) }}</span>
          </button>
          <button
            v-if="lifetime" type="button" role="radio" class="k-plus-plan" :class="{ on: selected === lifetime.id }"
            :aria-checked="selected === lifetime.id" @click="selected = lifetime.id; haptic()"
          >
            <span class="k-plus-radio" aria-hidden="true" />
            <span class="k-row-label">
              <b>{{ t('plus.lifetime') }}</b>
              <small>{{ t('plus.lifetimeNote') }}</small>
            </span>
            <span class="k-plus-price">{{ lifetime.price }}</span>
          </button>
        </section>
        <section v-else class="k-group k-plus-empty">
          <b>{{ t('plus.unavailable') }}</b>
          <span>{{ t('plus.unavailableSub') }}</span>
          <button class="k-btn small" @click="load">{{ t('plus.retry') }}</button>
        </section>

        <div v-if="!loaded || plus.products.value.length" class="k-plus-cta">
          <button class="k-btn accent block" :disabled="!selected || busy" @click="buy">{{ t('plus.buy') }}</button>
          <p class="k-foot" style="text-align:center; padding:0;">{{ t('plus.freeStays') }}</p>
        </div>
      </template>

      <div class="k-plus-legal">
        <button class="k-link" style="color:var(--k-accent-ink);" :disabled="busy" @click="restore">{{ t('plus.restore') }}</button>
        <p class="k-foot">{{ t('plus.legal') }}</p>
        <p class="k-foot">
          <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">{{ t('plus.terms') }}</a>
          ·
          <NuxtLink :to="privacyPath">{{ t('settings.privacy') }}</NuxtLink>
        </p>
      </div>
    </div>
  </div>
</template>
