<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  BookOpenText,
  CalendarClock,
  Check,
  ChevronRight,
  CircleDot,
  ClipboardList,
  Inbox,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  Target,
  Timer,
  Trophy,
  X,
} from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { getTodayDashboard } from '@/api/dashboard'
import { startFocusSession, transitionFocusSession, type FocusMode } from '@/api/focus'
import { setFocusTask, transitionTask } from '@/api/tasks'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppProgress from '@/components/ui/AppProgress.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { TodayDashboard, TodayTask } from '@/types/dashboard'

const router = useRouter()
const appStore = useAppStore()
const dashboard = ref<TodayDashboard>()
const loading = ref(true)
const busyTaskId = ref<string>()
const focusBusy = ref(false)
const error = ref<ApiError>()
const now = ref(Date.now())
const dashboardLoadedAt = ref(Date.now())
const selectedFocusMode = ref<FocusMode>('FOCUS')
let clockId: number | undefined
let abortController: AbortController | undefined

const focusModes: Array<{ value: FocusMode; label: string; seconds: number }> = [
  { value: 'FOCUS', label: '专注', seconds: 25 * 60 },
  { value: 'SHORT_BREAK', label: '短休', seconds: 5 * 60 },
  { value: 'LONG_BREAK', label: '长休', seconds: 15 * 60 },
]

const completionPercent = computed(() => {
  const summary = dashboard.value?.taskSummary
  if (!summary?.total) return 0
  return Math.round((summary.completed / summary.total) * 100)
})

const remainingTasks = computed(() =>
  dashboard.value?.tasks.filter((task) => task.status !== 'DONE' && task.status !== 'CANCELLED').length ?? 0,
)

const focusTargetSeconds = computed(() => {
  const active = dashboard.value?.activeFocusSession
  if (active) return active.targetSeconds
  return focusModes.find((mode) => mode.value === selectedFocusMode.value)?.seconds ?? 25 * 60
})

const focusElapsedSeconds = computed(() => {
  const session = dashboard.value?.activeFocusSession
  if (!session) return 0
  if (session.status !== 'RUNNING') return Math.min(session.targetSeconds, session.elapsedSeconds)
  const sinceLoad = Math.max(0, Math.floor((now.value - dashboardLoadedAt.value) / 1000))
  return Math.min(session.targetSeconds, session.elapsedSeconds + sinceLoad)
})

