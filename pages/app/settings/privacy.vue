<script setup lang="ts">
import trDict from '~/lang/tr'
import enDict from '~/lang/en'

const { locale } = useLocale()
const policy = computed(() => (locale.value === 'en' ? enDict.privacyPage : trDict.privacyPage))
</script>

<template>
  <SubPage :title="t('settings.privacy')">
    <div class="k-group k-policy">
      <p class="k-policy-date">{{ policy.updated }}</p>
      <p>{{ policy.intro }}</p>
      <template v-for="s in policy.sections" :key="s.h">
        <h2>{{ s.h }}</h2>
        <p v-for="(para, i) in s.ps" :key="i" v-html="para" />
      </template>
      <h2>{{ policy.contactTitle }}</h2>
      <p>{{ policy.contact }} <a href="mailto:erenbekman@gmail.com">erenbekman@gmail.com</a></p>
    </div>
  </SubPage>
</template>
