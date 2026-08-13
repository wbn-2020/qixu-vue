<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, type Component } from 'vue'
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  CirclePause,
  Clock3,
  ExternalLink,
  Github,
  Globe2,
  History,
  Inbox,
  LoaderCircle,
  Pencil,
  Plus,
  RadioTower,
  RefreshCw,
  Rss,
  Search,
  Settings2,
  Sparkles,
  Zap,
} from 'lucide-vue-next'

import {
  activateInsightSource,
  createInsightSource,
  listInsightItems,
  listInsightSources,
  listInsightSyncRuns,
  pauseInsightSource,
  syncInsightSource,
  updateInsightSource,
} from '@/api/insights'
import { ApiError } from '@/api/client'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type {
  CreateInsightSourceRequest,
  InsightItem,
  InsightSource,
  InsightSourceType,
  InsightSyncRun,
  InsightSyncStatus,
  UpdateInsightSourceRequest,
} from '@/types/insights'
import { parseValidDate, safeHttpsUrl } from '@/utils/safeValues'

interface SourceFormState {
  name: string
  sourceType: InsightSourceType
  feedUrl: string
  githubRepository: string
  syncIntervalMinutes: number
}

const appStore = useAppStore()
const sources = ref<InsightSource[]>()
const items = ref<InsightItem[]>()
const runs = ref<InsightSyncRun[]>()
const selectedSourceId = ref('')
const feedSourceId = ref('')
const selectedItemId = ref('')
const keyword = ref('')
const sourceFormOpen = ref(false)
const editingSourceId = ref('')
const formBusy = ref(false)
const busySourceId = ref('')
const loadingSources = ref(true)
const loadingItems = ref(true)
const loadingRuns = ref(false)
const sourceError = ref<ApiError>()
const itemError = ref<ApiError>()
const runError = ref<ApiError>()
const formError = ref('')
let sourceAbortController: AbortController | undefined
let itemAbortController: AbortController | undefined
let runAbortController: AbortController | undefined

const form = reactive<SourceFormState>({
  name: '',
  sourceType: 'RSS_ATOM',
  feedUrl: '',
  githubRepository: '',
  syncIntervalMinutes: 360,
})

const selectedSource = computed(() => sources.value?.find((source) => source.id === selectedSourceId.value))
const selectedItem = computed(() => items.value?.find((item) => item.id === selectedItemId.value))
const activeSourceCount = computed(() => sources.value?.filter((source) => source.status === 'ACTIVE').length ?? 0)
const syncedSourceCount = computed(() => sources.value?.filter((source) => source.lastSyncAt).length ?? 0)
const updatedTodayCount = computed(() => {
  const today = new Date()
  return items.value?.filter((item) => {
    const publishedAt = parseValidDate(item.publishedAt)
    return Boolean(
      publishedAt &&
      publishedAt.getFullYear() === today.getFullYear() &&
      publishedAt.getMonth() === today.getMonth() &&
      publishedAt.getDate() === today.getDate(),
    )
  }).length ?? 0
})
const visibleItems = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase()
  return (items.value ?? []).filter((item) => {
    if (!normalizedKeyword) return true
    return [item.title, item.summary, item.contentText, item.author, item.sourceName]
      .filter(Boolean)
      .some((value) => value!.toLowerCase().includes(normalizedKeyword))
  })
})
const editingSource = computed(() => sources.value?.find((source) => source.id === editingSourceId.value))
const isGitHubSource = computed(() => form.sourceType !== 'RSS_ATOM')

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function sourceTypeLabel(type: InsightSourceType) {
  if (type === 'RSS_ATOM') return 'RSS / Atom'
  if (type === 'GITHUB_RELEASES') return 'GitHub Releases'
  return 'GitHub Issues'
}

function sourceTypeIcon(type: InsightSourceType): Component {
  return type === 'RSS_ATOM' ? Rss : Github
}

function sourceTypeTone(type: InsightSourceType) {
  return type === 'RSS_ATOM' ? 'bg-amber-soft text-amber-strong' : 'bg-blue-soft text-blue-strong'
}

function sourceTarget(source: InsightSource) {
  if (source.sourceType === 'RSS_ATOM') return source.feedUrl || '尚未配置 Feed 地址'
  return source.githubRepository || '尚未配置仓库'
}

