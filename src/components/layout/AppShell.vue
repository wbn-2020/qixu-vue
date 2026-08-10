<script setup lang="ts">
import { watch } from 'vue'
import { useRoute } from 'vue-router'

import SidebarNav from '@/components/layout/SidebarNav.vue'
import Topbar from '@/components/layout/Topbar.vue'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const appStore = useAppStore()

watch(
  () => route.path,
  () => appStore.closeSidebar(),
)
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <div class="flex min-h-screen">
      <div
        v-if="appStore.sidebarOpen"
        class="fixed inset-0 z-30 bg-slate-950/35 lg:hidden"
        aria-hidden="true"
        @click="appStore.closeSidebar"
      />
      <div
        class="fixed inset-y-0 left-0 z-40 transition-transform duration-200 lg:static lg:translate-x-0"
        :class="appStore.sidebarOpen ? 'translate-x-0' : '-translate-x-full'"
      >
        <SidebarNav />
      </div>
      <main class="min-w-0 flex-1">
        <Topbar />
        <div class="mx-auto w-full max-w-[1480px] px-4 pb-12 pt-7 sm:px-6 lg:px-10 lg:pt-8">
          <RouterView />
        </div>
      </main>
    </div>

    <Transition name="toast">
      <div v-if="appStore.toastMessage" class="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
        {{ appStore.toastMessage }}
      </div>
    </Transition>
  </div>
</template>
