<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, CalendarDays, Command, Menu, Plus, Search, Sparkles } from 'lucide-vue-next'

import AppButton from '@/components/ui/AppButton.vue'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const search = ref('')
const pageTitle = computed(() => String(route.meta.title ?? '今日'))

function openAssistant() {
  router.push('/ai')
}

function capture() {
  appStore.showToast('收集入口已预留，等待接入后端')
}
</script>

<template>
  <header class="sticky top-0 z-20 flex min-h-[70px] items-center justify-between gap-4 border-b border-border/90 bg-background/95 px-4 backdrop-blur lg:px-10">
    <div class="flex min-w-0 items-center gap-3">
      <AppButton class="lg:hidden" variant="icon" aria-label="打开导航" @click="appStore.toggleSidebar">
        <Menu :size="18" />
      </AppButton>
      <div class="min-w-0">
        <div class="hidden text-[11px] font-semibold text-muted-foreground sm:block">2026 年 8 月 10 日 · 周一</div>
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
          aria-label="全局搜索"
          @keydown.enter="appStore.showToast(search ? `搜索：${search}` : '请输入搜索内容')"
        />
        <Command :size="14" />
      </label>
      <AppButton variant="icon" aria-label="查看提醒" @click="appStore.showToast('目前没有新的提醒')">
        <Bell :size="17" />
      </AppButton>
      <AppButton variant="icon" aria-label="打开 AI 助手" title="打开 AI 助手" @click="openAssistant">
        <Sparkles :size="17" />
      </AppButton>
      <AppButton class="hidden sm:inline-flex" @click="appStore.showToast('日历入口已预留，等待接入后端')">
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
