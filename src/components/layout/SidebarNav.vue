<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  BrainCircuit,
  BriefcaseBusiness,
  CalendarRange,
  ChartArea,
  ChartNoAxesCombined,
  ClipboardCheck,
  Folders,
  GraduationCap,
  HeartPulse,
  Inbox,
  LibraryBig,
  MessagesSquare,
  NotebookTabs,
  Orbit,
  Palette,
  RadioTower,
  Settings2,
  Sparkles,
  SquarePen,
  SunMedium,
  Workflow,
} from 'lucide-vue-next'

import { useAppStore } from '@/stores/app'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()

const sections = [
  {
    title: '工作台',
    items: [
      { label: '今日', path: '/today', icon: SunMedium },
      { label: '数据大屏', path: '/analytics', icon: ChartArea },
      { label: '收集箱', path: '/inbox', icon: Inbox, badge: '3' },
      { label: '项目', path: '/projects', icon: Folders },
      { label: '日历计划', path: '/planner', icon: CalendarRange },
    ],
  },
  {
    title: '知识与智能',
    items: [
      { label: 'AI 助手', path: '/ai', icon: Sparkles, badge: '在线' },
      { label: '知识库 RAG', path: '/knowledge', icon: BrainCircuit },
      { label: '资料库', path: '/library', icon: LibraryBig },
      { label: '资讯雷达', path: '/insights', icon: RadioTower },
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
      { label: '模拟面试', path: '/interview', icon: MessagesSquare },
      { label: '每日复盘', path: '/daily-review', icon: NotebookTabs },
    ],
  },
  {
    title: '系统',
    items: [
      { label: '自动化', path: '/automation', icon: Workflow },
      { label: '主题中心', path: '/themes', icon: Palette },
      { label: '复盘', path: '/review', icon: ClipboardCheck },
    ],
  },
]

const isActive = (path: string) => route.path === path
const currentRouteLabel = computed(() => String(route.meta.title ?? '今日'))

function navigate(path: string) {
  router.push(path)
  appStore.closeSidebar()
}
</script>

<template>
  <aside class="flex min-h-screen w-[238px] shrink-0 flex-col gap-6 bg-sidebar px-3.5 py-5 text-sidebar-foreground lg:w-[238px]">
    <div class="flex items-center gap-2.5 px-2.5">
      <div class="grid size-8 place-items-center rounded-[9px] bg-primary text-white shadow-sm">
        <Orbit :size="18" :stroke-width="1.8" />
      </div>
      <div>
        <div class="text-[15px] font-bold tracking-wide">栖序</div>
        <div class="mt-0.5 text-[11px] text-sidebar-muted">生活与工作的操作面</div>
      </div>
    </div>

    <nav aria-label="主导航" class="min-h-0 flex-1 overflow-y-auto pr-0.5">
      <div v-for="section in sections" :key="section.title" class="mb-5">
        <p class="mb-1.5 px-2.5 text-[11px] font-bold tracking-wide text-sidebar-muted">{{ section.title }}</p>
        <div class="grid gap-0.5">
          <button
            v-for="item in section.items"
            :key="item.path"
            class="group flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium transition-colors hover:bg-sidebar-hover hover:text-white"
            :class="isActive(item.path) ? 'bg-sidebar-active text-white' : 'text-sidebar-foreground'"
            type="button"
            @click="navigate(item.path)"
          >
            <component :is="item.icon" :size="16" :stroke-width="1.8" class="shrink-0 opacity-90" />
            <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
            <span
              v-if="item.badge"
              class="rounded-full bg-sidebar-badge px-1.5 py-0.5 text-[10px] font-semibold text-sidebar-muted"
              :class="isActive(item.path) ? 'bg-primary-soft text-primary-strong' : ''"
            >
              {{ item.badge }}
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
        <span class="flex-1">设置</span>
        <Activity :size="14" class="text-sidebar-muted" />
      </button>
      <div class="flex items-center gap-2.5 rounded-lg bg-sidebar-panel p-2.5">
        <div class="grid size-8 place-items-center rounded-full bg-primary text-xs font-bold text-white">W</div>
        <div class="min-w-0">
          <strong class="block truncate text-xs text-white">我的空间</strong>
          <small class="mt-0.5 block text-[11px] text-sidebar-muted">本地工作台</small>
        </div>
        <span class="ml-auto size-1.5 rounded-full bg-emerald-300" title="本地服务正常" />
      </div>
    </div>
  </aside>
</template>
