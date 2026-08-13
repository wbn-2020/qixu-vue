<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, RotateCw, Save } from 'lucide-vue-next'

import { ApiError, isAbortError } from '@/api/client'
import { getDailyReview, saveDailyReview } from '@/api/reviews'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { DailyReview } from '@/types/reviews'

const appStore = useAppStore()
const route = useRoute()
const selectedDate = ref(initialDate())
const review = ref<DailyReview | null>()
const loading = ref(true)
const error = ref<ApiError>()
const saveBusy = ref(false)
const missing = ref(false)
const highlights = ref('')
const blockers = ref('')
const energy = ref<number>()
const tomorrowFocus = ref('')
let abortController: AbortController | undefined

const dateLabel = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date(`${selectedDate.value}T12:00:00`)),
)

function toDateInput(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function initialDate() {
  const queryDate = typeof route.query.date === 'string' ? route.query.date : ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
    const parsed = new Date(`${queryDate}T12:00:00`)
    if (!Number.isNaN(parsed.getTime()) && toDateInput(parsed) === queryDate) {
      return queryDate
    }
  }
  return toDateInput(new Date())
}

function shiftDate(days: number) {
  const date = new Date(`${selectedDate.value}T12:00:00`)
  date.setDate(date.getDate() + days)
  selectedDate.value = toDateInput(date)
  loadReview()
}

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function fillForm(value: DailyReview | null) {
  highlights.value = value?.mainOutput ?? ''
  blockers.value = value?.blocker ?? ''
  energy.value = value?.energyLevel
  tomorrowFocus.value = value?.tomorrowFocus ?? ''
}

async function loadReview() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const requestedDate = selectedDate.value
  loading.value = true
  error.value = undefined
  missing.value = false
  try {
    const nextReview = await getDailyReview(requestedDate, controller.signal)
    if (abortController !== controller) return
    review.value = nextReview
    missing.value = !nextReview
    fillForm(nextReview)
  } catch (caught) {
    if (abortController !== controller || controller.signal.aborted || isAbortError(caught)) return
    const apiError = toApiError(caught, '加载每日复盘时发生未知错误')
    if (apiError.status === 404) {
      review.value = null
      missing.value = true
      fillForm(null)
    } else {
      error.value = apiError
    }
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

async function save(status: 'DRAFT' | 'COMPLETED') {
  if (status === 'COMPLETED' && !highlights.value.trim() && !tomorrowFocus.value.trim()) {
    appStore.showToast('至少记录一项产出或明日重点')
    return
  }

  saveBusy.value = true
  try {
    review.value = await saveDailyReview(selectedDate.value, {
      mainOutput: highlights.value.trim(),
      blocker: blockers.value.trim(),
      energyLevel: energy.value,
      tomorrowFocus: tomorrowFocus.value.trim(),
      expectedVersion: review.value?.version,
    })
    missing.value = false
    appStore.showToast(status === 'COMPLETED' ? '今日复盘已完成' : '复盘草稿已保存')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '保存复盘没有完成').message)
  } finally {
    saveBusy.value = false
  }
}

onMounted(loadReview)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="每日复盘" description="记录今天真正发生了什么，把经验和明天的第一步留下来。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新每日复盘" title="刷新每日复盘" :disabled="loading" @click="loadReview">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="flex flex-col justify-between gap-4 border-y border-border py-3 sm:flex-row sm:items-center">
      <div class="flex items-center gap-2">
        <AppButton variant="icon" aria-label="前一天" title="前一天" @click="shiftDate(-1)">
          <ChevronLeft :size="16" />
        </AppButton>
        <label class="sr-only" for="review-date">选择复盘日期</label>
        <input id="review-date" v-model="selectedDate" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none" @change="loadReview" />
        <AppButton variant="icon" aria-label="后一天" title="后一天" @click="shiftDate(1)">
          <ChevronRight :size="16" />
        </AppButton>
      </div>
      <div class="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        {{ dateLabel }}
        <AppBadge v-if="review" :tone="review.status === 'COMPLETED' ? 'green' : 'amber'">
          {{ review.status === 'COMPLETED' ? '已完成' : '草稿' }}
        </AppBadge>
      </div>
    </section>

    <PageSkeleton v-if="loading && review === undefined" />
    <PageError v-else-if="error" :message="error.message" :trace-id="error.traceId" @retry="loadReview" />
    <template v-else>
      <AppCard v-if="missing" class="border-primary/25 bg-primary-soft/35">
        <DomainEmptyState :icon="ClipboardCheck" title="这一天还没有复盘记录" description="下面的表单会创建一份新的复盘，保存草稿或直接完成。" />
      </AppCard>

      <form class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]" @submit.prevent="save('COMPLETED')">
        <AppCard class="p-4 sm:p-6">
          <div class="grid gap-5">
            <label class="grid gap-2">
              <span class="text-sm font-bold text-ink">今天完成了什么</span>
              <textarea v-model="highlights" class="min-h-36 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground" placeholder="记录实际产出、完成的节点或值得保留的判断" />
            </label>
            <label class="grid gap-2">
              <span class="text-sm font-bold text-ink">哪里卡住了</span>
              <textarea v-model="blockers" class="min-h-28 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground" placeholder="记录阻塞、分心或需要外部协作的事情" />
            </label>
            <label class="grid gap-2">
              <span class="text-sm font-bold text-ink">明天的第一步</span>
              <textarea v-model="tomorrowFocus" class="min-h-28 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground" placeholder="写下一件明天开始时可以直接执行的事情" />
            </label>
          </div>
        </AppCard>

        <AppCard class="h-fit p-4 sm:p-5">
          <div class="flex items-center gap-2 text-sm font-bold text-ink">
            <ClipboardCheck :size="16" class="text-primary-strong" />
            复盘状态
          </div>
          <label class="mt-5 grid gap-2">
            <span class="text-xs font-semibold text-muted-foreground">今天的精力</span>
            <input v-model.number="energy" type="range" min="1" max="5" step="1" class="accent-primary" />
            <span class="text-xs text-muted-foreground">{{ energy ? `${energy} / 5` : '未记录' }}</span>
          </label>
          <div class="mt-6 grid gap-2">
            <AppButton variant="primary" type="submit" :disabled="saveBusy">
              <Check :size="15" />
              保存并完成
            </AppButton>
            <AppButton type="button" :disabled="saveBusy" @click="save('DRAFT')">
              <Save :size="15" />
              保存草稿
            </AppButton>
          </div>
          <p class="mt-4 text-xs leading-5 text-muted-foreground">保存后仍可继续编辑。完成复盘只会更新当前日期的记录。</p>
        </AppCard>
      </form>
    </template>
  </div>
</template>
