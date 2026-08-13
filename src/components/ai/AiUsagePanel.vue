<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Activity,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock3,
  RefreshCw,
  Sigma,
} from 'lucide-vue-next'

import { getAiUsage } from '@/api/ai'
import { ApiError } from '@/api/client'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import type { AiUsageOverview, AiUsageRecord, AiUsageStatus } from '@/types/ai'
import { parseValidDate } from '@/utils/safeValues'

type UsageFilter = 'ALL' | AiUsageStatus

const overview = ref<AiUsageOverview>()
const loading = ref(true)
const error = ref<ApiError>()
const statusFilter = ref<UsageFilter>('ALL')
let abortController: AbortController | undefined

const filters: Array<{ value: UsageFilter; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'SUCCEEDED', label: '成功' },
  { value: 'FAILED', label: '失败' },
  { value: 'CANCELLED', label: '取消' },
]
const tokenTotal = computed(
  () => (overview.value?.summary.promptTokens ?? 0) + (overview.value?.summary.completionTokens ?? 0),
)
const successRate = computed(() => {
  const summary = overview.value?.summary
  if (!summary?.totalCalls) return 0
  return Math.round((summary.succeededCalls / summary.totalCalls) * 100)
})

function toApiError(caught: unknown) {
  return caught instanceof ApiError
    ? caught
    : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载 AI 调用记录时发生未知错误')
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(value)
}

function formatCost(value: number) {
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  }).format(value)
}

