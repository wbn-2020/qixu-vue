<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Activity, BrainCircuit, CheckCircle2, Clock3, Inbox, RotateCw } from 'lucide-vue-next'

import { getAnalyticsSummary } from '@/api/analytics'
import { ApiError, isAbortError } from '@/api/client'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import type { AnalyticsSummary } from '@/types/analytics'

const range = ref<7 | 30 | 90>(30)
const analytics = ref<AnalyticsSummary>()
const loading = ref(true)
const error = ref<ApiError>()
let abortController: AbortController | undefined

const metricMap = computed(() =>
  Object.fromEntries((analytics.value?.metrics ?? []).map((metric) => [metric.metricKey, metric.points])),
)

const chartPoints = computed(() => {
  const taskPoints = metricMap.value.TASK_COMPLETED ?? []
  const max = Math.max(1, ...taskPoints.map((point) => Number(point.value)))
  return taskPoints.map((point) => ({
    ...point,
    height: Math.max(8, Math.round((Number(point.value) / max) * 100)),
  }))
})

const focusHours = computed(() => ((analytics.value?.summary.focusSeconds ?? 0) / 3600).toFixed(1))

async function loadAnalytics() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const requestedRange = range.value
  loading.value = true
  error.value = undefined
  try {
    const nextAnalytics = await getAnalyticsSummary(requestedRange, controller.signal)
    if (abortController !== controller) return
    analytics.value = nextAnalytics
  } catch (caught) {
    if (abortController !== controller || controller.signal.aborted || isAbortError(caught)) return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载数据大屏时发生未知错误')
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

function selectRange(value: 7 | 30 | 90) {
  range.value = value
  loadAnalytics()
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(
    new Date(`${value}T12:00:00`),
  )
}

onMounted(loadAnalytics)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="数据大屏" description="把任务、专注、整理与复盘放到同一条时间线上观察。">
      <template #actions>
        <div class="inline-flex rounded-md border border-border bg-background p-0.5">
          <button
            v-for="option in ([7, 30, 90] as const)"
            :key="option"
            class="h-8 rounded px-3 text-xs font-bold transition-colors"
            :class="range === option ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted'"
            @click="selectRange(option)"
          >
            {{ option }} 天
          </button>
        </div>
        <AppButton variant="icon" aria-label="刷新数据" title="刷新数据" :disabled="loading" @click="loadAnalytics">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !analytics" />
    <PageError
      v-else-if="error && !analytics"
      :message="error.message"
      :trace-id="error.traceId"
      @retry="loadAnalytics"
    />
    <template v-else-if="analytics">
      <section class="grid grid-cols-2 border-y border-border py-3 lg:grid-cols-4">
        <div class="border-r border-border px-3 first:pl-0 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><CheckCircle2 :size="14" />完成任务</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ analytics.summary.completedTasks }}</strong>
        </div>
        <div class="border-r border-border px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 :size="14" />有效专注</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ focusHours }}<small class="ml-1 text-xs">小时</small></strong>
        </div>
        <div class="border-r border-border px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><Inbox :size="14" />已整理输入</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ analytics.summary.processedInboxItems }}</strong>
        </div>
        <div class="px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><BrainCircuit :size="14" />完成复盘</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ analytics.summary.completedReviews }}</strong>
        </div>
      </section>

      <div class="grid gap-7 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,.65fr)]">
        <AppCard class="p-5 sm:p-6">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2 class="text-base font-bold text-ink">任务完成趋势</h2>
              <p class="mt-1 text-xs text-muted-foreground">{{ analytics.from }} 至 {{ analytics.to }}</p>
            </div>
            <span class="rounded-full bg-primary-soft px-2 py-1 text-xs font-bold text-primary-strong">
              {{ analytics.timezone }}
            </span>
          </div>
          <div v-if="chartPoints.length" class="mt-7 flex h-56 items-end gap-1.5 border-b border-border px-1 pb-2">
            <div
              v-for="point in chartPoints"
              :key="point.date"
              class="group relative flex min-w-0 flex-1 items-end justify-center"
              :title="`${point.date}：${point.value}`"
            >
              <span
                class="w-full max-w-5 rounded-sm bg-primary/75 transition-colors group-hover:bg-primary"
                :style="{ height: `${point.height}%` }"
              />
            </div>
          </div>
          <div v-else class="grid h-56 place-items-center text-sm text-muted-foreground">
            当前时间范围还没有任务完成记录。
          </div>
          <div v-if="chartPoints.length" class="mt-3 flex justify-between text-[11px] text-muted-foreground">
            <span>{{ formatDate(chartPoints[0].date) }}</span>
            <span>{{ formatDate(chartPoints[chartPoints.length - 1].date) }}</span>
          </div>
        </AppCard>

        <section class="space-y-3">
          <div class="flex items-center gap-2 border-b border-border pb-3">
            <Activity :size="17" class="text-primary-strong" />
            <h2 class="text-base font-bold">节奏观察</h2>
          </div>
          <AppCard v-for="metric in analytics.metrics" :key="metric.metricKey" class="p-4">
            <div class="flex items-center justify-between gap-3">
              <strong class="text-sm text-ink">{{ statusLabel(metric.metricKey) }}</strong>
              <span class="text-xs text-muted-foreground">{{ metric.points.length }} 个数据点</span>
            </div>
            <div class="mt-3 flex h-7 items-end gap-1">
              <span
                v-for="point in metric.points.slice(-18)"
                :key="point.date"
                class="min-w-0 flex-1 rounded-sm bg-blue-strong/45"
                :style="{ height: `${Math.max(4, Math.min(28, Number(point.value) * 3 + 4))}px` }"
              />
            </div>
          </AppCard>
          <AppCard v-if="!analytics.metrics.length" class="p-5 text-sm text-muted-foreground">
            指标会随着任务、专注和复盘记录逐步积累。
          </AppCard>
        </section>
      </div>
    </template>
  </div>
</template>
