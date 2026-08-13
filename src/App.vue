<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import AppShell from '@/components/layout/AppShell.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import { authenticatedRedirect } from '@/router'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

watch(
  () => authStore.isAuthenticated,
  (isAuthenticated) => {
    if (isAuthenticated && route.name === 'login') {
      void router.replace(authenticatedRedirect(route.query.redirect))
    } else if (!isAuthenticated && authStore.initialized && route.name !== 'login') {
      void router.replace({
        name: 'login',
        query: { redirect: route.fullPath },
      })
    }
  },
)
</script>

<template>
  <PageSkeleton v-if="authStore.loading" />
  <RouterView v-else-if="route.name === 'login'" />
  <AppShell v-else-if="authStore.isAuthenticated" />
  <PageSkeleton v-else />
</template>