function syncStatusLabel(status: InsightSyncStatus) {
  const labels: Record<InsightSyncStatus, string> = {
    QUEUED: '排队中',
    RUNNING: '同步中',
    SUCCEEDED: '已完成',
    FAILED: '失败',
    CANCELLED: '已取消',
    NOT_MODIFIED: '无变化',
  }
  return labels[status]
}

function syncStatusTone(status: InsightSyncStatus) {
  if (status === 'SUCCEEDED' || status === 'NOT_MODIFIED') return 'green' as const
  if (status === 'FAILED') return 'rose' as const
  if (status === 'RUNNING' || status === 'QUEUED') return 'blue' as const
  return 'neutral' as const
}

function syncStatusIcon(status: InsightSyncStatus): Component {
  if (status === 'SUCCEEDED' || status === 'NOT_MODIFIED') return CheckCircle2
  if (status === 'FAILED') return CircleAlert
  if (status === 'RUNNING' || status === 'QUEUED') return LoaderCircle
  return CirclePause
}

function formatDateTime(value?: string) {
  if (!value) return '尚未发生'
  const date = parseValidDate(value)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatLongDate(value?: string) {
  if (!value) return '暂无发布日期'
  const date = parseValidDate(value)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function resetForm() {
  form.name = ''
  form.sourceType = 'RSS_ATOM'
  form.feedUrl = ''
  form.githubRepository = ''
  form.syncIntervalMinutes = 360
  formError.value = ''
}

function openCreateForm() {
  editingSourceId.value = ''
  resetForm()
  sourceFormOpen.value = true
}

function openEditForm(source: InsightSource) {
  editingSourceId.value = source.id
  form.name = source.name
  form.sourceType = source.sourceType
  form.feedUrl = source.feedUrl ?? ''
  form.githubRepository = source.githubRepository ?? ''
  form.syncIntervalMinutes = source.syncIntervalMinutes
  formError.value = ''
  sourceFormOpen.value = true
}

function closeForm() {
  sourceFormOpen.value = false
  editingSourceId.value = ''
  resetForm()
}

function upsertSource(source: InsightSource) {
  if (!sources.value) {
    sources.value = [source]
    return
  }
  const index = sources.value.findIndex((current) => current.id === source.id)
  if (index >= 0) sources.value.splice(index, 1, source)
  else sources.value.unshift(source)
}

function upsertRun(run: InsightSyncRun) {
  if (!runs.value) {
    runs.value = [run]
    return
  }
  const index = runs.value.findIndex((current) => current.id === run.id)
  if (index >= 0) runs.value.splice(index, 1, run)
  else runs.value.unshift(run)
}

async function loadSources() {
  sourceAbortController?.abort()
  const controller = new AbortController()
  sourceAbortController = controller
  loadingSources.value = true
  sourceError.value = undefined
  try {
    const rows = await listInsightSources(controller.signal)
    if (sourceAbortController !== controller) return
    sources.value = rows
    const stillSelected = rows.some((source) => source.id === selectedSourceId.value)
    selectedSourceId.value = stillSelected ? selectedSourceId.value : rows[0]?.id ?? ''
    if (!feedSourceId.value || !rows.some((source) => source.id === feedSourceId.value)) {
      feedSourceId.value = ''
    }
  } catch (caught) {
    if (sourceAbortController !== controller || controller.signal.aborted) return
    sourceError.value = toApiError(caught, '加载资讯来源时发生未知错误')
  } finally {
    if (sourceAbortController === controller) {
      sourceAbortController = undefined
      loadingSources.value = false
    }
  }
}

async function loadItems() {
  itemAbortController?.abort()
  const controller = new AbortController()
  itemAbortController = controller
  loadingItems.value = true
  itemError.value = undefined
  try {
    const rows = await listInsightItems(
      {
        sourceId: feedSourceId.value || undefined,
        limit: 50,
      },
      controller.signal,
    )
    if (itemAbortController !== controller) return
    items.value = rows
    if (!rows.some((item) => item.id === selectedItemId.value)) {
      selectedItemId.value = rows[0]?.id ?? ''
    }
  } catch (caught) {
    if (itemAbortController !== controller || controller.signal.aborted) return
    itemError.value = toApiError(caught, '加载资讯条目时发生未知错误')
  } finally {
    if (itemAbortController === controller) {
      itemAbortController = undefined
      loadingItems.value = false
    }
  }
}

async function loadRuns(sourceId = selectedSourceId.value) {
  runAbortController?.abort()
  if (!sourceId) {
    runAbortController = undefined
    runs.value = []
    runError.value = undefined
    loadingRuns.value = false
    return
  }
  const controller = new AbortController()
  runAbortController = controller
  loadingRuns.value = true
  runError.value = undefined
  try {
    const rows = await listInsightSyncRuns(sourceId, controller.signal)
    if (runAbortController !== controller) return
    runs.value = rows
  } catch (caught) {
    if (runAbortController !== controller || controller.signal.aborted) return
    runError.value = toApiError(caught, '加载同步历史时发生未知错误')
  } finally {
    if (runAbortController === controller) {
      runAbortController = undefined
      loadingRuns.value = false
    }
  }
}

async function loadInsightCenter() {
  await loadSources()
  await Promise.all([loadItems(), loadRuns()])
}

async function refreshAll() {
  await Promise.all([loadSources(), loadItems(), loadRuns()])
}

async function selectSource(source: InsightSource) {
  selectedSourceId.value = source.id
  selectedItemId.value = ''
  await loadRuns(source.id)
}

async function submitSource() {
  const name = form.name.trim()
  const feedUrl = form.feedUrl.trim()
  const githubRepository = form.githubRepository.trim()
  if (!name) {
    formError.value = '来源名称不能为空'
    return
  }
  if (form.sourceType === 'RSS_ATOM' && !feedUrl) {
    formError.value = 'RSS / Atom 来源需要填写 Feed 地址'
    return
  }
  if (form.sourceType !== 'RSS_ATOM' && !githubRepository) {
    formError.value = 'GitHub 来源需要填写 owner/repository'
    return
  }
  if (!Number.isInteger(form.syncIntervalMinutes) || form.syncIntervalMinutes < 15 || form.syncIntervalMinutes > 10080) {
    formError.value = '同步间隔需要在 15 到 10080 分钟之间'
    return
  }

  const payload: CreateInsightSourceRequest = {
    name,
    sourceType: form.sourceType,
    feedUrl: form.sourceType === 'RSS_ATOM' ? feedUrl : undefined,
    githubRepository: form.sourceType === 'RSS_ATOM' ? undefined : githubRepository,
    syncIntervalMinutes: form.syncIntervalMinutes,
  }

  formBusy.value = true
  formError.value = ''
  try {
    let saved: InsightSource
    if (editingSource.value) {
      const updatePayload: UpdateInsightSourceRequest = {
        ...payload,
        expectedVersion: editingSource.value.version,
      }
      saved = await updateInsightSource(editingSource.value.id, updatePayload)
      appStore.showToast('资讯来源已更新')
    } else {
      saved = await createInsightSource(payload)
      appStore.showToast('资讯来源已添加')
    }
    upsertSource(saved)
    selectedSourceId.value = saved.id
    closeForm()
    await loadRuns(saved.id)
  } catch (caught) {
    formError.value = toApiError(caught, editingSource.value ? '更新资讯来源没有完成' : '添加资讯来源没有完成').message
  } finally {
    formBusy.value = false
  }
}

async function toggleSource(source: InsightSource) {
  busySourceId.value = source.id
  try {
    const updated =
      source.status === 'ACTIVE'
        ? await pauseInsightSource(source.id, source.version)
        : await activateInsightSource(source.id, source.version)
    upsertSource(updated)
    appStore.showToast(updated.status === 'ACTIVE' ? '资讯来源已启用' : '资讯来源已暂停')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '更新资讯来源状态没有完成').message)
  } finally {
    busySourceId.value = ''
  }
}