function formatDateTime(value: string) {
  const date = parseValidDate(value)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

function statusMeta(status: AiUsageStatus) {
  if (status === 'SUCCEEDED') return { label: '成功', tone: 'green' as const }
  if (status === 'FAILED') return { label: '失败', tone: 'rose' as const }
  return { label: '已取消', tone: 'neutral' as const }
}

function operationLabel(value: string) {
  const labels: Record<string, string> = {
    KNOWLEDGE_ASK: '知识问答',
    LEARNING_COACH: '学习辅导',
    INTERVIEW_SIMULATION: '模拟面试',
    AUTOMATION_REPORT: '自动化报告',
    UNCLASSIFIED: '未分类调用',
  }
  return labels[value] ?? value
}

function recordTokens(record: AiUsageRecord) {
  return record.promptTokens + record.completionTokens
}

async function loadUsage() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  loading.value = true
  error.value = undefined
  try {
    const nextOverview = await getAiUsage(
      {
        status: statusFilter.value === 'ALL' ? undefined : statusFilter.value,
        limit: 50,
      },
      controller.signal,
    )
    if (abortController !== controller || controller.signal.aborted) return
    overview.value = nextOverview
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    if (abortController !== controller || controller.signal.aborted) return
    error.value = toApiError(caught)
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

function selectFilter(filter: UsageFilter) {
  if (statusFilter.value === filter) return
  statusFilter.value = filter
  loadUsage()
}

onMounted(loadUsage)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <div class="flex items-center gap-2">
          <Activity :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold text-ink">AI 调用观测</h2>
        </div>
        <p class="mt-1 text-xs leading-5 text-muted-foreground">
          汇总当前工作空间的调用结果、Token、延迟与错误码，不记录提示词和回答正文。
        </p>
      </div>
      <AppButton
        variant="icon"
        aria-label="刷新 AI 调用记录"
        title="刷新 AI 调用记录"
        :disabled="loading"
        @click="loadUsage"
      >
        <RefreshCw :size="16" />
      </AppButton>
    </div>

    <div
      v-if="error"
      class="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-soft px-4 py-3 text-sm text-amber-strong"
      role="status"
    >
      <CircleAlert :size="17" class="mt-0.5 shrink-0" />
      <div class="min-w-0 flex-1">
        <p>{{ error.message }}</p>
        <p v-if="error.traceId" class="mt-1 break-all font-mono text-[11px] opacity-75">
          trace {{ error.traceId }}
        </p>
      </div>
    </div>

    <div v-if="loading && !overview" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <span v-for="index in 4" :key="index" class="h-24 animate-pulse rounded-lg bg-muted" />
    </div>
    <div v-else-if="overview" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-lg border border-border bg-card p-4">
        <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Sigma :size="15" class="text-primary-strong" />
          总调用
        </div>
        <div class="mt-2 flex items-end justify-between gap-3">
          <strong class="text-2xl text-ink">{{ formatNumber(overview.summary.totalCalls) }}</strong>
          <span class="text-xs text-muted-foreground">{{ successRate }}% 成功</span>
        </div>
      </div>
      <div class="rounded-lg border border-border bg-card p-4">
        <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <CircleCheck :size="15" class="text-primary-strong" />
          成功 / 失败
        </div>
        <div class="mt-2 flex items-end justify-between gap-3">
          <strong class="text-2xl text-ink">{{ formatNumber(overview.summary.succeededCalls) }}</strong>
          <span class="text-xs text-rose-strong">{{ formatNumber(overview.summary.failedCalls) }} 次失败</span>
        </div>
      </div>
      <div class="rounded-lg border border-border bg-card p-4">
        <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Activity :size="15" class="text-blue-strong" />
          Token
        </div>
        <div class="mt-2 flex items-end justify-between gap-3">
          <strong class="text-2xl text-ink">{{ formatNumber(tokenTotal) }}</strong>
          <span class="text-xs text-muted-foreground">
            {{ formatNumber(overview.summary.promptTokens) }} 输入
          </span>
        </div>
      </div>
      <div class="rounded-lg border border-border bg-card p-4">
        <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Clock3 :size="15" class="text-accent" />
          平均延迟
        </div>
        <div class="mt-2 flex items-end justify-between gap-3">
          <strong class="text-2xl text-ink">{{ formatNumber(overview.summary.averageLatencyMs) }}</strong>
          <span class="text-xs text-muted-foreground">ms</span>
        </div>
      </div>
    </div>

    <AppCard v-if="overview" class="overflow-hidden">
      <div class="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:px-5">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-bold text-ink">最近调用</h3>
            <AppBadge tone="neutral">{{ overview.records.length }}</AppBadge>
          </div>
          <p class="mt-1 text-[11px] text-muted-foreground">
            估算成本 {{ formatCost(overview.summary.estimatedCost) }}，计价单位由后端配置；未配置模型单价时保持为 0。
          </p>
        </div>
        <div class="inline-flex w-fit rounded-md border border-border bg-background p-0.5" aria-label="调用状态筛选">
          <button
            v-for="filter in filters"
            :key="filter.value"
            type="button"
            class="h-7 rounded px-2.5 text-xs font-semibold transition-colors"
            :class="
              statusFilter === filter.value
                ? 'bg-primary text-white'
                : 'text-muted-foreground hover:bg-muted hover:text-ink'
            "
            :aria-pressed="statusFilter === filter.value"
            @click="selectFilter(filter.value)"
          >
            {{ filter.label }}
          </button>
        </div>
      </div>

      <div v-if="overview.records.length" class="overflow-x-auto">
        <table class="min-w-[900px] w-full text-left text-xs">
          <thead class="bg-muted/55 text-[10px] text-muted-foreground">
            <tr>
              <th class="px-4 py-2.5 font-semibold sm:px-5">时间 / 操作</th>
              <th class="px-4 py-2.5 font-semibold">Provider / 模型</th>
              <th class="px-4 py-2.5 font-semibold">关联</th>
              <th class="px-4 py-2.5 font-semibold">Token</th>
              <th class="px-4 py-2.5 font-semibold">延迟</th>
              <th class="px-4 py-2.5 font-semibold">结果</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="record in overview.records" :key="record.id" class="align-top">
              <td class="px-4 py-3 sm:px-5">
                <strong class="block text-xs text-ink">{{ operationLabel(record.operationType) }}</strong>
                <time class="mt-1 block text-[10px] text-muted-foreground" :datetime="record.createdAt">
                  {{ formatDateTime(record.createdAt) }}
                </time>
              </td>
              <td class="px-4 py-3">
                <strong class="block text-xs text-ink">{{ record.provider }}</strong>
                <span class="mt-1 block max-w-52 truncate font-mono text-[10px] text-muted-foreground">
                  {{ record.model }}
                </span>
              </td>
              <td class="px-4 py-3 text-muted-foreground">
                <span v-if="record.referenceType">
                  {{ record.referenceType }}<template v-if="record.referenceId"> #{{ record.referenceId }}</template>
                </span>
                <span v-else>未关联</span>
              </td>
              <td class="px-4 py-3">
                <strong class="text-xs text-ink">{{ formatNumber(recordTokens(record)) }}</strong>
                <span class="mt-1 block text-[10px] text-muted-foreground">
                  {{ formatNumber(record.promptTokens) }} + {{ formatNumber(record.completionTokens) }}
                </span>
              </td>
              <td class="px-4 py-3 font-semibold text-ink">
                {{ record.latencyMs === undefined ? '未记录' : `${formatNumber(record.latencyMs)} ms` }}
              </td>
              <td class="px-4 py-3">
                <AppBadge :tone="statusMeta(record.status).tone">{{ statusMeta(record.status).label }}</AppBadge>
                <span v-if="record.errorCode" class="mt-1 block max-w-44 break-all font-mono text-[10px] text-rose-strong">
                  {{ record.errorCode }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <DomainEmptyState
        v-else
        :icon="statusFilter === 'FAILED' ? CircleX : Activity"
        title="当前筛选下没有调用记录"
        description="产生新的 AI 问答、学习辅导或模拟面试调用后，审计记录会出现在这里。"
      />
    </AppCard>
  </section>
</template>
