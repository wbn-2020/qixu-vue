<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CalendarRange, ChevronLeft, ChevronRight, Clock3, Plus, RotateCw } from 'lucide-vue-next'

import { ApiError, isAbortError } from '@/api/client'
import { createPlannerEvent, listPlannerEvents } from '@/api/planner'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { PlannerEvent, PlannerRange } from '@/types/planner'

const appStore = useAppStore()
const selectedDate = ref(toDateInput(new Date()))
const range = ref<PlannerRange>()
const loading = ref(true)
const error = ref<ApiError>()
const createBusy = ref(false)
const title = ref('')
const startTime = ref('09:00')
const endTime = ref('10:00')
const allDay = ref(false)
let abortController: AbortController | undefined

const dateLabel = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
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

function shiftDate(days: number) {
  const date = new Date(`${selectedDate.value}T12:00:00`)
  date.setDate(date.getDate() + days)
  selectedDate.value = toDateInput(date)
  loadEvents()
}

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

async function loadEvents() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const requestedDate = selectedDate.value
  loading.value = true
  error.value = undefined
  try {
    const nextRange = await listPlannerEvents(
      {
        from: requestedDate,
        to: requestedDate,
      },
      controller.signal,
    )
    if (abortController !== controller) return
    range.value = nextRange
  } catch (caught) {
    if (abortController !== controller || controller.signal.aborted || isAbortError(caught)) return
    error.value = toApiError(caught, '加载日历计划时发生未知错误')
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

async function submitEvent() {
  const eventTitle = title.value.trim()
  if (!eventTitle) {
    appStore.showToast('日程标题不能为空')
    return
  }

  createBusy.value = true
  try {
    await createPlannerEvent({
      title: eventTitle,
      startAt: allDay.value ? `${selectedDate.value}T00:00:00` : `${selectedDate.value}T${startTime.value}:00`,
      endAt: allDay.value ? `${selectedDate.value}T23:59:59` : `${selectedDate.value}T${endTime.value}:00`,
      allDay: allDay.value,
      timezone: 'Asia/Shanghai',
    })
    title.value = ''
    appStore.showToast('日程已添加')
    await loadEvents()
  } catch (caught) {
    appStore.showToast(toApiError(caught, '添加日程没有完成').message)
  } finally {
    createBusy.value = false
  }
}

function formatEventTime(event: PlannerEvent) {
  if (event.allDay) return '全天'
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date(event.startAt))
}

function eventTone(event: PlannerEvent) {
  if (event.allDay) return 'bg-amber-strong'
  if (event.status === 'COMPLETED') return 'bg-green-strong'
  if (event.status === 'CANCELLED') return 'bg-rose-strong'
  return 'bg-primary'
}

onMounted(loadEvents)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="日历计划" description="把重要安排放进时间，给任务一个可以被执行的节奏。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新日历计划" title="刷新日历计划" :disabled="loading" @click="loadEvents">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="flex flex-col justify-between gap-4 border-y border-border py-3 sm:flex-row sm:items-center">
      <div class="flex items-center gap-2">
        <AppButton variant="icon" aria-label="前一天" title="前一天" @click="shiftDate(-1)">
          <ChevronLeft :size="16" />
        </AppButton>
        <label class="sr-only" for="planner-date">选择日期</label>
        <input id="planner-date" v-model="selectedDate" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm font-semibold outline-none" @change="loadEvents" />
        <AppButton variant="icon" aria-label="后一天" title="后一天" @click="shiftDate(1)">
          <ChevronRight :size="16" />
        </AppButton>
      </div>
      <div class="text-sm font-semibold text-muted-foreground">{{ dateLabel }}</div>
    </section>

    <div class="grid gap-7 lg:grid-cols-[minmax(0,1fr)_330px]">
      <section>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <CalendarRange :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">当日安排</h2>
          <AppBadge v-if="range" tone="green">{{ range.events.length }} 项</AppBadge>
        </div>

        <PageSkeleton v-if="loading && !range" class="pt-5" />
        <PageError v-else-if="error && !range" :message="error.message" :trace-id="error.traceId" @retry="loadEvents" />
        <AppCard v-else-if="range && range.events.length" class="mt-4 overflow-hidden">
          <div class="divide-y divide-border">
            <article v-for="event in range.events" :key="event.id" class="flex items-start gap-4 p-4 sm:p-5">
              <time class="w-14 shrink-0 pt-0.5 text-xs font-semibold text-muted-foreground">{{ formatEventTime(event) }}</time>
              <span class="mt-1.5 size-2.5 shrink-0 rounded-full" :class="eventTone(event)" />
              <div class="min-w-0 flex-1">
                <h3 class="text-sm font-bold text-ink">{{ event.title }}</h3>
                <p class="mt-1 text-xs text-muted-foreground">{{ event.timezone }}</p>
              </div>
              <AppBadge v-if="event.allDay" tone="blue">全天</AppBadge>
            </article>
          </div>
        </AppCard>
        <AppCard v-else-if="range" class="mt-4">
          <DomainEmptyState :icon="Clock3" title="这一天还没有安排" description="把需要按时发生的事情添加到右侧计划中。" />
        </AppCard>
      </section>

      <AppCard class="h-fit p-4 sm:p-5">
        <div class="flex items-center gap-2 text-sm font-bold text-ink">
          <Plus :size="16" class="text-primary-strong" />
          添加日程
        </div>
        <form class="mt-4 grid gap-3" @submit.prevent="submitEvent">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">标题</span>
            <input v-model="title" required class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="例如：项目评审" />
          </label>
          <label class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <input v-model="allDay" type="checkbox" class="size-4 accent-primary" />
            全天日程
          </label>
          <div v-if="!allDay" class="grid grid-cols-2 gap-2">
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">开始</span>
              <input v-model="startTime" type="time" class="h-9 rounded-md border border-input bg-background px-2 text-sm outline-none" />
            </label>
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">结束</span>
              <input v-model="endTime" type="time" class="h-9 rounded-md border border-input bg-background px-2 text-sm outline-none" />
            </label>
          </div>
          <AppButton class="mt-1 w-full" variant="primary" type="submit" :disabled="createBusy">
            <Plus :size="15" />
            添加到 {{ selectedDate }}
          </AppButton>
        </form>
      </AppCard>
    </div>
  </div>
</template>