async function syncSource(source: InsightSource) {
  busySourceId.value = source.id
  selectedSourceId.value = source.id
  try {
    const run = await syncInsightSource(source.id)
    upsertRun(run)
    appStore.showToast('已提交资讯同步')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '资讯同步没有提交').message)
  } finally {
    busySourceId.value = ''
  }
}

onMounted(loadInsightCenter)
onBeforeUnmount(() => {
  sourceAbortController?.abort()
  itemAbortController?.abort()
  runAbortController?.abort()
})
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="资讯雷达" description="把受控的 RSS、Atom 与 GitHub 只读来源汇总到一个可筛选、可追踪的信号流。">
      <template #actions>
        <AppBadge tone="blue">只读同步 · 来源白名单</AppBadge>
        <AppButton variant="icon" aria-label="刷新资讯中心" title="刷新资讯中心" :disabled="loadingSources || loadingItems" @click="refreshAll">
          <RefreshCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-2 border-y border-border py-3 sm:grid-cols-4">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">来源</span>
        <strong class="mt-1 block text-xl">{{ sources?.length ?? 0 }}</strong>
        <small class="mt-1 block text-[11px] text-muted-foreground">{{ activeSourceCount }} 个正在同步</small>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">已接入</span>
        <strong class="mt-1 block text-xl">{{ syncedSourceCount }}</strong>
        <small class="mt-1 block text-[11px] text-muted-foreground">至少完成过一次同步</small>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">当前条目</span>
        <strong class="mt-1 block text-xl">{{ items?.length ?? 0 }}</strong>
        <small class="mt-1 block text-[11px] text-muted-foreground">最近 50 条</small>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">今日新增</span>
        <strong class="mt-1 block text-xl">{{ updatedTodayCount }}</strong>
        <small class="mt-1 block text-[11px] text-muted-foreground">以来源发布日期计算</small>
      </div>
    </section>

    <div
      v-if="sourceError && sources"
      class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
      role="status"
    >
      <CircleAlert :size="15" class="mt-0.5 shrink-0" />
      <span>{{ sourceError.message }}</span>
    </div>

    <PageSkeleton v-if="loadingSources && !sources" />
    <PageError
      v-else-if="sourceError && !sources"
      :message="sourceError.message"
      :trace-id="sourceError.traceId"
      title="暂时无法加载资讯来源"
      @retry="loadInsightCenter"
    />
    <div v-else class="grid gap-7 xl:grid-cols-[255px_minmax(0,1fr)_350px]">
      <aside class="min-w-0 space-y-5">
        <section>
          <div class="flex items-center justify-between border-b border-border pb-3">
            <div class="flex items-center gap-2">
              <RadioTower :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">我的来源</h2>
              <AppBadge v-if="sources" tone="neutral">{{ sources.length }}</AppBadge>
            </div>
            <AppButton variant="icon" aria-label="添加资讯来源" title="添加资讯来源" @click="openCreateForm">
              <Plus :size="16" />
            </AppButton>
          </div>

          <div v-if="sources?.length" class="mt-3 grid gap-1.5">
            <article
              v-for="source in sources"
              :key="source.id"
              class="rounded-md border transition-colors"
              :class="selectedSourceId === source.id ? 'border-primary/45 bg-primary-soft/35' : 'border-transparent hover:border-border hover:bg-muted/50'"
            >
              <button
                class="flex w-full items-start gap-2.5 p-2.5 text-left"
                type="button"
                :aria-pressed="selectedSourceId === source.id"
                @click="selectSource(source)"
              >
                <span class="grid size-8 shrink-0 place-items-center rounded-md" :class="sourceTypeTone(source.sourceType)">
                  <component :is="sourceTypeIcon(source.sourceType)" :size="16" />
                </span>
                <span class="min-w-0 flex-1">
                  <strong class="block truncate text-xs font-bold text-ink">{{ source.name }}</strong>
                  <small class="mt-1 block truncate text-[10px] text-muted-foreground">{{ sourceTypeLabel(source.sourceType) }}</small>
                  <small class="mt-1 block truncate text-[10px] text-muted-foreground">{{ sourceTarget(source) }}</small>
                </span>
                <span class="mt-0.5 size-2 shrink-0 rounded-full" :class="source.status === 'ACTIVE' ? 'bg-primary' : 'bg-border'" />
              </button>
              <div class="flex items-center justify-between border-t border-current/10 px-2.5 py-1.5">
                <span class="truncate text-[10px] text-muted-foreground">上次 {{ formatDateTime(source.lastSyncAt) }}</span>
                <span class="flex shrink-0 items-center gap-0.5">
                  <AppButton variant="icon" aria-label="编辑来源" title="编辑来源" :disabled="busySourceId === source.id" @click="openEditForm(source)">
                    <Pencil :size="13" />
                  </AppButton>
                  <AppButton variant="icon" aria-label="立即同步" title="立即同步" :disabled="source.status !== 'ACTIVE' || busySourceId === source.id" @click="syncSource(source)">
                    <Zap :size="13" />
                  </AppButton>
                </span>
              </div>
            </article>
          </div>
          <DomainEmptyState
            v-else-if="sources"
            :icon="Globe2"
            title="还没有资讯来源"
            description="先添加一个 RSS、Atom 或 GitHub 来源，资讯雷达才会有信号。"
          >
            <template #action>
              <AppButton variant="primary" size="sm" @click="openCreateForm">
                <Plus :size="14" />
                添加来源
              </AppButton>
            </template>
          </DomainEmptyState>
        </section>

        <AppCard class="overflow-hidden">
          <div class="border-b border-border bg-muted/35 p-4">
            <div class="flex items-center gap-2 text-sm font-bold text-ink">
              <Settings2 :size="16" class="text-primary-strong" />
              {{ editingSourceId ? '编辑来源' : '添加来源' }}
            </div>
            <p class="mt-1 text-[11px] leading-5 text-muted-foreground">仅保存地址与同步策略，真正访问由后端白名单控制。</p>
          </div>
          <form class="grid gap-3 p-4" @submit.prevent="submitSource">
            <label class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">来源名称</span>
              <input v-model="form.name" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="例如：InfoQ 中文" />
            </label>
            <label class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">来源类型</span>
              <select v-model="form.sourceType" class="h-9 rounded-md border border-input bg-background px-2.5 text-sm outline-none">
                <option value="RSS_ATOM">RSS / Atom</option>
                <option value="GITHUB_RELEASES">GitHub Releases</option>
                <option value="GITHUB_ISSUES">GitHub Issues</option>
              </select>
            </label>
            <label v-if="!isGitHubSource" class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">Feed 地址</span>
              <input v-model="form.feedUrl" type="url" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="https://example.com/feed.xml" />
            </label>
            <label v-else class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">GitHub 仓库</span>
              <input v-model="form.githubRepository" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="owner/repository" />
            </label>
            <label class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">同步间隔（分钟）</span>
              <input v-model.number="form.syncIntervalMinutes" type="number" min="15" max="10080" step="15" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            </label>
            <p v-if="formError" class="rounded-md border border-rose-200 bg-rose-soft px-3 py-2 text-xs leading-5 text-rose-strong" role="alert">{{ formError }}</p>
            <div class="flex gap-2">
              <AppButton class="flex-1" variant="primary" type="submit" :disabled="formBusy">
                <LoaderCircle v-if="formBusy" :size="14" class="animate-spin" />
                <Plus v-else :size="14" />
                {{ editingSourceId ? '保存修改' : '添加来源' }}
              </AppButton>
              <AppButton v-if="sourceFormOpen" variant="ghost" type="button" @click="closeForm">取消</AppButton>
            </div>
          </form>
        </AppCard>
      </aside>

      <main class="min-w-0 space-y-5">
        <section class="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div class="flex items-center gap-2">
              <Sparkles :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">信号流</h2>
              <AppBadge v-if="items" tone="neutral">{{ visibleItems.length }}</AppBadge>
            </div>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">按来源和关键词快速收窄，点击条目查看完整摘要与原文。</p>
          </div>
          <div class="flex flex-col gap-2 sm:flex-row">
            <label class="relative min-w-0 sm:w-52">
              <span class="sr-only">搜索资讯</span>
              <Search class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" :size="15" />
              <input v-model="keyword" class="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs outline-none" placeholder="搜索标题、摘要、作者" />
            </label>
            <label>
              <span class="sr-only">按来源筛选</span>
              <select v-model="feedSourceId" class="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs outline-none sm:w-40" @change="loadItems">
                <option value="">全部来源</option>
                <option v-for="source in sources ?? []" :key="source.id" :value="source.id">{{ source.name }}</option>
              </select>
            </label>
            <AppButton variant="icon" aria-label="刷新资讯列表" title="刷新资讯列表" :disabled="loadingItems" @click="loadItems">
              <RefreshCw :size="15" />
            </AppButton>
          </div>
        </section>

        <div
          v-if="itemError && items"
          class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
          role="status"
        >
          <CircleAlert :size="15" class="mt-0.5 shrink-0" />
          <span>{{ itemError.message }}</span>
        </div>

        <div v-if="loadingItems && !items" class="grid gap-3" aria-label="正在加载资讯">
          <div v-for="index in 5" :key="index" class="h-28 animate-pulse rounded-lg bg-muted" />
        </div>
        <PageError
          v-else-if="itemError && !items"
          :message="itemError.message"
          :trace-id="itemError.traceId"
          title="暂时无法加载资讯"
          @retry="loadItems"
        />
        <AppCard v-else-if="visibleItems.length" class="overflow-hidden">
          <div class="divide-y divide-border">
            <article v-for="item in visibleItems" :key="item.id" class="group flex gap-3 p-4 transition-colors hover:bg-muted/35 sm:p-5">
              <button class="min-w-0 flex-1 text-left" type="button" @click="selectedItemId = item.id">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="grid size-7 shrink-0 place-items-center rounded-md" :class="sourceTypeTone(item.sourceType)">
                    <component :is="sourceTypeIcon(item.sourceType)" :size="14" />
                  </span>
                  <span class="text-[11px] font-semibold text-primary-strong">{{ item.sourceName }}</span>
                  <span class="text-[11px] text-muted-foreground">{{ formatDateTime(item.publishedAt) }}</span>
                </div>
                <h3 class="mt-2 line-clamp-2 text-sm font-bold leading-5 text-ink group-hover:text-primary-strong">{{ item.title }}</h3>
                <p class="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{{ item.summary || item.contentText || '该条目暂未提供摘要。' }}</p>
                <p class="mt-2 text-[11px] text-muted-foreground">{{ item.author ? `作者 ${item.author}` : '来源未提供作者' }}</p>
              </button>
              <a
                v-if="safeHttpsUrl(item.canonicalUrl)"
                class="mt-1 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-primary-soft hover:text-primary-strong"
                :href="safeHttpsUrl(item.canonicalUrl)"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="打开原文"
                title="打开原文"
                @click.stop
              >
                <ExternalLink :size="15" />
              </a>
            </article>
          </div>
        </AppCard>
        <AppCard v-else-if="items" class="p-5">
          <DomainEmptyState
            :icon="Inbox"
            :title="keyword || feedSourceId ? '没有匹配的资讯' : '资讯流还是空的'"
            :description="keyword || feedSourceId ? '换一个关键词或来源筛选条件再试。' : '添加来源并完成第一次同步后，新的信号会出现在这里。'"
          />
        </AppCard>
      </main>

      <aside class="min-w-0 space-y-5">
        <AppCard class="overflow-hidden">
          <div class="border-b border-border bg-primary-soft/55 p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-2 text-sm font-bold text-primary-strong">
                <Globe2 :size="16" />
                条目详情
              </div>
              <a
                v-if="selectedItem && safeHttpsUrl(selectedItem.canonicalUrl)"
                class="text-primary-strong transition-colors hover:text-primary"
                :href="safeHttpsUrl(selectedItem.canonicalUrl)"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="打开条目原文"
                title="打开条目原文"
              >
                <ExternalLink :size="15" />
              </a>
            </div>
          </div>
          <div v-if="selectedItem" class="p-4">
            <div class="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span class="font-semibold text-primary-strong">{{ selectedItem.sourceName }}</span>
              <span>·</span>
              <span>{{ formatLongDate(selectedItem.publishedAt) }}</span>
            </div>
            <h2 class="mt-3 text-base font-bold leading-6 text-ink">{{ selectedItem.title }}</h2>
            <p v-if="selectedItem.author" class="mt-2 text-xs text-muted-foreground">作者：{{ selectedItem.author }}</p>
            <div class="mt-4 space-y-3 text-sm leading-6 text-foreground">
              <p v-if="selectedItem.summary">{{ selectedItem.summary }}</p>
              <p v-if="selectedItem.contentText" class="whitespace-pre-line text-muted-foreground">{{ selectedItem.contentText }}</p>
            </div>
            <div class="mt-5 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
              <span>首次发现 {{ formatDateTime(selectedItem.firstSeenAt) }}</span>
              <span>版本 {{ selectedItem.version }}</span>
            </div>
          </div>
          <DomainEmptyState v-else :icon="Sparkles" title="选择一条资讯" description="从中间信号流选择条目，这里会展示摘要、作者和来源信息。" />
        </AppCard>

        <AppCard class="overflow-hidden">
          <div class="flex items-center justify-between border-b border-border p-4">
            <div class="flex items-center gap-2 text-sm font-bold text-ink">
              <History :size="16" class="text-primary-strong" />
              同步历史
            </div>
            <AppButton variant="icon" aria-label="刷新同步历史" title="刷新同步历史" :disabled="loadingRuns || !selectedSourceId" @click="loadRuns()">
              <RefreshCw :size="14" />
            </AppButton>
          </div>
          <div class="border-b border-border bg-muted/25 px-4 py-3">
            <p class="truncate text-xs font-semibold text-ink">{{ selectedSource?.name || '未选择来源' }}</p>
            <p v-if="selectedSource" class="mt-1 truncate text-[11px] text-muted-foreground">{{ sourceTarget(selectedSource) }}</p>
          </div>
          <div v-if="loadingRuns && !runs" class="grid gap-2 p-4" aria-label="正在加载同步历史">
            <div v-for="index in 3" :key="index" class="h-16 animate-pulse rounded-md bg-muted" />
          </div>
          <div v-else-if="runError" class="p-4">
            <div class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong" role="status">
              <CircleAlert :size="15" class="mt-0.5 shrink-0" />
              <span>{{ runError.message }}</span>
            </div>
            <AppButton class="mt-3" size="sm" @click="loadRuns()">重试</AppButton>
          </div>
          <DomainEmptyState
            v-else-if="runs && !runs.length"
            :icon="History"
            title="还没有同步记录"
            description="点击来源旁的闪电按钮，提交第一次只读同步。"
          />
          <div v-else-if="runs" class="divide-y divide-border">
            <article v-for="run in runs.slice(0, 6)" :key="run.id" class="p-4">
              <div class="flex items-start gap-2.5">
                <span class="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                  <component :is="syncStatusIcon(run.status)" :size="14" :class="run.status === 'RUNNING' ? 'animate-spin' : ''" />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <AppBadge :tone="syncStatusTone(run.status)">{{ syncStatusLabel(run.status) }}</AppBadge>
                    <span class="text-[10px] text-muted-foreground">{{ formatDateTime(run.requestedAt) }}</span>
                  </div>
                  <p class="mt-2 text-[11px] leading-5 text-muted-foreground">
                    {{ run.triggerType === 'MANUAL' ? '手动触发' : '定时触发' }} · 抓取 {{ run.fetchedCount }} · 新增 {{ run.createdCount }} · 更新 {{ run.updatedCount }}
                  </p>
                  <p v-if="run.errorMessage" class="mt-1 text-[11px] leading-5 text-rose-strong">{{ run.errorMessage }}</p>
                </div>
              </div>
            </article>
          </div>
        </AppCard>

        <div class="flex items-start gap-2.5 border-t border-border pt-4 text-[11px] leading-5 text-muted-foreground">
          <Clock3 :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
          <p>来源访问、重定向、体积与网络地址校验由后端执行。前端只负责配置与展示，不绕过白名单。</p>
        </div>
      </aside>
    </div>

    <div class="flex items-start gap-2.5 border-t border-border pt-5">
      <Activity :size="16" class="mt-0.5 shrink-0 text-primary-strong" />
      <p class="text-xs leading-5 text-muted-foreground">
        资讯中心只保存可追踪的来源与条目，不自动执行外部写入；后续可在个人知识库中对精选条目建立索引。
      </p>
    </div>
  </div>
</template>
