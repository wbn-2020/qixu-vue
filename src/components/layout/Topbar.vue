<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, Bot, CalendarDays, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-vue-next'

import AppButton from '@/components/ui/AppButton.vue'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const search = ref('')
const pageTitle = computed(() => String(route.meta.title ?? '今日'))
const currentDate = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(new Date()),
)

function capture() {
  router.push({ path: '/inbox', query: { capture: '1' } })
}

function submitSearch() {
  const value = search.value.trim()
  if (!value) return
  router.push({ path: '/projects', query: { q: value } })
}
</script>

<template>
  <header class="topbar sticky top-0 z-20 flex min-h-[70px] items-center justify-between gap-4 border-b border-border/90 bg-background/95 px-4 backdrop-blur lg:px-10">
    <div class="flex min-w-0 items-center gap-3">
      <AppButton
        class="hidden min-[761px]:inline-flex"
        variant="icon"
        :aria-label="appStore.sidebarCollapsed ? '展开侧栏' : '折叠侧栏'"
        :title="appStore.sidebarCollapsed ? '展开侧栏' : '折叠侧栏'"
        @click="appStore.toggleSidebarCollapsed"
      >
        <component :is="appStore.sidebarCollapsed ? PanelLeftOpen : PanelLeftClose" :size="17" />
      </AppButton>
      <div class="min-w-0">
        <div class="hidden text-[11px] font-semibold text-muted-foreground sm:block">{{ currentDate }}</div>
        <div class="truncate text-lg font-bold tracking-tight">{{ pageTitle }}</div>
      </div>
    </div>

    <div class="flex min-w-0 items-center justify-end gap-2">
      <label class="hidden h-9 w-[min(31vw,320px)] items-center gap-2 rounded-md border border-border bg-background px-2.5 text-muted-foreground transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/40 md:flex">
        <Search :size="16" />
        <input
          v-model="search"
          class="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          placeholder="搜索项目、资料或想法"
          aria-label="搜索项目、资料或想法"
          @keydown.enter="submitSearch"
        />
      </label>
      <AppButton variant="icon" aria-label="打开 AI 助手" title="打开 AI 助手" @click="router.push('/assistant')">
        <Bot :size="17" />
      </AppButton>
      <AppButton variant="icon" aria-label="提醒功能暂未接入" title="提醒功能暂未接入" disabled>
        <Bell :size="17" />
      </AppButton>
      <AppButton class="hidden sm:inline-flex" @click="router.push('/planner')">
        <CalendarDays :size="16" />
        日历
      </AppButton>
      <AppButton variant="primary" @click="capture">
        <Plus :size="16" />
        <span class="hidden sm:inline">收集</span>
      </AppButton>
    </div>
  </header>
</template>