const focusRemainingLabel = computed(() => {
  const remaining = Math.max(0, focusTargetSeconds.value - focusElapsedSeconds.value)
  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

const focusProgress = computed(() =>
  focusTargetSeconds.value
    ? Math.min(100, (focusElapsedSeconds.value / focusTargetSeconds.value) * 100)
    : 0,
)

const focusRingOffset = computed(() => 264 - (264 * focusProgress.value) / 100)

const focusActionLabel = computed(() => {
  const session = dashboard.value?.activeFocusSession
  if (!session) return selectedFocusMode.value === 'FOCUS' ? '开始专注' : '开始休息'
  return session.status === 'RUNNING' ? '暂停' : '继续'
})

const canStartFocus = computed(() =>
  Boolean(
    dashboard.value?.activeFocusSession ||
    selectedFocusMode.value !== 'FOCUS' ||
    dashboard.value?.focusTask,
  ),
)

const formattedDate = computed(() => {
  if (!dashboard.value) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date(`${dashboard.value.date}T12:00:00`))
})

const progressMessage = computed(() => {
  if (!dashboard.value?.taskSummary.total) return '给今天安排一件重要的事，栖序会从这里开始记录节奏。'
  if (completionPercent.value === 100) return '今日任务已全部完成，可以带着清晰的结果进入复盘。'
  if (completionPercent.value >= 60) return '主线已经推进过半，保持当前节奏即可。'
  if (dashboard.value.taskSummary.completed > 0) return '已经完成第一步，接下来只处理最重要的一项。'
  return '先完成焦点任务，不必同时推进所有事情。'
})

const nextEvent = computed(() => dashboard.value?.calendarEvents[0])

async function loadDashboard() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    dashboard.value = await getTodayDashboard(undefined, abortController.signal)
    dashboardLoadedAt.value = Date.now()
    selectedFocusMode.value = dashboard.value.activeFocusSession?.mode ?? selectedFocusMode.value
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载工作台时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function toggleTask(task: TodayTask) {
  busyTaskId.value = task.id
  try {
    const completing = task.status !== 'DONE'
    await transitionTask(task.id, {
      toStatus: completing ? 'DONE' : 'TODO',
      expectedVersion: task.version,
    })
    appStore.showToast(completing ? '完成一项，今天的进度已经向前' : '任务已移回待办')
    await loadDashboard()
  } catch (caught) {
    showActionError(caught)
  } finally {
    busyTaskId.value = undefined
  }
}

async function chooseFocusTask(task: TodayTask) {
  if (task.focus || task.status === 'DONE' || task.status === 'CANCELLED') return
  busyTaskId.value = task.id
  try {
    await setFocusTask(task.id, task.version)
    appStore.showToast('已设为今日焦点，先把这一件事做好')
    await loadDashboard()
  } catch (caught) {
    showActionError(caught)
  } finally {
    busyTaskId.value = undefined
  }
}

async function toggleFocus() {
  if (!dashboard.value) return
  focusBusy.value = true
  try {
    const session = dashboard.value.activeFocusSession
    if (!session) {
      const mode = selectedFocusMode.value
      const targetSeconds = focusModes.find((item) => item.value === mode)?.seconds ?? 25 * 60
      const taskId = mode === 'FOCUS' ? dashboard.value.focusTask?.id : undefined
      await startFocusSession(taskId, targetSeconds, mode)
      appStore.showToast(mode === 'FOCUS' ? '专注计时已开始' : '休息计时已开始')
    } else {
      const action = session.status === 'PAUSED' ? 'resume' : 'pause'
      await transitionFocusSession(session.id, action, session.version)
      appStore.showToast(action === 'pause' ? '已暂停，调整好状态再继续' : '继续保持当前节奏')
    }
    await loadDashboard()
  } catch (caught) {
    showActionError(caught)
  } finally {
    focusBusy.value = false
  }
}

async function endFocus(action: 'complete' | 'cancel') {
  const session = dashboard.value?.activeFocusSession
  if (!session) return
  focusBusy.value = true
  try {
    await transitionFocusSession(session.id, action, session.version)
    appStore.showToast(action === 'complete' ? '本轮计时完成，投入已经记录' : '本轮计时已结束')
    await loadDashboard()
  } catch (caught) {
    showActionError(caught)
  } finally {
    focusBusy.value = false
  }
}

function showActionError(caught: unknown) {
  const message = caught instanceof ApiError ? caught.message : '操作没有完成，请稍后重试'
  appStore.showToast(message)
}

onMounted(() => {
  loadDashboard()
  clockId = window.setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  abortController?.abort()
  if (clockId) window.clearInterval(clockId)
})
</script>

<template>
  <PageSkeleton v-if="loading && !dashboard" />
  <PageError
    v-else-if="error && !dashboard"
    title="暂时无法加载今日工作台"
    :message="error.message"
    :trace-id="error.traceId"
    @retry="loadDashboard"
  />
  <div v-else-if="dashboard" class="today-page space-y-6">
    <header class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p class="text-sm font-medium text-muted-foreground">{{ formattedDate }}</p>
        <h1 class="mt-1 text-2xl font-bold text-ink">今天从一件真正重要的事开始。</h1>
        <p class="mt-2 text-sm text-muted-foreground">
          还有 {{ remainingTasks }} 项待办，{{ dashboard.inboxPendingCount }} 条输入等待整理。
        </p>
      </div>
      <div class="flex items-center gap-2">
        <div class="inline-flex rounded-md border border-border bg-card p-0.5" aria-label="工作台视图">
          <button class="h-8 rounded bg-primary px-3 text-xs font-bold text-white">今日</button>
          <button class="h-8 rounded px-3 text-xs font-bold text-muted-foreground transition-colors hover:bg-muted" @click="router.push('/analytics')">
            总览
          </button>
        </div>
        <AppButton @click="router.push('/daily-review')">
          <ClipboardList :size="16" />
          {{ dashboard.reviewStatus === 'COMPLETED' ? '查看复盘' : '每日复盘' }}
        </AppButton>
      </div>
    </header>

    <section class="metric-strip grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-4">
      <div class="metric-item">
        <span class="metric-icon bg-primary-soft text-primary-strong"><Check :size="16" /></span>
        <span>
          <small>今日任务</small>
          <strong>
            {{ dashboard.taskSummary.completed }}
            <em>/ {{ dashboard.taskSummary.total }}</em>
          </strong>
        </span>
      </div>
      <div class="metric-item">
        <span class="metric-icon bg-blue-soft text-blue-strong"><Timer :size="16" /></span>
        <span>
          <small>有效专注</small>
          <strong>{{ Math.round(dashboard.focusSeconds / 60) }} <em>分钟</em></strong>
        </span>
      </div>
      <div class="metric-item">
        <span class="metric-icon bg-amber-soft text-amber-strong"><Inbox :size="16" /></span>
        <span>
          <small>待整理</small>
          <strong>{{ dashboard.inboxPendingCount }} <em>条</em></strong>
        </span>
      </div>
      <div class="metric-item">
        <span class="metric-icon bg-rose-soft text-rose-strong"><ClipboardList :size="16" /></span>
        <span>
          <small>今日复盘</small>
          <strong class="text-base">{{ statusLabel(dashboard.reviewStatus) }}</strong>
        </span>
      </div>
    </section>

    <section class="focus-band grid overflow-hidden rounded-lg border border-primary/25 bg-primary-soft lg:grid-cols-[minmax(0,1.25fr)_360px]">
      <div class="flex min-h-[285px] flex-col justify-between p-5 sm:p-7">
        <div>
          <div class="flex items-center gap-2 text-xs font-bold text-primary-strong">
            <Target :size="15" />
            当前焦点
          </div>
          <template v-if="dashboard.focusTask">
            <h2 class="mt-3 max-w-2xl text-xl font-bold leading-8 text-ink">{{ dashboard.focusTask.title }}</h2>
            <p class="mt-2 text-sm text-primary-strong/85">
              {{ dashboard.focusTask.projectName ?? '未关联项目' }}
            </p>
            <div class="mt-5 flex flex-wrap items-center gap-2">
              <AppBadge tone="green">{{ statusLabel(dashboard.focusTask.priority) }}</AppBadge>
              <AppBadge tone="blue">{{ statusLabel(dashboard.focusTask.status) }}</AppBadge>
              <AppButton
                size="sm"
                :disabled="busyTaskId === dashboard.focusTask.id"
                @click="toggleTask(dashboard.focusTask)"
              >
                <Check :size="15" />
                标记完成
              </AppButton>
            </div>
          </template>
          <div v-else class="mt-4 max-w-xl">
            <h2 class="text-lg font-bold text-ink">今天还没有设置焦点任务</h2>
            <p class="mt-2 text-sm leading-6 text-primary-strong/85">从下面的任务中选一项作为焦点，让注意力有明确落点。</p>
          </div>
        </div>
        <div class="mt-7 flex items-center gap-3 border-t border-primary/20 pt-4">
          <span class="grid size-8 place-items-center rounded-md bg-card/75 text-primary-strong"><Trophy :size="16" /></span>
          <p class="text-sm font-medium text-primary-strong">{{ progressMessage }}</p>
        </div>
      </div>

      <div class="border-t border-primary/20 bg-card/55 p-5 sm:p-6 lg:border-l lg:border-t-0">
        <div class="flex items-center justify-between">
          <span class="flex items-center gap-2 text-xs font-bold text-primary-strong">
            <Timer :size="15" />
            番茄专注
          </span>
          <span class="text-xs font-semibold text-primary-strong/75">
            {{ dashboard.activeFocusSession ? statusLabel(dashboard.activeFocusSession.status) : '准备开始' }}
          </span>
        </div>

        <div class="mt-4 inline-flex rounded-md border border-primary/20 bg-card/75 p-0.5">
          <button
            v-for="mode in focusModes"
            :key="mode.value"
            class="h-7 rounded px-2.5 text-[11px] font-bold transition-colors disabled:cursor-default"
            :class="selectedFocusMode === mode.value ? 'bg-primary text-white' : 'text-primary-strong hover:bg-primary-soft'"
            :disabled="Boolean(dashboard.activeFocusSession)"
            @click="selectedFocusMode = mode.value"
          >
            {{ mode.label }}
          </button>
        </div>

        <div class="relative mx-auto mt-5 size-36">
          <svg class="size-36 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
            <circle cx="48" cy="48" r="42" fill="none" stroke="hsl(var(--primary) / .16)" stroke-width="5" />
            <circle
              cx="48"
              cy="48"
              r="42"
              fill="none"
              stroke="hsl(var(--primary-strong))"
              stroke-linecap="round"
              stroke-width="5"
              stroke-dasharray="264"
              :stroke-dashoffset="focusRingOffset"
              class="focus-ring"
            />
          </svg>
          <div class="absolute inset-0 grid place-content-center text-center">
            <strong class="font-mono text-[28px] font-bold leading-none text-ink">{{ focusRemainingLabel }}</strong>
            <small class="mt-2 text-[11px] font-semibold text-muted-foreground">
              {{ statusLabel(dashboard.activeFocusSession?.mode ?? selectedFocusMode) }}
            </small>
          </div>
        </div>

        <div class="mt-5 flex items-center justify-center gap-2">
          <AppButton
            variant="primary"
            :disabled="focusBusy || !canStartFocus"
            @click="toggleFocus"
          >
            <component :is="dashboard.activeFocusSession?.status === 'RUNNING' ? Pause : Play" :size="16" />
            {{ focusActionLabel }}
          </AppButton>
          <template v-if="dashboard.activeFocusSession">
            <AppButton variant="icon" :disabled="focusBusy" aria-label="完成本轮计时" title="完成本轮计时" @click="endFocus('complete')">
              <Check :size="16" />
            </AppButton>
            <AppButton variant="icon" :disabled="focusBusy" aria-label="取消本轮计时" title="取消本轮计时" @click="endFocus('cancel')">
              <X :size="16" />
            </AppButton>
          </template>
          <AppButton v-else variant="icon" :disabled="loading" aria-label="刷新今日数据" title="刷新今日数据" @click="loadDashboard">
            <RotateCw :size="16" />
          </AppButton>
        </div>
        <p v-if="!canStartFocus" class="mt-3 text-center text-[11px] text-muted-foreground">先在任务列表中设定今日焦点。</p>
      </div>
    </section>

    <section class="feature-band grid overflow-hidden rounded-lg border border-border bg-card md:grid-cols-3">
      <button class="feature-item text-left" @click="router.push('/assistant')">
        <span class="feature-icon bg-primary-soft text-primary-strong"><Sparkles :size="17" /></span>
        <span class="min-w-0">
          <strong>AI 今日简报</strong>
          <small>尚未生成，进入助手基于资料提问</small>
        </span>
        <ChevronRight :size="15" />
      </button>
      <button class="feature-item text-left" @click="router.push('/knowledge')">
        <span class="feature-icon bg-blue-soft text-blue-strong"><BookOpenText :size="17" /></span>
        <span class="min-w-0">
          <strong>知识库健康度</strong>
          <small>暂无聚合数据，查看资料与索引状态</small>
        </span>
        <ChevronRight :size="15" />
      </button>
      <button class="feature-item text-left" @click="router.push('/planner')">
        <span class="feature-icon bg-rose-soft text-rose-strong"><CalendarClock :size="17" /></span>
        <span class="min-w-0">
          <strong>接下来</strong>
          <small v-if="nextEvent">{{ nextEvent.allDay ? '全天' : new Date(nextEvent.startAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }} · {{ nextEvent.title }}</small>
          <small v-else>今天暂时没有后续日程</small>
        </span>
        <ChevronRight :size="15" />
      </button>
    </section>

    <div class="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.75fr)]">
      <section>
        <div class="flex items-center justify-between border-b border-border py-3">
          <div>
            <h2 class="text-base font-bold">今天要做</h2>
            <p class="mt-1 text-xs text-muted-foreground">{{ completionPercent }}% 已完成</p>
          </div>
          <button class="flex items-center gap-1 text-xs font-bold text-primary-strong" @click="router.push('/projects')">
            全部任务 <ChevronRight :size="14" />
          </button>
        </div>
        <AppProgress class="mt-3" :value="completionPercent" />
        <div v-if="dashboard.tasks.length" class="mt-2 divide-y divide-border">
          <div
            v-for="task in dashboard.tasks"
            :key="task.id"
            class="task-row flex items-center gap-3 px-1 py-3.5 transition-colors hover:bg-muted/55"
          >
            <button
              class="grid size-5 shrink-0 place-items-center rounded-full border transition-colors disabled:opacity-60"
              :class="task.status === 'DONE' ? 'border-primary bg-primary text-white' : 'border-border bg-background'"
              :disabled="busyTaskId === task.id"
              :aria-label="task.status === 'DONE' ? '移回待办' : '标记完成'"
              @click="toggleTask(task)"
            >
              <Check v-if="task.status === 'DONE'" :size="13" />
            </button>
            <span class="min-w-0 flex-1">
              <strong
                class="block truncate text-sm"
                :class="task.status === 'DONE' ? 'text-muted-foreground line-through' : 'text-foreground'"
              >
                {{ task.title }}
              </strong>
              <small class="mt-1 block truncate text-xs text-muted-foreground">
                {{ task.projectName ?? '未关联项目' }} · {{ statusLabel(task.priority) }}
              </small>
            </span>
            <button
              class="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary-strong disabled:cursor-default disabled:opacity-45"
              :class="task.focus ? 'bg-primary-soft text-primary-strong' : ''"
              :disabled="busyTaskId === task.id || task.status === 'DONE' || task.status === 'CANCELLED'"
              :aria-label="task.focus ? '当前焦点任务' : '设为焦点任务'"
              :title="task.focus ? '当前焦点任务' : '设为焦点任务'"
              @click="chooseFocusTask(task)"
            >
              <CircleDot :size="16" />
            </button>
          </div>
        </div>
        <div v-else class="py-12 text-center">
          <p class="text-sm font-semibold">今天没有安排任务</p>
          <p class="mt-1 text-xs text-muted-foreground">可以从项目中安排一项，或者先处理收集箱。</p>
        </div>
      </section>

      <div class="space-y-6">
        <section>
          <div class="flex items-center justify-between border-b border-border py-3">
            <h2 class="flex items-center gap-2 text-base font-bold"><CalendarClock :size="17" />接下来</h2>
            <button class="text-xs font-bold text-primary-strong" @click="router.push('/planner')">打开日历</button>
          </div>
          <div v-if="dashboard.calendarEvents.length" class="divide-y divide-border">
            <div v-for="event in dashboard.calendarEvents" :key="event.id" class="flex items-center gap-3 py-3.5">
              <time class="w-12 text-xs font-semibold text-muted-foreground">
                {{ event.allDay ? '全天' : new Date(event.startAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }}
              </time>
              <span class="size-2 rounded-full bg-rose-strong" />
              <span class="min-w-0 truncate text-sm font-medium">{{ event.title }}</span>
            </div>
          </div>
          <p v-else class="py-8 text-center text-xs text-muted-foreground">今天没有后续日程。</p>
        </section>

        <section>
          <div class="flex items-center justify-between border-b border-border py-3">
            <h2 class="flex items-center gap-2 text-base font-bold"><Inbox :size="17" />待整理</h2>
            <button class="text-xs font-bold text-primary-strong" @click="router.push('/inbox')">打开收集箱</button>
          </div>
          <div v-if="dashboard.recentInbox.length" class="divide-y divide-border">
            <div v-for="item in dashboard.recentInbox" :key="item.id" class="py-3.5">
              <strong class="block truncate text-sm">{{ item.title || item.content || '未命名输入' }}</strong>
              <small class="mt-1 block text-xs text-muted-foreground">{{ statusLabel(item.type) }}</small>
            </div>
          </div>
          <p v-else class="py-8 text-center text-xs text-muted-foreground">收集箱已经整理完毕。</p>
        </section>
      </div>
    </div>

    <section>
      <div class="flex items-center justify-between border-b border-border py-3">
        <h2 class="text-base font-bold">正在推进</h2>
        <button class="text-xs font-bold text-primary-strong" @click="router.push('/projects')">全部项目</button>
      </div>
      <div v-if="dashboard.projects.length" class="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">
        <AppCard v-for="project in dashboard.projects" :key="project.id" class="p-4">
          <strong class="block truncate text-sm">{{ project.name }}</strong>
          <div class="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{{ statusLabel(project.status) }}</span>
            <span>{{ project.completedTasks }} / {{ project.totalTasks }}</span>
          </div>
          <AppProgress
            class="mt-2"
            :value="project.totalTasks ? (project.completedTasks / project.totalTasks) * 100 : 0"
          />
        </AppCard>
      </div>
      <p v-else class="py-10 text-center text-sm text-muted-foreground">还没有进行中的项目。</p>
    </section>
  </div>
</template>

<style scoped>
.metric-item {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-right: 1px solid hsl(var(--border));
}

.metric-item:last-child {
  border-right: 0;
}

.metric-icon,
.feature-icon {
  display: grid;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 8px;
}

.metric-item small,
.feature-item small {
  display: block;
  color: hsl(var(--muted-foreground));
  font-size: 11px;
  line-height: 1.4;
}

.metric-item strong {
  display: block;
  margin-top: 3px;
  color: hsl(var(--ink));
  font-size: 19px;
  font-style: normal;
  line-height: 1.15;
}

.metric-item em {
  color: hsl(var(--muted-foreground));
  font-size: 11px;
  font-style: normal;
  font-weight: 600;
}

.feature-item {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-right: 1px solid hsl(var(--border));
  transition: background-color 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.feature-item:last-child {
  border-right: 0;
}

.feature-item:hover {
  background: hsl(var(--muted) / 0.68);
}

.feature-item strong {
  display: block;
  margin-bottom: 3px;
  font-size: 13px;
}

.feature-item small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.focus-ring {
  transition: stroke-dashoffset 350ms cubic-bezier(0.22, 1, 0.36, 1);
}

.task-row:has(button:first-child:active) {
  background: hsl(var(--primary-soft) / 0.72);
}

@media (max-width: 639px) {
  .metric-item:nth-child(2) {
    border-right: 0;
  }

  .metric-item:nth-child(-n + 2) {
    border-bottom: 1px solid hsl(var(--border));
  }
}

@media (min-width: 640px) {
  .metric-item {
    padding-inline: 18px;
  }
}

@media (max-width: 767px) {
  .feature-item {
    border-right: 0;
    border-bottom: 1px solid hsl(var(--border));
  }

  .feature-item:last-child {
    border-bottom: 0;
  }
}
</style>
