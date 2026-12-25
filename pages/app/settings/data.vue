<script setup lang="ts">
const db = useDb()
const backup = useBackup()
const syncApi = useSync()
const plus = usePlus()
const { show: toast } = useToast()

const today = todayStr()
const codeInput = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

async function startSync() {
  syncApi.setCode(syncApi.generateCode())
  if (await syncApi.sync()) toast(t('settings.syncStarted'))
  else toast(t('settings.syncErrorLong'), true)
}
async function linkSync() {
  const c = codeInput.value.trim().toLowerCase()
  if (!c) return
  const ok = await useAsk().confirm({ title: t('settings.linkTitle'), message: t('settings.linkText'), okLabel: t('settings.link'), danger: true })
  if (!ok) return
  const result = await syncApi.link(c)
  if (result === 'ok') {
    codeInput.value = ''
    toast(t('settings.linked'))
  } else {
    toast(t(result === 'missing' ? 'settings.codeMissing' : result === 'outdated' ? 'settings.syncOutdatedLong' : 'settings.syncErrorLong'), true)
  }
}
async function unlinkSync() {
  const ok = await useAsk().confirm({ title: t('settings.unlinkTitle'), message: t('settings.unlinkText'), okLabel: t('settings.unlinkOk'), danger: true })
  if (!ok) return
  syncApi.setCode(null)
  toast(t('settings.unlinked'))
}
async function copyCode() {
  if (!syncApi.code.value) return
  await navigator.clipboard.writeText(syncApi.code.value)
  toast(t('settings.copied'))
}
async function syncNow() {
  const ok = await syncApi.sync()
  if (ok) toast(t('common.upToDate'))
  else toast(t('common.syncFailed'), true)
}

async function doExport() {
  const json = JSON.stringify(await backup.exportAll(), null, 2)
  const name = `${t('settings.exportFile')}-${today}.json`
  if (plus.supported) {
    const binary = Array.from(new TextEncoder().encode(json), b => String.fromCharCode(b)).join('')
    await plus.share(btoa(binary), name).catch(() => toast(t('plus.failed'), true))
    return
  }
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
  toast(t('settings.exported'))
}
async function onImportFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const ok = await useAsk().confirm({ title: t('settings.importTitle'), message: t('settings.importText'), okLabel: t('settings.importOk'), danger: true })
  if (ok) {
    try {
      await backup.importAll(JSON.parse(await file.text()))
      db.touch()
      syncApi.dataVersion.value++
      toast(t('settings.imported'))
    } catch (err: any) {
      toast(t('settings.importError', { msg: err?.message ?? t('settings.importFailed') }), true)
    }
  }
  if (fileInput.value) fileInput.value.value = ''
}
const syncStatus = computed(() => {
  if (syncApi.status.value === 'syncing') return t('common.syncing')
  if (syncApi.status.value === 'error') return t('settings.syncErrorLong')
  if (syncApi.status.value === 'outdated') return t('settings.syncOutdatedLong')
  return fmtAgo(syncApi.lastAt.value)
})
</script>

<template>
  <SubPage :title="t('settings.syncData')">
    <section>
      <h2 class="k-eyebrow">{{ t('settings.sync') }}</h2>
      <div v-if="!syncApi.code.value" class="k-group">
        <button class="k-row accent" @click="startSync">
          <span>{{ t('settings.syncStart') }}</span>
          <svg class="k-chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 1.5L6.5 7l-5 5.5" /></svg>
        </button>
        <div class="k-row">
          <input
            v-model="codeInput" class="k-input soft" style="height:38px; font-size:15px; flex:1;" :aria-label="t('settings.codeLabel')"
            :placeholder="t('settings.codePlaceholder')" autocomplete="off" autocapitalize="off" spellcheck="false" @keydown.enter="linkSync"
          />
          <button class="k-btn small" :disabled="!codeInput.trim()" @click="linkSync">{{ t('settings.link') }}</button>
        </div>
      </div>
      <div v-else class="k-group">
        <div class="k-row tall">
          <span class="k-row-label" style="gap:4px;">
            <small>{{ t('settings.codeLabel') }}</small>
            <span style="font-size:17px; font-weight:700; letter-spacing:0.04em; font-family:ui-monospace, 'SF Mono', Menlo, monospace; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ syncApi.code.value }}</span>
          </span>
          <button class="k-link" style="color:var(--k-accent-ink); padding:8px 0; flex-shrink:0;" @click="copyCode">{{ t('settings.copy') }}</button>
        </div>
        <button class="k-row tall" @click="syncNow">
          <span class="k-row-label">
            <span>{{ t('settings.syncNow') }}</span>
            <small style="white-space:normal;" :style="{ color: syncApi.status.value === 'error' || syncApi.status.value === 'outdated' ? 'var(--k-danger)' : undefined }">{{ syncStatus }}</small>
          </span>
        </button>
        <button class="k-row danger" @click="unlinkSync">{{ t('settings.unlink') }}</button>
      </div>
      <p class="k-foot">{{ syncApi.code.value ? t('settings.syncHelp') : t('settings.syncIntro') }}</p>
    </section>

    <section>
      <h2 class="k-eyebrow">{{ t('settings.data') }}</h2>
      <div class="k-group">
        <button class="k-row" @click="doExport"><span>{{ t('settings.export') }}</span><span class="k-row-value" style="font-size:13px;">.json</span></button>
        <button class="k-row" @click="fileInput?.click()"><span>{{ t('settings.import') }}</span></button>
        <input ref="fileInput" type="file" accept="application/json" style="display:none" @change="onImportFile" />
      </div>
    </section>
  </SubPage>
</template>
