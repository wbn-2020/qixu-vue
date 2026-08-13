<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Archive,
  ArrowUpRight,
  BellRing,
  CalendarRange,
  CheckCheck,
  FileText,
  LoaderCircle,
  Pencil,
  Save,
  X,
} from 'lucide-vue-next'

import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import type {
  AutomationDelivery,
  AutomationDeliveryStatus,
  AutomationDeliveryType,
} from '@/types/automations'

const props = defineProps<{
  deliveries: AutomationDelivery[]
  selectedDelivery?: AutomationDelivery
  detailLoading?: boolean
  busyDeliveryId?: string
}>()

const emit = defineEmits<{
  select: [delivery: AutomationDelivery]
  read: [delivery: AutomationDelivery]
  archive: [delivery: AutomationDelivery]
  update: [delivery: AutomationDelivery, title: string, content: string]
  openTarget: [delivery: AutomationDelivery]
}>()

const editing = ref(false)
const draftTitle = ref('')
const draftContent = ref('')

const draftValid = computed(() =>
  draftTitle.value.trim().length > 0
  && draftContent.value.trim().length > 0
  && draftTitle.value.trim().length <= 200
  && draftContent.value.trim().length <= 60_000,
)

watch(
  () => props.selectedDelivery,
  (delivery) => {
    editing.value = false
    draftTitle.value = delivery?.title ?? ''
    draftContent.value = delivery?.content ?? ''
  },
  { immediate: true },
)

function deliveryTypeLabel(type: AutomationDeliveryType) {
  return type === 'REMINDER' ? '提醒' : '报告草稿'
}

function deliveryStatusLabel(status: AutomationDeliveryStatus) {
  const labels: Record<AutomationDeliveryStatus, string> = {
    UNREAD: '未读',
    READ: '已读',
    ARCHIVED: '已归档',
  }
  return labels[status]
}

function deliveryStatusTone(status: AutomationDeliveryStatus) {
  if (status === 'UNREAD') return 'amber' as const
  if (status === 'READ') return 'green' as const
  return 'neutral' as const
}

function formatDateTime(value?: string) {
  if (!value) return '未记录'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatPeriod(start?: string, end?: string) {
  if (!start && !end) return ''
  const formatPeriodDate = (value: string) => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!parts) return value
    const date = new Date(
      Number(parts[1]),
      Number(parts[2]) - 1,
      Number(parts[3]),
    )
    if (Number.isNaN(date.getTime())) return value
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date)
  }
  if (start && end) return `${formatPeriodDate(start)} 至 ${formatPeriodDate(end)}`
  return formatPeriodDate(start ?? end!)
}

function startEditing() {
  if (!props.selectedDelivery || props.selectedDelivery.deliveryType !== 'REPORT_DRAFT') return
  draftTitle.value = props.selectedDelivery.title
  draftContent.value = props.selectedDelivery.content
  editing.value = true
}

function cancelEditing() {
  editing.value = false
  draftTitle.value = props.selectedDelivery?.title ?? ''
  draftContent.value = props.selectedDelivery?.content ?? ''
}

function submitEditing() {
  if (!props.selectedDelivery || !draftValid.value) return
  emit(
    'update',
    props.selectedDelivery,
    draftTitle.value.trim(),
    draftContent.value.trim(),
  )
}

function targetLabel(delivery: AutomationDelivery) {
  if (delivery.metadata?.target === 'TODAY') return '查看今日任务'
  if (delivery.metadata?.target === 'DAILY_REVIEW') return '打开每日复盘'
  if (delivery.metadata?.target === 'WEEKLY_REVIEW') return '查看复盘数据'
  return ''
}
</script>

