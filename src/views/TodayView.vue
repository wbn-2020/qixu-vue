<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  BrainCircuit,
  Check,
  CircleCheck,
  Clock3,
  Crosshair,
  FileText,
  Flame,
  FolderOpen,
  Folders,
  HeartPulse,
  Lightbulb,
  Link,
  ListChecks,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  TimerReset,
} from 'lucide-vue-next'

import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppProgress from '@/components/ui/AppProgress.vue'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()
const homeView = ref<'today' | 'overview'>('today')
let timerId: number | undefined

const progress = computed(() => (appStore.completedTasks / appStore.tasks.length) * 100)
const isHomeView = (view: 'today' | 'overview') => homeView.value === view
const formattedTime = computed(() => {
  const minutes = Math.floor(appStore.pomodoroSeconds / 60)
  const seconds = appStore.pomodoroSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

function runTimer() {
  if (timerId || !appStore.pomodoroRunning) return
  timerId = window.setInterval(() => {
    if (appStore.pomodoroSeconds > 0) {
      appStore.pomodoroSeconds -= 1
    } else {
      appStore.pomodoroRunning = false
      appStore.showToast('本轮专注已完成')
      stopTimer()
    }
  }, 1000)
}

function stopTimer() {
  if (timerId) {
    window.clearInterval(timerId)
    timerId = undefined
  }
}

function toggleTimer() {
  appStore.togglePomodoro()
  if (appStore.pomodoroRunning) runTimer()
  else stopTimer()
}

function resetTimer() {
  appStore.resetPomodoro()
  stopTimer()
}

onMounted(() => {
  if (appStore.pomodoroRunning) runTimer()
})

onBeforeUnmount(stopTimer)
</script>

<template>
  <div v-if="homeView === 'today'">
    <div class="mb-5 flex flex-col items-start justify-between gap-4 sm:mb-6 sm:flex-row sm:items-end">
      <div>
        <h1 class="max-w-2xl text-[clamp(24px,3vw,32px)] font-bold leading-tight tracking-tight text-ink">
          把注意力留给现在最重要的事。
        </h1>
        <p class="mt-2 text-sm leading-6 text-muted-foreground">
          今天有 {{ appStore.tasks.length - appStore.completedTasks }} 件待办、2 个日程，以及 3 条需要整理的新输入。
        </p>
      </div>
      <div class="inline-flex overflow-hidden rounded-md border border-border bg-background" aria-label="首页视图">
        <button
          class="h-8 px-3 text-xs font-semibold transition-colors"
          :class="isHomeView('today') ? 'bg-primary-soft text-primary-strong' : 'text-muted-foreground hover:bg-muted'"
          type="button"
          @click="homeView = 'today'"
        >
          今日
        </button>
        <button
          class="h-8 px-3 text-xs font-semibold transition-colors"
          :class="isHomeView('overview') ? 'bg-primary-soft text-primary-strong' : 'text-muted-foreground hover:bg-muted'"
          type="button"
          @click="homeView = 'overview'"
        >
          总览
        </button>
      </div>
    </div>

    <div class="mb-7 grid grid-cols-2 border-y border-border/80 py-3 sm:grid-cols-4">
      <div class="flex items-center gap-3 border-r border-border/70 px-3 first:pl-0 sm:px-5">
        <span class="grid size-8 place-items-center rounded-md bg-primary-soft text-primary-strong"><ListChecks :size="16" /></span>
        <div><small class="block text-xs text-muted-foreground">今日任务</small><strong class="text-lg">{{ appStore.completedTasks }} <em class="text-xs font-medium not-italic text-muted-foreground">/ {{ appStore.tasks.length }}</em></strong></div>
      </div>
      <div class="flex items-center gap-3 border-r border-border/70 px-3 sm:px-5">
        <span class="grid size-8 place-items-center rounded-md bg-rose-soft text-rose-strong"><Timer :size="16" /></span>
        <div><small class="block text-xs text-muted-foreground">专注时长</small><strong class="text-lg">2.4 <em class="text-xs font-medium not-italic text-muted-foreground">h</em></strong></div>
      </div>
      <div class="flex items-center gap-3 border-r-0 px-3 sm:border-r sm:px-5">
        <span class="grid size-8 place-items-center rounded-md bg-blue-soft text-blue-strong"><BookOpen :size="16" /></span>
        <div><small class="block text-xs text-muted-foreground">学习输入</small><strong class="text-lg">3 <em class="text-xs font-medium not-italic text-muted-foreground">条</em></strong></div>
      </div>
      <div class="hidden items-center gap-3 px-5 sm:flex">
        <span class="grid size-8 place-items-center rounded-md bg-amber-soft text-amber-strong"><Sparkles :size="16" /></span>
        <div><small class="block text-xs text-muted-foreground">待整理</small><strong class="text-lg">3 <em class="text-xs font-medium not-italic text-muted-foreground">条</em></strong></div>
      </div>
    </div>

    <section class="grid overflow-hidden rounded-lg border border-primary/25 bg-primary-soft shadow-soft lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
      <div class="p-5 sm:p-7">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p class="flex items-center gap-1.5 text-xs font-bold text-primary-strong"><Crosshair :size="15" />今日主线</p>
          <AppBadge tone="green"><Flame :size="14" />连续专注 4 天</AppBadge>
        </div>
        <h2 class="max-w-xl text-2xl font-bold leading-snug tracking-tight text-ink">完成个人工作台的信息架构与首版范围</h2>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-primary-strong/90">
          先确定领域、项目、资料与任务之间的关系；不急着堆功能，保证后续每类事情都能被放进同一套结构。
        </p>
        <div class="mt-5 flex flex-wrap gap-2">
          <AppBadge tone="green"><Folders :size="14" />个人工作台</AppBadge>
          <AppBadge tone="green"><Clock3 :size="14" />今天 16:00 前</AppBadge>
        </div>
        <div class="mt-6 flex items-center gap-3 border-t border-primary/15 pt-4">
          <span class="grid size-8 place-items-center rounded-md bg-white/65 text-primary-strong"><BadgeCheck :size="16" /></span>
          <div><strong class="block text-sm text-ink">今天已经完成 {{ appStore.completedTasks }} 个关键节点</strong><small class="text-xs text-primary-strong/80">保持现在的节奏，再推进一小步就很好。</small></div>
        </div>
      </div>

      <div class="border-t border-primary/20 bg-primary/10 p-5 sm:p-7 lg:border-l lg:border-t-0">
        <div class="flex items-center justify-between gap-3">
          <span class="flex items-center gap-1.5 text-xs font-bold text-primary-strong"><TimerReset :size="14" />番茄专注</span>
          <div class="inline-flex overflow-hidden rounded-md border border-primary/20 bg-white/55">
            <button class="h-7 px-2.5 text-[11px] font-bold" :class="appStore.focusMode === 'focus' ? 'bg-white text-primary-strong' : 'text-primary-strong/70'" type="button" @click="appStore.setFocusMode('focus')">专注</button>
            <button class="h-7 px-2.5 text-[11px] font-bold" :class="appStore.focusMode === 'break' ? 'bg-white text-primary-strong' : 'text-primary-strong/70'" type="button" @click="appStore.setFocusMode('break')">短休</button>
          </div>
        </div>
        <div class="mt-5 flex items-center gap-5">
          <div class="grid size-28 shrink-0 place-items-center rounded-full border-[9px] border-primary/20 border-t-primary-strong bg-white/35">
            <div class="text-center"><strong class="block text-2xl font-bold tracking-tight text-ink">{{ formattedTime }}</strong><span class="mt-0.5 block text-[10px] text-muted-foreground">{{ appStore.pomodoroRunning ? '进行中' : '准备开始' }}</span></div>
          </div>
          <div class="min-w-0">
            <p class="text-xs leading-5 text-primary-strong/85">用一个完整番茄，把注意力留给当前主线。</p>
            <div class="mt-3 flex items-center gap-2">
              <AppButton variant="primary" size="sm" @click="toggleTimer"><component :is="appStore.pomodoroRunning ? RotateCcw : Play" :size="14" />{{ appStore.pomodoroRunning ? '暂停' : '开始专注' }}</AppButton>
              <AppButton variant="icon" aria-label="重置番茄钟" title="重置番茄钟" @click="resetTimer"><RotateCcw :size="15" /></AppButton>
            </div>
          </div>
        </div>
        <div class="mt-5 flex items-center gap-3 border-t border-primary/15 pt-4 text-xs text-primary-strong/80">
          <div class="flex gap-1.5"><i v-for="dot in 4" :key="dot" class="size-2.5 rounded-full border border-primary/50" :class="dot <= 2 ? 'bg-primary-strong' : 'bg-transparent'" /></div>
          <span>今日 2 / 4 轮</span>
          <span class="ml-auto"><strong>{{ appStore.completedTasks }} / {{ appStore.tasks.length }}</strong> 今日任务</span>
        </div>
        <AppProgress class="mt-2" :value="progress" />
      </div>
    </section>

    <section class="mt-7 grid gap-4 lg:grid-cols-3">
      <AppCard class="p-4">
        <div class="flex items-start gap-3">
          <span class="grid size-8 place-items-center rounded-md bg-primary-soft text-primary-strong"><Sparkles :size="17" /></span>
          <div class="min-w-0 flex-1"><strong class="block text-sm">AI 今日简报</strong><small class="text-xs text-muted-foreground">基于项目、日历与知识库生成</small></div>
          <AppButton variant="icon" size="sm" aria-label="打开 AI 今日简报" @click="appStore.showToast('AI 今日简报入口已预留')"><ArrowUpRight :size="15" /></AppButton>
        </div>
        <p class="mt-4 text-sm leading-6 text-muted-foreground">个人工作台原型进入结构验证阶段。建议今天优先确认知识库入口和资料归档规则。</p>
        <button class="mt-3 text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('简报详情将在 AI 模块中展开')">展开今日建议</button>
      </AppCard>
      <AppCard class="p-4">
        <div class="flex items-start gap-3">
          <span class="grid size-8 place-items-center rounded-md bg-blue-soft text-blue-strong"><BrainCircuit :size="17" /></span>
          <div><strong class="block text-sm">个人知识库</strong><small class="text-xs text-muted-foreground">RAG 索引状态</small></div>
        </div>
        <div class="mt-5 flex items-end gap-2"><strong class="text-3xl tracking-tight text-ink">1,286</strong><span class="mb-1 text-xs text-muted-foreground">知识片段</span></div>
        <AppProgress class="mt-3" tone="blue" :value="86" />
        <div class="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><CircleCheck :size="14" class="text-blue-strong" />24 个来源已完成索引</div>
        <button class="mt-3 text-xs font-bold text-blue-strong hover:underline" type="button" @click="appStore.showToast('知识库入口已预留')">进入知识库</button>
      </AppCard>
      <AppCard class="p-4">
        <div class="flex items-start gap-3">
          <span class="grid size-8 place-items-center rounded-md bg-rose-soft text-rose-strong"><Timer :size="17" /></span>
          <div><strong class="block text-sm">接下来</strong><small class="text-xs text-muted-foreground">3 个日程</small></div>
        </div>
        <div class="mt-4 grid gap-3">
          <div v-for="event in [['16:00', '原型结构确认'], ['19:30', '阅读与学习整理'], ['21:00', '投资观察复盘']]" :key="event[0]" class="flex items-center gap-3 text-sm"><time class="w-11 font-mono text-xs text-muted-foreground">{{ event[0] }}</time><span class="h-1.5 w-1.5 rounded-full bg-rose-strong" /><span class="truncate">{{ event[1] }}</span></div>
        </div>
        <button class="mt-3 text-xs font-bold text-rose-strong hover:underline" type="button" @click="appStore.showToast('日历入口已预留')">打开日历</button>
      </AppCard>
    </section>

    <div class="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1.52fr)_minmax(320px,.8fr)]">
      <div class="grid gap-8">
        <section>
          <div class="mb-1 flex items-center justify-between border-b border-border px-1 py-3">
            <h2 class="text-base font-bold">今天要做</h2>
            <button class="text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('日程视图将在日历计划模块中展开')">查看日程</button>
          </div>
          <div class="divide-y divide-border/80">
            <button v-for="task in appStore.tasks" :key="task.id" class="flex w-full items-center gap-3 px-1 py-3.5 text-left transition-colors hover:bg-muted/45" type="button" @click="appStore.toggleTask(task.id)">
              <span class="grid size-5 shrink-0 place-items-center rounded-full border" :class="task.completed ? 'border-primary bg-primary text-white' : 'border-border bg-background'">
                <Check v-if="task.completed" :size="13" />
              </span>
              <span class="min-w-0 flex-1" :class="task.completed ? 'text-muted-foreground line-through' : 'text-foreground'"><span class="block text-sm font-medium">{{ task.title }}</span><small class="mt-1 block text-xs text-muted-foreground no-underline">{{ task.context }}</small></span>
            </button>
          </div>
        </section>

        <section>
          <div class="mb-1 flex items-center justify-between border-b border-border px-1 py-3">
            <h2 class="text-base font-bold">正在推进</h2>
            <button class="text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('项目列表将在项目模块中展开')">全部项目</button>
          </div>
          <div class="divide-y divide-border/80">
            <button v-for="project in [{ name: '个人工作台', description: '信息架构、原型、资料沉淀方式', status: '设计中 · 40%', tone: 'bg-primary' }, { name: 'AI 工具实验', description: 'Agent、MCP 与个人自动化试验', status: '进行中 · 25%', tone: 'bg-blue-strong' }, { name: '投资研究笔记', description: '标的观察、研究资料、决策与复盘', status: '持续维护', tone: 'bg-rose-strong' }]" :key="project.name" class="flex w-full items-center gap-3 px-1 py-3.5 text-left hover:bg-muted/45" type="button" @click="appStore.showToast(`已选择项目：${project.name}`)">
              <span class="size-2.5 shrink-0 rounded-full" :class="project.tone" />
              <span class="min-w-0 flex-1"><strong class="block text-sm">{{ project.name }}</strong><small class="mt-1 block truncate text-xs text-muted-foreground">{{ project.description }}</small></span>
              <span class="hidden text-xs text-muted-foreground sm:block">{{ project.status }}</span>
            </button>
          </div>
        </section>
      </div>

      <div class="grid content-start gap-8">
        <section>
          <div class="mb-1 flex items-center justify-between border-b border-border px-1 py-3">
            <h2 class="text-base font-bold">待整理</h2>
            <button class="text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('收集箱入口已预留')">打开收集箱</button>
          </div>
          <div class="divide-y divide-border/80">
            <button v-for="item in [{ icon: Link, title: 'AI 个人工作台案例', description: '网页链接 · 尚未关联项目' }, { icon: FileText, title: 'Agent 架构阅读笔记', description: '快速记录 · 可以归入学习' }, { icon: Lightbulb, title: '给项目做每周复盘', description: '想法 · 需要决定是否建立周期任务' }]" :key="item.title" class="flex w-full items-center gap-3 px-1 py-3.5 text-left hover:bg-muted/45" type="button" @click="appStore.showToast(`待整理：${item.title}`)">
              <span class="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"><component :is="item.icon" :size="15" /></span>
              <span class="min-w-0"><strong class="block truncate text-sm">{{ item.title }}</strong><small class="mt-1 block truncate text-xs text-muted-foreground">{{ item.description }}</small></span>
            </button>
          </div>
        </section>

        <section>
          <div class="mb-1 flex items-center justify-between border-b border-border px-1 py-3">
            <h2 class="text-base font-bold">技术雷达</h2>
            <button class="text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('资讯雷达入口已预留')">全部资讯</button>
          </div>
          <div class="divide-y divide-border/80">
            <button v-for="news in [{ meta: 'Agent · 12 分钟前', title: '多智能体编排开始从演示走向可观测、可复盘的工作流' }, { meta: '开发工具 · 1 小时前', title: '本地优先的数据模型，为什么重新成为个人知识管理的关键' }]" :key="news.title" class="w-full px-1 py-3.5 text-left hover:bg-muted/45" type="button" @click="appStore.showToast('资讯详情将在资讯雷达模块中展开')">
              <div class="text-[11px] font-semibold text-muted-foreground">{{ news.meta }}</div>
              <h3 class="mt-1 text-sm font-semibold leading-5">{{ news.title }}</h3>
            </button>
          </div>
        </section>

        <section>
          <div class="mb-1 flex items-center justify-between border-b border-border px-1 py-3">
            <h2 class="text-base font-bold">投资观察</h2>
            <button class="text-xs font-bold text-primary-strong hover:underline" type="button" @click="appStore.showToast('投资研究入口已预留')">研究笔记</button>
          </div>
          <div class="divide-y divide-border/80">
            <button v-for="item in [{ title: '半导体基础设施', description: '等待下一次财报与估值复核', label: '观察', tone: 'green' }, { title: '全球宽基指数', description: '长期配置 · 月度记录', label: '复盘', tone: 'blue' }, { title: '高波动主题', description: '风险假设待更新', label: '留意', tone: 'rose' }]" :key="item.title" class="flex w-full items-center gap-3 px-1 py-3.5 text-left hover:bg-muted/45" type="button" @click="appStore.showToast(`投资观察：${item.title}`)">
              <span class="min-w-0 flex-1"><strong class="block text-sm">{{ item.title }}</strong><small class="mt-1 block truncate text-xs text-muted-foreground">{{ item.description }}</small></span>
              <AppBadge :tone="item.tone as 'green' | 'blue' | 'rose'">{{ item.label }}</AppBadge>
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>

  <div v-else>
    <div class="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div><h1 class="text-3xl font-bold tracking-tight text-ink">全局总览</h1><p class="mt-2 text-sm leading-6 text-muted-foreground">关注长期领域的健康度，而不是只追逐当天的待办。</p></div>
      <div class="inline-flex overflow-hidden rounded-md border border-border bg-background"><button class="h-8 px-3 text-xs font-semibold text-primary-strong" type="button" @click="homeView = 'today'">返回今日</button></div>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AppCard v-for="item in [{ label: '进行中项目', value: '3', detail: '1 项处于设计阶段' }, { label: '待整理输入', value: '3', detail: '先收集，再决定去向' }, { label: '本周学习', value: '4.5 h', detail: 'Agent 与前端架构' }, { label: '待复盘事项', value: '2', detail: '投资观察 · 周计划' }]" :key="item.label" class="p-5"><span class="text-xs text-muted-foreground">{{ item.label }}</span><strong class="mt-3 block text-3xl tracking-tight text-ink">{{ item.value }}</strong><small class="mt-1 block text-xs text-muted-foreground">{{ item.detail }}</small></AppCard>
    </div>
    <div class="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AppCard v-for="module in [{ icon: Sparkles, title: 'AI 助手', description: '结合项目、日历与知识库提供上下文辅助。', path: '/ai' }, { icon: BrainCircuit, title: '知识库 RAG', description: '导入资料、建立索引并进行带来源的问答。', path: '/knowledge' }, { icon: FolderOpen, title: '项目', description: '把目标、任务、资料和决策放在同一处。', path: '/projects' }, { icon: HeartPulse, title: '生活', description: '习惯、健康、家庭事务和日常记录。', path: '/life' }]" :key="module.title" class="cursor-pointer p-5 transition-colors hover:border-primary/40 hover:bg-primary-soft/40" @click="$router.push(module.path)"><component :is="module.icon" :size="19" class="text-primary-strong" /><h3 class="mt-4 text-sm font-bold">{{ module.title }}</h3><p class="mt-2 text-xs leading-5 text-muted-foreground">{{ module.description }}</p></AppCard>
    </div>
  </div>
</template>
