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
  <div class="app-background min-h-screen px-0 py-0 text-foreground lg:px-3.5 lg:py-3.5">
    <div
      class="app-frame mx-auto flex min-h-screen max-w-[1660px] overflow-hidden bg-card"
      :data-density="appStore.layoutDensity"
      :data-sidebar-collapsed="appStore.sidebarCollapsed"
    >
      <SidebarNav />
      <main class="min-w-0 flex-1">
        <Topbar />
        <div class="workbench-content mx-auto w-full max-w-[1480px] px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-7">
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