<template>
  <div class="grid gap-4">
    <AppCard v-if="deliveries.length" class="overflow-hidden">
      <div class="divide-y divide-border">
        <article
          v-for="delivery in deliveries"
          :key="delivery.id"
          class="grid gap-3 p-4 transition-colors hover:bg-muted/45 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center sm:px-5"
          :class="selectedDelivery?.id === delivery.id ? 'bg-primary-soft/45' : ''"
        >
          <span
            class="grid size-9 place-items-center rounded-lg"
            :class="delivery.deliveryType === 'REMINDER' ? 'bg-amber-soft text-amber-strong' : 'bg-blue-soft text-blue-strong'"
          >
            <BellRing v-if="delivery.deliveryType === 'REMINDER'" :size="17" />
            <FileText v-else :size="17" />
          </span>

          <button class="min-w-0 text-left" type="button" @click="emit('select', delivery)">
            <span class="flex flex-wrap items-center gap-2">
              <strong class="truncate text-sm text-ink">{{ delivery.title }}</strong>
              <AppBadge :tone="deliveryStatusTone(delivery.status)">
                {{ deliveryStatusLabel(delivery.status) }}
              </AppBadge>
            </span>
            <span class="mt-1 line-clamp-2 block text-xs leading-5 text-muted-foreground">
              {{ delivery.content }}
            </span>
            <span class="mt-1.5 block text-[11px] text-muted-foreground">
              {{ delivery.workflowName }} · {{ deliveryTypeLabel(delivery.deliveryType) }} · {{ formatDateTime(delivery.createdAt) }}
            </span>
          </button>

          <div class="flex items-center gap-2 sm:justify-end">
            <AppButton size="sm" @click="emit('select', delivery)">
              查看
            </AppButton>
            <AppButton
              v-if="delivery.status === 'UNREAD'"
              size="sm"
              :disabled="busyDeliveryId === delivery.id"
              @click="emit('read', delivery)"
            >
              <CheckCheck :size="14" />
              已读
            </AppButton>
            <AppButton
              v-if="delivery.status !== 'ARCHIVED'"
              variant="icon"
              :disabled="busyDeliveryId === delivery.id"
              aria-label="归档交付"
              title="归档交付"
              @click="emit('archive', delivery)"
            >
              <Archive :size="15" />
            </AppButton>
          </div>
        </article>
      </div>
    </AppCard>

    <AppCard v-else>
      <DomainEmptyState
        :icon="BellRing"
        title="暂无匹配的交付结果"
        description="自动化运行产生提醒或报告草稿后，会集中显示在这里。"
      />
    </AppCard>

    <AppCard v-if="detailLoading" class="grid min-h-44 place-items-center p-6">
      <div class="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle :size="17" class="animate-spin" />
        正在加载交付内容
      </div>
    </AppCard>

    <AppCard v-else-if="selectedDelivery" class="p-5 sm:p-6">
      <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <AppBadge :tone="selectedDelivery.deliveryType === 'REMINDER' ? 'amber' : 'blue'">
              {{ deliveryTypeLabel(selectedDelivery.deliveryType) }}
            </AppBadge>
            <AppBadge :tone="deliveryStatusTone(selectedDelivery.status)">
              {{ deliveryStatusLabel(selectedDelivery.status) }}
            </AppBadge>
          </div>
          <h3 v-if="!editing" class="mt-3 text-base font-bold text-ink">{{ selectedDelivery.title }}</h3>
          <label v-else class="mt-3 grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">草稿标题</span>
            <input
              v-model="draftTitle"
              maxlength="200"
              class="h-10 rounded-md border border-input bg-background px-3 text-sm font-semibold text-ink outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
            />
          </label>
          <p class="mt-1 text-xs text-muted-foreground">
            {{ selectedDelivery.workflowName }} · {{ formatDateTime(selectedDelivery.createdAt) }}
          </p>
        </div>
        <div class="flex shrink-0 gap-2">
          <AppButton
            v-if="selectedDelivery.deliveryType === 'REPORT_DRAFT' && selectedDelivery.status !== 'ARCHIVED' && !editing"
            size="sm"
            @click="startEditing"
          >
            <Pencil :size="14" />
            编辑草稿
          </AppButton>
          <template v-if="editing">
            <AppButton
              size="sm"
              :disabled="busyDeliveryId === selectedDelivery.id || !draftValid"
              @click="submitEditing"
            >
              <Save :size="14" />
              保存
            </AppButton>
            <AppButton
              variant="icon"
              :disabled="busyDeliveryId === selectedDelivery.id"
              aria-label="取消编辑"
              title="取消编辑"
              @click="cancelEditing"
            >
              <X :size="15" />
            </AppButton>
          </template>
          <AppButton
            v-if="selectedDelivery.status === 'UNREAD' && !editing"
            size="sm"
            :disabled="busyDeliveryId === selectedDelivery.id"
            @click="emit('read', selectedDelivery)"
          >
            <CheckCheck :size="14" />
            标为已读
          </AppButton>
          <AppButton
            v-if="selectedDelivery.status !== 'ARCHIVED' && !editing"
            size="sm"
            :disabled="busyDeliveryId === selectedDelivery.id"
            @click="emit('archive', selectedDelivery)"
          >
            <Archive :size="14" />
            归档
          </AppButton>
        </div>
      </div>

      <div
        v-if="selectedDelivery.periodStart || selectedDelivery.periodEnd"
        class="mt-5 flex items-center gap-2 border-y border-border py-3 text-xs text-muted-foreground"
      >
        <CalendarRange :size="15" />
        {{ formatPeriod(selectedDelivery.periodStart, selectedDelivery.periodEnd) }}
      </div>

      <div v-if="!editing" class="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-foreground">
        {{ selectedDelivery.content }}
      </div>
      <label v-else class="mt-5 grid max-w-3xl gap-1.5">
        <span class="text-[11px] font-semibold text-muted-foreground">草稿内容</span>
        <textarea
          v-model="draftContent"
          maxlength="60000"
          class="min-h-64 resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-7 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
        />
        <span class="text-right text-[11px] text-muted-foreground">{{ draftContent.length }} / 60000</span>
      </label>

      <div
        v-if="!editing && targetLabel(selectedDelivery)"
        class="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4"
      >
        <span class="text-xs text-muted-foreground">继续处理这项交付</span>
        <AppButton size="sm" @click="emit('openTarget', selectedDelivery)">
          {{ targetLabel(selectedDelivery) }}
          <ArrowUpRight :size="14" />
        </AppButton>
      </div>

      <div
        v-if="selectedDelivery.providerId || selectedDelivery.model"
        class="mt-6 border-t border-border pt-4 text-[11px] text-muted-foreground"
      >
        <span v-if="selectedDelivery.providerId">提供方 {{ selectedDelivery.providerId }}</span>
        <span v-if="selectedDelivery.providerId && selectedDelivery.model"> · </span>
        <span v-if="selectedDelivery.model">模型 {{ selectedDelivery.model }}</span>
        <span> · 版本 {{ selectedDelivery.version }}</span>
      </div>
    </AppCard>
  </div>
</template>
