<script setup lang="ts">
import type { Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Bot,
  BriefcaseBusiness,
  CalendarRange,
  ChartArea,
  ChartNoAxesCombined,
  FileText,
  Folders,
  GraduationCap,
  HeartPulse,
  Inbox,
  Library,
  MessagesSquare,
  NotebookTabs,
  Orbit,
  Palette,
  RadioTower,
  ServerCog,
  SlidersHorizontal,
  Settings2,
  SquarePen,
  SunMedium,
  Waypoints,
  Workflow,
} from 'lucide-vue-next'

import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()
const authStore = useAuthStore()

interface SidebarNavItem {
  label: string
  path: string
  icon: Component
  disabled?: boolean
  suffix?: string
}

const sections: Array<{ title: string; items: SidebarNavItem[] }> = [
  {
    title: '工作台',
    items: [
      { label: '今日', path: '/today', icon: SunMedium },
      { label: '数据大屏', path: '/analytics', icon: ChartArea },
      { label: '收集箱', path: '/inbox', icon: Inbox },
      { label: '项目', path: '/projects', icon: Folders },
      { label: '日历计划', path: '/planner', icon: CalendarRange },
    ],
  },
  {
    title: '知识与智能',
    items: [
      { label: 'AI 助手', path: '/assistant', icon: Bot },
      { label: '资料库', path: '/knowledge', icon: Library },
      { label: '检索索引', path: '/retrieval', icon: Waypoints },
      { label: '资讯雷达', path: '/news', icon: RadioTower },
      { label: '自动化', path: '/automations', icon: Workflow },
    ],
  },
  {
    title: '生活领域',
    items: [
      { label: '学习', path: '/learning', icon: GraduationCap },
      { label: '投资', path: '/investing', icon: ChartNoAxesCombined },
      { label: '生活', path: '/life', icon: HeartPulse },
    ],
  },
  {
    title: '求职成长',
    items: [
      { label: '求职中心', path: '/career', icon: BriefcaseBusiness },
      { label: '刷题训练', path: '/practice', icon: SquarePen },
      { label: '模拟面试', path: '/interviews', icon: MessagesSquare },
      { label: '每日复盘', path: '/daily-review', icon: NotebookTabs },
    ],
  },
  {
    title: '系统',
    items: [
      { label: '主题中心', path: '/themes', icon: Palette },
      { label: '文件', path: '/files', icon: FileText },
      { label: '系统运维', path: '/operations', icon: ServerCog },
      { label: 'AI 配置', path: '/settings/ai', icon: SlidersHorizontal },
    ],
  },
]

const isActive = (path: string) => route.path === path || (path === '/settings/ai' && route.path.startsWith('/settings/ai'))

function navigate(path: string, disabled?: boolean) {
  if (disabled) return
  router.push(path)
  appStore.closeSidebar()
}
</script>

<template>
  <aside class="sidebar-nav flex shrink-0 flex-col gap-5 bg-sidebar px-3.5 py-5 text-sidebar-foreground">
    <div class="sidebar-brand flex items-center gap-2.5 px-2.5">
      <div class="grid size-8 place-items-center rounded-[9px] bg-primary text-white shadow-sm">
        <Orbit :size="18" :stroke-width="1.8" />
      </div>
      <div class="sidebar-brand-copy">
        <div class="text-[15px] font-bold tracking-wide">栖序</div>
        <div class="mt-0.5 text-[11px] text-sidebar-muted">生活与工作的操作面</div>
      </div>
    </div>

    <nav aria-label="主导航" class="sidebar-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
      <div v-for="section in sections" :key="section.title" class="sidebar-section mb-4">
        <p class="sidebar-section-title mb-1.5 px-2.5 text-[11px] font-bold tracking-wide text-sidebar-muted">{{ section.title }}</p>
        <div class="sidebar-items grid gap-0.5">
          <button
            v-for="item in section.items"
            :key="item.path"
            class="group flex min-h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium transition-colors hover:bg-sidebar-hover hover:text-white disabled:cursor-default disabled:opacity-55"
            :class="isActive(item.path) ? 'bg-sidebar-active text-white' : 'text-sidebar-foreground'"
            type="button"
            :disabled="item.disabled"
            @click="navigate(item.path, item.disabled)"
          >
            <component :is="item.icon" :size="16" :stroke-width="1.8" class="shrink-0 opacity-90" />
            <span class="sidebar-item-label min-w-0 flex-1 truncate">{{ item.label }}</span>
            <span
              v-if="item.suffix"
              class="sidebar-item-suffix rounded-full bg-sidebar-badge px-1.5 py-0.5 text-[10px] font-semibold text-sidebar-muted"
              :class="isActive(item.path) ? 'bg-primary-soft text-primary-strong' : ''"
            >
              {{ item.suffix }}
            </span>
          </button>
        </div>
      </div>
    </nav>

    <div class="grid gap-2">
      <button
        class="flex min-h-9 items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-hover hover:text-white"
        type="button"
        @click="navigate('/settings')"
      >
        <Settings2 :size="16" :stroke-width="1.8" />
        <span class="sidebar-item-label flex-1">设置</span>
      </button>
      <div class="flex items-center gap-2.5 rounded-lg bg-sidebar-panel p-2.5">
        <div class="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-white">
          {{ authStore.session?.displayName?.slice(0, 1) || '栖' }}
        </div>
        <div class="sidebar-account-copy min-w-0">
          <strong class="block truncate text-xs text-white">{{ authStore.session?.displayName }}</strong>
          <small class="mt-0.5 block text-[11px] text-sidebar-muted">{{ authStore.session?.workspace.name }}</small>
        </div>
      </div>
    </div>
  </aside>
</template>
