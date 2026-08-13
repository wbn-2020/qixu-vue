<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import {
  Activity,
  Ban,
  BellRing,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  FileClock,
  FileText,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Workflow,
  X,
  Zap,
} from 'lucide-vue-next'

import {
  activateAutomation,
  archiveAutomationDelivery,
  cancelAutomationRun,
  createAutomation,
  getAutomationDelivery,
  listAutomationDeliveries,
  listAutomationRuns,
  listAutomations,
  pauseAutomation,
  readAutomationDelivery,
  retryAutomationRun,
  runAutomation,
  updateAutomationDeliveryDraft,
  updateAutomation,
} from '@/api/automations'
import { ApiError } from '@/api/client'
import AutomationDeliveryPanel from '@/components/automations/AutomationDeliveryPanel.vue'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type {
  Automation,
  AutomationActionType,
  AutomationDelivery,
  AutomationDeliveryStatus,
  AutomationDeliveryType,
  AutomationRun,
  AutomationRunStatus,
  AutomationStatus,
  AutomationTriggerType,
  CreateAutomationRequest,
} from '@/types/automations'
import { parseValidDate, validTimestamp } from '@/utils/safeValues'

interface AutomationFormState {
  name: string
  description: string
  triggerType: AutomationTriggerType
  cronExpression: string
  timezone: string
  actionType: AutomationActionType
  maxRunsPerDay: number
}

type AutomationSection = 'WORKFLOWS' | 'DELIVERIES'
type WorkflowFilter = 'ALL' | 'ACTIVE' | 'PAUSED'

interface AutomationTemplate {
  actionType: AutomationActionType
  name: string
  description: string
  cronExpression: string
  icon: Component
  toneClass: string
}

const appStore = useAppStore()
const router = useRouter()
const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'

const automations = ref<Automation[]>()
const runs = ref<AutomationRun[]>()
const deliveries = ref<AutomationDelivery[]>()
const selectedDelivery = ref<AutomationDelivery>()
const loadingAutomations = ref(true)
const loadingRuns = ref(true)
const loadingDeliveries = ref(true)
const loadingDeliveryDetail = ref(false)
const automationError = ref<ApiError>()
const runError = ref<ApiError>()
const deliveryError = ref<ApiError>()
const deliveryDetailError = ref<ApiError>()
const formOpen = ref(false)
const editingId = ref<string>()
const formBusy = ref(false)
const busyAutomationId = ref<string>()
const busyRunId = ref<string>()
const busyDeliveryId = ref<string>()
const runFilter = ref('')
const activeSection = ref<AutomationSection>('WORKFLOWS')
const workflowFilter = ref<WorkflowFilter>('ALL')
const deliveryStatusFilter = ref<AutomationDeliveryStatus | ''>('')
const deliveryTypeFilter = ref<AutomationDeliveryType | ''>('')
let automationAbortController: AbortController | undefined
let runAbortController: AbortController | undefined
let deliveryAbortController: AbortController | undefined
let deliveryDetailAbortController: AbortController | undefined

const automationTemplates: AutomationTemplate[] = [
  {
    actionType: 'TASK_DUE_REMINDER',
    name: '任务到期提醒',
    description: '每天检查即将到期与已经逾期的任务，并生成站内提醒。',
    cronExpression: '0 0 9 * * ?',
    icon: BellRing,
    toneClass: 'bg-amber-soft text-amber-strong',
  },
  {
    actionType: 'DAILY_REVIEW_REMINDER',
    name: '每日复盘提醒',
    description: '每天晚间检查当日复盘状态，未完成时生成站内提醒。',
    cronExpression: '0 30 21 * * ?',
    icon: CalendarCheck2,
    toneClass: 'bg-rose-soft text-rose-strong',
  },
  {
    actionType: 'DAILY_REPORT_DRAFT',
    name: '日报草稿',
    description: '汇总当天任务、专注与整理记录，生成可查看的日报草稿。',
    cronExpression: '0 0 22 * * ?',
    icon: FileText,
    toneClass: 'bg-blue-soft text-blue-strong',
  },
  {
    actionType: 'WEEKLY_REPORT_DRAFT',
    name: '周报草稿',
    description: '每周汇总完成事项、卡点与下一周重点，生成复盘草稿。',
    cronExpression: '0 30 20 ? * SUN',
    icon: FileClock,
    toneClass: 'bg-primary-soft text-primary-strong',
  },
]

const form = reactive<AutomationFormState>({
  name: '',
  description: '',
  triggerType: 'MANUAL',
  cronExpression: '',
  timezone: browserTimezone,
  actionType: 'SYSTEM_HEALTH_SNAPSHOT',
  maxRunsPerDay: 1,
})

const activeCount = computed(() => automations.value?.filter((automation) => automation.status === 'ACTIVE').length ?? 0)
const pausedCount = computed(() => automations.value?.filter((automation) => automation.status === 'PAUSED').length ?? 0)
const failedRunCount = computed(() => runs.value?.filter((run) => run.status === 'FAILED').length ?? 0)
const unreadDeliveryCount = ref(0)
const thisWeekRunCount = computed(() => {
  const now = new Date()
  const day = now.getDay() || 7
  const startOfWeek = new Date(now)
  startOfWeek.setHours(0, 0, 0, 0)
  startOfWeek.setDate(now.getDate() - day + 1)
  return runs.value?.filter((run) => {
    const requestedAt = validTimestamp(run.requestedAt)
    return requestedAt !== undefined && requestedAt >= startOfWeek.getTime()
  }).length ?? 0
})
const nextScheduledAutomation = computed(() =>
  (automations.value ?? [])
    .filter((automation) => automation.status === 'ACTIVE' && automation.nextRunAt)
    .sort(
      (left, right) =>
        (validTimestamp(left.nextRunAt) ?? Number.POSITIVE_INFINITY) -
        (validTimestamp(right.nextRunAt) ?? Number.POSITIVE_INFINITY),
    )[0],
)
const editingAutomation = computed(() =>
  automations.value?.find((automation) => automation.id === editingId.value),
)
const filteredAutomations = computed(() => {
  if (workflowFilter.value === 'ALL') return automations.value ?? []
  return (automations.value ?? []).filter((automation) => automation.status === workflowFilter.value)
})

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

async function loadAutomations() {
  automationAbortController?.abort()
  const controller = new AbortController()
  automationAbortController = controller
  loadingAutomations.value = true
  automationError.value = undefined
  try {
    const rows = await listAutomations(controller.signal)
    if (automationAbortController !== controller) return
    automations.value = rows
  } catch (caught) {
    if (automationAbortController !== controller || controller.signal.aborted) return
    automationError.value = toApiError(caught, '加载自动化工作流时发生未知错误')
  } finally {
    if (automationAbortController === controller) {
      automationAbortController = undefined
      loadingAutomations.value = false
    }
  }
}

async function loadRuns() {
  runAbortController?.abort()
  const controller = new AbortController()
  runAbortController = controller
  loadingRuns.value = true
  runError.value = undefined
  try {
    const rows = await listAutomationRuns(
      {
        workflowId: runFilter.value || undefined,
        limit: 50,
      },
      controller.signal,
    )
    if (runAbortController !== controller) return
    runs.value = rows
  } catch (caught) {
    if (runAbortController !== controller || controller.signal.aborted) return
    runError.value = toApiError(caught, '加载自动化运行记录时发生未知错误')
  } finally {
    if (runAbortController === controller) {
      runAbortController = undefined
      loadingRuns.value = false
    }
  }
}

async function loadDeliveries() {
  deliveryAbortController?.abort()
  const controller = new AbortController()
  deliveryAbortController = controller
  loadingDeliveries.value = true
  deliveryError.value = undefined
  try {
    const query = {
      status: deliveryStatusFilter.value || undefined,
      deliveryType: deliveryTypeFilter.value || undefined,
      limit: 50,
    }
    const [filteredDeliveries, unreadDeliveries] = await Promise.all([
      listAutomationDeliveries(query, controller.signal),
      query.status === 'UNREAD' && !query.deliveryType
        ? Promise.resolve<AutomationDelivery[]>([])
        : listAutomationDeliveries({ status: 'UNREAD', limit: 50 }, controller.signal),
    ])
    if (deliveryAbortController !== controller) return
    deliveries.value = filteredDeliveries
    unreadDeliveryCount.value =
      query.status === 'UNREAD' && !query.deliveryType
        ? filteredDeliveries.length
        : unreadDeliveries.length
  } catch (caught) {
    if (deliveryAbortController !== controller || controller.signal.aborted) return
    deliveryError.value = toApiError(caught, '加载自动化交付结果时发生未知错误')
  } finally {
    if (deliveryAbortController === controller) {
      deliveryAbortController = undefined
      loadingDeliveries.value = false
    }
  }
}

async function refreshAll() {
  await Promise.all([loadAutomations(), loadRuns(), loadDeliveries()])
}

function resetForm() {
  Object.assign(form, {
    name: '',
    description: '',
    triggerType: 'MANUAL',
    cronExpression: '',
    timezone: browserTimezone,
    actionType: 'SYSTEM_HEALTH_SNAPSHOT',
    maxRunsPerDay: 1,
  } satisfies AutomationFormState)
}

function openCreateForm() {
  editingId.value = undefined
  resetForm()
  formOpen.value = true
}

function openTemplate(template: AutomationTemplate) {
  editingId.value = undefined
  Object.assign(form, {
    name: template.name,
    description: template.description,
    triggerType: 'SCHEDULE',
    cronExpression: template.cronExpression,
    timezone: browserTimezone,
    actionType: template.actionType,
    maxRunsPerDay: 1,
  } satisfies AutomationFormState)
  formOpen.value = true
  window.setTimeout(() => document.getElementById('automation-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
}

function openEditForm(automation: Automation) {
  editingId.value = automation.id
  Object.assign(form, {
    name: automation.name,
    description: automation.description ?? '',
    triggerType: automation.triggerType,
    cronExpression: automation.cronExpression ?? '',
    timezone: automation.timezone,
    actionType: automation.actionType,
    maxRunsPerDay: automation.maxRunsPerDay,
  } satisfies AutomationFormState)
  formOpen.value = true
  window.setTimeout(() => document.getElementById('automation-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
}

function closeForm() {
  formOpen.value = false
  editingId.value = undefined
  resetForm()
}

function upsertAutomation(updated: Automation) {
  if (!automations.value) {
    automations.value = [updated]
    return
  }
  const index = automations.value.findIndex((automation) => automation.id === updated.id)
  if (index >= 0) automations.value.splice(index, 1, updated)
  else automations.value.unshift(updated)
}

function upsertRun(updated: AutomationRun, prepend = false) {
  if (!runs.value) {
    runs.value = [updated]
    return
  }
  const index = runs.value.findIndex((run) => run.id === updated.id)
  if (index >= 0) runs.value.splice(index, 1, updated)
  else if (prepend) runs.value.unshift(updated)
  else runs.value.push(updated)
}

async function submitWorkflow() {
  const name = form.name.trim()
  const timezone = form.timezone.trim()
  const cronExpression = form.cronExpression.trim()

  if (!name) {
    appStore.showToast('工作流名称不能为空')
    return
  }
  if (!timezone) {
    appStore.showToast('时区不能为空')
    return
  }
  if (form.triggerType === 'SCHEDULE' && !cronExpression) {
    appStore.showToast('定时工作流需要 Cron 表达式')
    return
  }
  if (!Number.isInteger(form.maxRunsPerDay) || form.maxRunsPerDay < 1) {
    appStore.showToast('每日运行上限必须是大于 0 的整数')
    return
  }

  const payload: CreateAutomationRequest = {
    name,
    description: form.description.trim() || undefined,
    triggerType: form.triggerType,
    cronExpression: form.triggerType === 'SCHEDULE' ? cronExpression : undefined,
    timezone,
    actionType: form.actionType,
    maxRunsPerDay: form.maxRunsPerDay,
  }

  formBusy.value = true
  try {
    let saved: Automation
    if (editingId.value) {
      if (!editingAutomation.value) {
        appStore.showToast('工作流数据已变化，请刷新后重试')
        return
      }
      saved = await updateAutomation(editingId.value, {
        ...payload,
        expectedVersion: editingAutomation.value.version,
      })
    } else {
      saved = await createAutomation(payload)
    }
    upsertAutomation(saved)
    appStore.showToast(editingId.value ? '工作流已更新' : '工作流已创建')
    closeForm()
  } catch (caught) {
    appStore.showToast(toApiError(caught, editingId.value ? '更新工作流没有完成' : '创建工作流没有完成').message)
  } finally {
    formBusy.value = false
  }
}

async function toggleLifecycle(automation: Automation) {
  if (automation.status === 'ARCHIVED') return
  busyAutomationId.value = automation.id
  try {
    const updated = automation.status === 'ACTIVE'
      ? await pauseAutomation(automation.id, automation.version)
      : await activateAutomation(automation.id, automation.version)
    upsertAutomation(updated)
    appStore.showToast(updated.status === 'ACTIVE' ? '工作流已启用' : '工作流已暂停')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '更新工作流状态没有完成').message)
  } finally {
    busyAutomationId.value = undefined
  }
}

async function runNow(automation: Automation) {
  busyAutomationId.value = automation.id
  try {
    const createdRun = await runAutomation(automation.id)
    if (!runFilter.value || runFilter.value === automation.id) upsertRun(createdRun, true)
    appStore.showToast('已提交手动运行')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '手动运行没有提交').message)
  } finally {
    busyAutomationId.value = undefined
  }
}

async function retryRun(run: AutomationRun) {
  busyRunId.value = run.id
  try {
    const retried = await retryAutomationRun(run.id)
    upsertRun(retried, true)
    appStore.showToast('已提交重试')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '重试没有提交').message)
  } finally {
    busyRunId.value = undefined
  }
}

async function cancelRun(run: AutomationRun) {
  busyRunId.value = run.id
  try {
    upsertRun(await cancelAutomationRun(run.id))
    appStore.showToast('运行已取消')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '取消运行没有完成').message)
  } finally {
    busyRunId.value = undefined
  }
}

async function openDeliveryById(id: string) {
  activeSection.value = 'DELIVERIES'
  selectedDelivery.value = undefined
  deliveryDetailAbortController?.abort()
  const controller = new AbortController()
  deliveryDetailAbortController = controller
  loadingDeliveryDetail.value = true
  deliveryDetailError.value = undefined
  try {
    const delivery = await getAutomationDelivery(id, controller.signal)
    if (deliveryDetailAbortController !== controller) return
    selectedDelivery.value = delivery
  } catch (caught) {
    if (deliveryDetailAbortController !== controller || controller.signal.aborted) return
    deliveryDetailError.value = toApiError(caught, '加载交付内容时发生未知错误')
  } finally {
    if (deliveryDetailAbortController === controller) {
      deliveryDetailAbortController = undefined
      loadingDeliveryDetail.value = false
    }
  }
}

function openDelivery(delivery: AutomationDelivery) {
  return openDeliveryById(delivery.id)
}

async function markDeliveryRead(delivery: AutomationDelivery) {
  if (delivery.status !== 'UNREAD') return
  busyDeliveryId.value = delivery.id
  try {
    selectedDelivery.value = await readAutomationDelivery(delivery.id, delivery.version)
    await loadDeliveries()
    appStore.showToast('交付结果已标为已读')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '更新交付状态没有完成').message)
  } finally {
    busyDeliveryId.value = undefined
  }
}

async function archiveDelivery(delivery: AutomationDelivery) {
  if (delivery.status === 'ARCHIVED') return
  busyDeliveryId.value = delivery.id
  try {
    selectedDelivery.value = await archiveAutomationDelivery(delivery.id, delivery.version)
    await loadDeliveries()
    appStore.showToast('交付结果已归档')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '归档交付结果没有完成').message)
  } finally {
    busyDeliveryId.value = undefined
  }
}

async function saveDeliveryDraft(
  delivery: AutomationDelivery,
  title: string,
  content: string,
) {
  if (delivery.deliveryType !== 'REPORT_DRAFT' || delivery.status === 'ARCHIVED') return
  busyDeliveryId.value = delivery.id
  try {
    selectedDelivery.value = await updateAutomationDeliveryDraft(delivery.id, {
      expectedVersion: delivery.version,
      title,
      content,
    })
    await loadDeliveries()
    appStore.showToast('报告草稿已保存')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '保存报告草稿没有完成').message)
  } finally {
    busyDeliveryId.value = undefined
  }
}

function openDeliveryTarget(delivery: AutomationDelivery) {
  const target = delivery.metadata?.target
  if (target === 'TODAY') {
    router.push('/today')
    return
  }
  if (target === 'DAILY_REVIEW') {
    router.push({
      path: '/daily-review',
      query: delivery.periodStart ? { date: delivery.periodStart } : undefined,
    })
    return
  }
  if (target === 'WEEKLY_REVIEW') {
    router.push('/analytics')
  }
}

function statusLabel(status: AutomationStatus) {
  const labels: Record<AutomationStatus, string> = {
    DRAFT: '草稿',
    ACTIVE: '已启用',
    PAUSED: '已暂停',
    ARCHIVED: '已归档',
  }
  return labels[status]
}

function statusTone(status: AutomationStatus) {
  if (status === 'ACTIVE') return 'green' as const
  if (status === 'PAUSED') return 'amber' as const
  return 'neutral' as const
}

function triggerLabel(triggerType: AutomationTriggerType | string) {
  return triggerType === 'SCHEDULE' ? '定时触发' : triggerType === 'MANUAL' ? '手动触发' : triggerType
}

function actionLabel(actionType: AutomationActionType) {
  const labels: Record<AutomationActionType, string> = {
    SYSTEM_HEALTH_SNAPSHOT: '系统健康快照',
    TASK_DUE_REMINDER: '任务到期提醒',
    DAILY_REVIEW_REMINDER: '每日复盘提醒',
    DAILY_REPORT_DRAFT: '日报草稿',
    WEEKLY_REPORT_DRAFT: '周报草稿',
  }
  return labels[actionType]
}

function actionIcon(actionType: AutomationActionType) {
  const icons: Record<AutomationActionType, Component> = {
    SYSTEM_HEALTH_SNAPSHOT: ShieldCheck,
    TASK_DUE_REMINDER: BellRing,
    DAILY_REVIEW_REMINDER: CalendarCheck2,
    DAILY_REPORT_DRAFT: FileText,
    WEEKLY_REPORT_DRAFT: FileClock,
  }
  return icons[actionType]
}

function actionToneClass(actionType: AutomationActionType) {
  if (actionType === 'TASK_DUE_REMINDER') return 'bg-amber-soft text-amber-strong'
  if (actionType === 'DAILY_REVIEW_REMINDER') return 'bg-rose-soft text-rose-strong'
  if (actionType === 'DAILY_REPORT_DRAFT') return 'bg-blue-soft text-blue-strong'
  if (actionType === 'WEEKLY_REPORT_DRAFT') return 'bg-primary-soft text-primary-strong'
  return 'bg-muted text-muted-foreground'
}

function deliveryTypeLabel(type?: AutomationDeliveryType) {
  if (!type) return ''
  return type === 'REMINDER' ? '提醒' : '报告草稿'
}

function runStatusLabel(status: AutomationRunStatus) {
  const labels: Record<AutomationRunStatus, string> = {
    QUEUED: '排队中',
    RUNNING: '运行中',
    SUCCEEDED: '已成功',
    FAILED: '失败',
    CANCELLED: '已取消',
    SKIPPED: '已跳过',
  }
  return labels[status]
}

function runStatusTone(status: AutomationRunStatus) {
  if (status === 'SUCCEEDED') return 'green' as const
  if (status === 'QUEUED' || status === 'RUNNING') return 'blue' as const
  if (status === 'FAILED') return 'rose' as const
  if (status === 'SKIPPED') return 'amber' as const
  return 'neutral' as const
}

function formatDateTime(value?: string) {
  if (!value) return '尚无记录'
  const date = parseValidDate(value)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function runDuration(run: AutomationRun) {
  if (!run.startedAt) return '尚未开始'
  const end = run.finishedAt ? validTimestamp(run.finishedAt) : Date.now()
  const start = validTimestamp(run.startedAt)
  if (start === undefined || end === undefined) return '时长未知'
  const seconds = Math.max(0, Math.round((end - start) / 1000))
  if (seconds < 60) return `${seconds} 秒`
  return `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
}

watch(runFilter, () => loadRuns())
watch([deliveryStatusFilter, deliveryTypeFilter], () => {
  selectedDelivery.value = undefined
  loadDeliveries()
})
onMounted(refreshAll)
onBeforeUnmount(() => {
  automationAbortController?.abort()
  runAbortController?.abort()
  deliveryAbortController?.abort()
  deliveryDetailAbortController?.abort()
})
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="自动化" description="把重复的收集、整理、提醒和总结变成可见、可关闭的流程。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新自动化" title="刷新自动化" :disabled="loadingAutomations || loadingRuns || loadingDeliveries" @click="refreshAll">
          <RefreshCw :size="16" />
        </AppButton>
        <AppButton variant="primary" @click="formOpen ? closeForm() : openCreateForm()">
          <component :is="formOpen ? X : Workflow" :size="16" />
          {{ formOpen ? '关闭表单' : '新建自动化' }}
        </AppButton>
      </template>
    </DomainPageHeader>

    <AppCard v-if="formOpen" id="automation-form" class="border-primary/25 bg-primary-soft/40 p-5 sm:p-6">
      <form class="grid gap-5" @submit.prevent="submitWorkflow">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div class="flex items-center gap-2">
              <Workflow :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">{{ editingId ? '编辑工作流' : '创建工作流' }}</h2>
            </div>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">V4-P0 提供站内提醒与报告草稿，运行状态、失败原因和交付内容都会保留记录。</p>
          </div>
          <AppBadge tone="green">LOW 风险</AppBadge>
        </div>

        <div class="grid gap-4 lg:grid-cols-2">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">工作流名称</span>
            <input v-model="form.name" required class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" placeholder="例如：生成每日系统健康快照" />
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">动作</span>
            <select v-model="form.actionType" class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30">
              <option value="SYSTEM_HEALTH_SNAPSHOT">系统健康快照</option>
              <option value="TASK_DUE_REMINDER">任务到期提醒</option>
              <option value="DAILY_REVIEW_REMINDER">每日复盘提醒</option>
              <option value="DAILY_REPORT_DRAFT">日报草稿</option>
              <option value="WEEKLY_REPORT_DRAFT">周报草稿</option>
            </select>
          </label>
        </div>

        <label class="grid gap-1.5">
          <span class="text-xs font-semibold text-ink">说明（可选）</span>
          <textarea v-model="form.description" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" placeholder="记录这个工作流的目的和预期结果" />
        </label>

        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">触发方式</span>
            <select v-model="form.triggerType" class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30">
              <option value="MANUAL">手动触发</option>
              <option value="SCHEDULE">定时触发</option>
            </select>
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">Cron 表达式</span>
            <input
              v-model="form.cronExpression"
              class="h-10 rounded-md border border-input bg-background px-3 font-mono text-sm outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:bg-muted"
              :disabled="form.triggerType !== 'SCHEDULE'"
              :required="form.triggerType === 'SCHEDULE'"
              placeholder="0 0 9 * * ?"
            />
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">时区</span>
            <input v-model="form.timezone" required class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" placeholder="Asia/Shanghai" />
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-ink">每日运行上限</span>
            <input v-model.number="form.maxRunsPerDay" type="number" min="1" max="24" step="1" required class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" />
          </label>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 pt-5">
          <p class="text-xs text-muted-foreground">工作流创建后默认为草稿，确认配置后再启用。</p>
          <div class="flex gap-2">
            <AppButton @click="closeForm">取消</AppButton>
            <AppButton variant="primary" type="submit" :disabled="formBusy">
              <Save :size="16" />
              {{ formBusy ? '保存中...' : editingId ? '保存修改' : '创建工作流' }}
            </AppButton>
          </div>
        </div>
      </form>
    </AppCard>

    <section class="automation-summary grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card xl:grid-cols-4">
      <div class="automation-summary-item">
        <span class="grid size-9 place-items-center rounded-lg bg-primary-soft text-primary-strong">
          <Play :size="17" />
        </span>
        <div>
          <strong>{{ thisWeekRunCount }}</strong>
          <small>本周运行</small>
        </div>
      </div>
      <div class="automation-summary-item">
        <span class="grid size-9 place-items-center rounded-lg bg-blue-soft text-blue-strong">
          <BellRing :size="17" />
        </span>
        <div>
          <strong>{{ unreadDeliveryCount }}</strong>
          <small>未读交付</small>
        </div>
      </div>
      <div class="automation-summary-item">
        <span class="grid size-9 place-items-center rounded-lg bg-rose-soft text-rose-strong">
          <CircleAlert :size="17" />
        </span>
        <div>
          <strong>{{ failedRunCount }}</strong>
          <small>运行失败</small>
        </div>
      </div>
      <div class="automation-summary-item">
        <span class="grid size-9 place-items-center rounded-lg bg-amber-soft text-amber-strong">
          <CalendarClock :size="17" />
        </span>
        <div class="min-w-0">
          <strong class="truncate text-sm">{{ nextScheduledAutomation?.name ?? '暂无计划' }}</strong>
          <small>{{ formatDateTime(nextScheduledAutomation?.nextRunAt) }}</small>
        </div>
      </div>
    </section>

    <div class="flex items-center justify-between gap-3 border-b border-border">
      <div class="inline-flex" aria-label="自动化中心分段">
        <button
          class="min-h-10 border-b-2 px-3 text-sm font-bold transition-colors"
          :class="activeSection === 'WORKFLOWS' ? 'border-primary text-primary-strong' : 'border-transparent text-muted-foreground hover:text-foreground'"
          type="button"
          @click="activeSection = 'WORKFLOWS'"
        >
          流程
        </button>
        <button
          class="flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm font-bold transition-colors"
          :class="activeSection === 'DELIVERIES' ? 'border-primary text-primary-strong' : 'border-transparent text-muted-foreground hover:text-foreground'"
          type="button"
          @click="activeSection = 'DELIVERIES'"
        >
          交付结果
          <AppBadge v-if="unreadDeliveryCount" tone="amber">{{ unreadDeliveryCount }}</AppBadge>
        </button>
      </div>
      <span class="hidden text-xs text-muted-foreground sm:block">
        {{ activeCount }} 个运行中 · {{ pausedCount }} 个暂停
      </span>
    </div>

    <section v-if="activeSection === 'WORKFLOWS'" class="space-y-7">
      <div class="min-w-0">
        <div class="flex items-center justify-between gap-3 border-b border-border pb-3">
          <div class="flex items-center gap-2">
            <Workflow :size="17" class="text-primary-strong" />
            <h2 class="text-base font-bold text-ink">我的流程</h2>
            <AppBadge v-if="automations" tone="neutral">{{ automations.length }}</AppBadge>
          </div>
          <div class="inline-flex overflow-hidden rounded-md border border-border bg-background" aria-label="流程状态筛选">
            <button
              v-for="option in ([['ALL', '全部'], ['ACTIVE', '运行中'], ['PAUSED', '已暂停']] as const)"
              :key="option[0]"
              class="min-h-8 px-2.5 text-[11px] font-semibold transition-colors"
              :class="workflowFilter === option[0] ? 'bg-primary-soft text-primary-strong' : 'text-muted-foreground hover:bg-muted'"
              type="button"
              @click="workflowFilter = option[0]"
            >
              {{ option[1] }}
            </button>
          </div>
        </div>

        <div
          v-if="automationError && automations"
          class="mt-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
          role="status"
        >
          <CircleAlert :size="15" class="mt-0.5 shrink-0" />
          <span class="min-w-0 flex-1">{{ automationError.message }}</span>
        </div>

        <div v-if="loadingAutomations && !automations" class="grid gap-3 pt-4">
          <div v-for="index in 3" :key="index" class="h-52 animate-pulse rounded-lg bg-muted" />
        </div>
        <PageError
          v-else-if="automationError && !automations"
          :message="automationError.message"
          :trace-id="automationError.traceId"
          title="暂时无法加载工作流"
          @retry="loadAutomations"
        />
        <AppCard v-else-if="filteredAutomations.length" class="mt-4 overflow-hidden">
          <div class="divide-y divide-border">
            <article
              v-for="automation in filteredAutomations"
              :key="automation.id"
              class="grid gap-3 p-4 transition-colors hover:bg-muted/40 sm:grid-cols-[36px_minmax(0,1fr)_auto] sm:items-center sm:px-5"
            >
              <span
                class="grid size-9 place-items-center rounded-lg"
                :class="actionToneClass(automation.actionType)"
              >
                <component :is="actionIcon(automation.actionType)" :size="17" />
              </span>

              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="truncate text-sm font-bold text-ink">{{ automation.name }}</h3>
                  <AppBadge :tone="statusTone(automation.status)">{{ statusLabel(automation.status) }}</AppBadge>
                </div>
                <p class="mt-1 truncate text-xs text-muted-foreground">
                  {{ actionLabel(automation.actionType) }} · {{ triggerLabel(automation.triggerType) }}
                  <span v-if="automation.cronExpression" class="font-mono">· {{ automation.cronExpression }}</span>
                </p>
                <p class="mt-1 truncate text-[11px] text-muted-foreground">
                  上次 {{ formatDateTime(automation.lastRunAt) }} · 下次 {{ formatDateTime(automation.nextRunAt) }} · {{ automation.maxRunsPerDay }} 次/日
                </p>
              </div>

              <div class="flex items-center gap-1.5 sm:justify-end">
                <AppButton
                  variant="icon"
                  :disabled="automation.status === 'ACTIVE' || busyAutomationId === automation.id"
                  aria-label="编辑工作流"
                  title="编辑工作流"
                  @click="openEditForm(automation)"
                >
                  <Pencil :size="15" />
                </AppButton>
                <AppButton
                  variant="icon"
                  :disabled="automation.status !== 'ACTIVE' || busyAutomationId === automation.id"
                  aria-label="立即运行"
                  title="立即运行"
                  @click="runNow(automation)"
                >
                  <Zap :size="15" />
                </AppButton>
                <button
                  class="relative h-[21px] w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45"
                  :class="automation.status === 'ACTIVE' ? 'bg-primary' : 'bg-border'"
                  type="button"
                  role="switch"
                  :aria-checked="automation.status === 'ACTIVE'"
                  :aria-label="automation.status === 'ACTIVE' ? `暂停${automation.name}` : `启用${automation.name}`"
                  :disabled="automation.status === 'ARCHIVED' || busyAutomationId === automation.id"
                  @click="toggleLifecycle(automation)"
                >
                  <span
                    class="absolute left-[3px] top-[3px] size-[15px] rounded-full bg-white transition-transform"
                    :class="automation.status === 'ACTIVE' ? 'translate-x-[15px]' : ''"
                  />
                </button>
              </div>
            </article>
          </div>
        </AppCard>
        <AppCard v-else-if="automations" class="mt-4">
          <DomainEmptyState
            :icon="Workflow"
            :title="automations.length ? '没有匹配的工作流' : '还没有自动化工作流'"
            :description="automations.length ? '切换流程状态筛选后再试。' : '从下方模板创建流程，确认配置后再启用定时运行。'"
          >
            <template v-if="!automations.length" #action>
              <AppButton variant="primary" @click="openCreateForm">
                <Plus :size="16" />
                创建工作流
              </AppButton>
            </template>
          </DomainEmptyState>
        </AppCard>
      </div>

      <section>
        <div class="flex items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 class="text-base font-bold text-ink">P0 模板</h2>
            <p class="mt-1 text-xs text-muted-foreground">选择模板后可继续调整名称、运行时间和每日上限。</p>
          </div>
          <span class="text-xs text-muted-foreground">站内交付</span>
        </div>
        <div class="automation-catalog mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <button
            v-for="template in automationTemplates"
            :key="template.actionType"
            class="grid min-h-[83px] grid-cols-[34px_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border bg-card p-3.5 text-left transition-colors hover:border-primary/55 hover:bg-primary-soft/25"
            type="button"
            @click="openTemplate(template)"
          >
            <span class="grid size-[34px] place-items-center rounded-lg" :class="template.toneClass">
              <component :is="template.icon" :size="17" />
            </span>
            <span class="min-w-0">
              <strong class="block text-sm text-ink">{{ template.name }}</strong>
              <small class="mt-1 line-clamp-2 block text-[11px] leading-4 text-muted-foreground">{{ template.description }}</small>
            </span>
          </button>
        </div>
      </section>

      <AppCard class="min-w-0 overflow-hidden">
        <div class="border-b border-border p-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div class="flex items-center gap-2">
                <Activity :size="17" class="text-primary-strong" />
                <h2 class="text-base font-bold text-ink">最近运行</h2>
                <AppBadge v-if="runs" tone="neutral">{{ runs.length }}</AppBadge>
              </div>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">最多展示 50 条，可按工作流筛选。</p>
            </div>
            <AppButton variant="icon" aria-label="刷新运行记录" title="刷新运行记录" :disabled="loadingRuns" @click="loadRuns">
              <RefreshCw :size="15" />
            </AppButton>
          </div>
          <label class="mt-4 grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">工作流筛选</span>
            <select v-model="runFilter" class="h-9 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-ring/30">
              <option value="">全部工作流</option>
              <option v-for="automation in automations ?? []" :key="automation.id" :value="automation.id">{{ automation.name }}</option>
            </select>
          </label>
        </div>

        <div
          v-if="runError && runs"
          class="m-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
          role="status"
        >
          <CircleAlert :size="15" class="mt-0.5 shrink-0" />
          <span class="min-w-0 flex-1">{{ runError.message }}</span>
        </div>

        <div v-if="loadingRuns && !runs" class="grid gap-3 p-5">
          <div v-for="index in 4" :key="index" class="h-32 animate-pulse rounded-md bg-muted" />
        </div>
        <PageError
          v-else-if="runError && !runs"
          :message="runError.message"
          :trace-id="runError.traceId"
          title="暂时无法加载运行记录"
          @retry="loadRuns"
        />
        <div v-else-if="runs?.length" class="divide-y divide-border">
          <article v-for="run in runs" :key="run.id" class="p-5">
            <div class="flex items-start gap-3">
              <span
                class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md"
                :class="run.status === 'SUCCEEDED' ? 'bg-primary-soft text-primary-strong' : run.status === 'FAILED' ? 'bg-rose-soft text-rose-strong' : run.status === 'RUNNING' || run.status === 'QUEUED' ? 'bg-blue-soft text-blue-strong' : 'bg-muted text-muted-foreground'"
              >
                <CheckCircle2 v-if="run.status === 'SUCCEEDED'" :size="16" />
                <CircleAlert v-else-if="run.status === 'FAILED'" :size="16" />
                <Activity v-else-if="run.status === 'RUNNING' || run.status === 'QUEUED'" :size="16" />
                <Ban v-else :size="16" />
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <strong class="truncate text-sm text-ink">{{ run.workflowName }}</strong>
                  <AppBadge :tone="runStatusTone(run.status)">{{ runStatusLabel(run.status) }}</AppBadge>
                  <AppBadge v-if="run.deliveryType" :tone="run.deliveryType === 'REMINDER' ? 'amber' : 'blue'">
                    {{ deliveryTypeLabel(run.deliveryType) }}
                  </AppBadge>
                </div>
                <p class="mt-1 text-[11px] text-muted-foreground">
                  {{ triggerLabel(run.triggerType) }} · 生效于 {{ formatDateTime(run.effectiveAt || run.requestedAt) }} · 第 {{ run.attemptNo }} 次尝试
                </p>
              </div>
            </div>

            <p v-if="run.resultSummary" class="mt-3 rounded-md bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground">
              {{ run.resultSummary }}
            </p>
            <div v-if="run.errorMessage" class="mt-3 rounded-md border border-rose-200 bg-rose-soft px-3 py-2 text-xs leading-5 text-rose-strong">
              <strong v-if="run.errorCode" class="mr-1 font-mono">{{ run.errorCode }}</strong>
              {{ run.errorMessage }}
            </div>

            <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span class="text-[11px] text-muted-foreground">
                revision {{ run.revisionNo }} · {{ runDuration(run) }}
                <template v-if="run.retryOfRunId"> · 重试自 {{ run.retryOfRunId }}</template>
              </span>
              <div class="flex gap-2">
                <AppButton
                  v-if="run.deliveryId"
                  size="sm"
                  @click="openDeliveryById(run.deliveryId)"
                >
                  <component :is="run.deliveryType === 'REMINDER' ? BellRing : FileText" :size="14" />
                  查看交付
                </AppButton>
                <AppButton
                  v-if="run.status === 'FAILED'"
                  size="sm"
                  :disabled="busyRunId === run.id"
                  @click="retryRun(run)"
                >
                  <RotateCcw :size="14" />
                  重试
                </AppButton>
                <AppButton
                  v-if="run.status === 'QUEUED'"
                  size="sm"
                  :disabled="busyRunId === run.id"
                  @click="cancelRun(run)"
                >
                  <X :size="14" />
                  取消
                </AppButton>
              </div>
            </div>
          </article>
        </div>
        <DomainEmptyState
          v-else-if="runs"
          :icon="Activity"
          title="暂无运行记录"
          description="启用工作流后可以手动运行；定时工作流会在调度触发后出现在这里。"
        />
      </AppCard>
    </section>

    <section v-else class="space-y-4">
      <div class="flex flex-col justify-between gap-3 border-b border-border pb-3 sm:flex-row sm:items-end">
        <div>
          <div class="flex items-center gap-2">
            <BellRing :size="17" class="text-primary-strong" />
            <h2 class="text-base font-bold text-ink">交付结果</h2>
            <AppBadge v-if="deliveries" tone="neutral">{{ deliveries.length }}</AppBadge>
          </div>
          <p class="mt-1 text-xs leading-5 text-muted-foreground">提醒与报告草稿只在站内交付，可查看、标为已读或归档。</p>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div class="inline-flex overflow-hidden rounded-md border border-border bg-background" aria-label="交付状态筛选">
            <button
              v-for="option in ([['', '全部'], ['UNREAD', '未读'], ['READ', '已读'], ['ARCHIVED', '已归档']] as const)"
              :key="option[0] || 'ALL'"
              class="min-h-8 px-2.5 text-[11px] font-semibold transition-colors"
              :class="deliveryStatusFilter === option[0] ? 'bg-primary-soft text-primary-strong' : 'text-muted-foreground hover:bg-muted'"
              type="button"
              @click="deliveryStatusFilter = option[0]"
            >
              {{ option[1] }}
            </button>
          </div>
          <label class="sr-only" for="delivery-type-filter">交付类型</label>
          <select
            id="delivery-type-filter"
            v-model="deliveryTypeFilter"
            class="h-8 rounded-md border border-input bg-background px-2.5 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
          >
            <option value="">全部类型</option>
            <option value="REMINDER">提醒</option>
            <option value="REPORT_DRAFT">报告草稿</option>
          </select>
          <AppButton variant="icon" aria-label="刷新交付结果" title="刷新交付结果" :disabled="loadingDeliveries" @click="loadDeliveries">
            <RefreshCw :size="15" />
          </AppButton>
        </div>
      </div>

      <div
        v-if="deliveryError && deliveries"
        class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
        role="status"
      >
        <CircleAlert :size="15" class="mt-0.5 shrink-0" />
        <span class="min-w-0 flex-1">{{ deliveryError.message }}</span>
      </div>

      <div
        v-if="deliveryDetailError"
        class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong"
        role="status"
      >
        <CircleAlert :size="15" class="mt-0.5 shrink-0" />
        <span class="min-w-0 flex-1">
          {{ deliveryDetailError.message }}
          <template v-if="deliveryDetailError.traceId"> · Trace {{ deliveryDetailError.traceId }}</template>
        </span>
      </div>

      <div v-if="loadingDeliveries && !deliveries" class="grid gap-3">
        <div v-for="index in 4" :key="index" class="h-24 animate-pulse rounded-lg bg-muted" />
      </div>
      <PageError
        v-else-if="deliveryError && !deliveries"
        :message="deliveryError.message"
        :trace-id="deliveryError.traceId"
        title="暂时无法加载交付结果"
        @retry="loadDeliveries"
      />
      <AutomationDeliveryPanel
        v-else-if="deliveries"
        :deliveries="deliveries"
        :selected-delivery="selectedDelivery"
        :detail-loading="loadingDeliveryDetail"
        :busy-delivery-id="busyDeliveryId"
        @select="openDelivery"
        @read="markDeliveryRead"
        @archive="archiveDelivery"
        @update="saveDeliveryDraft"
        @open-target="openDeliveryTarget"
      />
    </section>

    <div class="flex items-start gap-3 border-t border-border pt-5">
      <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-strong">
        <ShieldCheck :size="17" />
      </span>
      <div class="min-w-0">
        <h2 class="text-sm font-bold text-ink">V4-P0 执行边界</h2>
        <p class="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
          当前动作只读取栖序内部数据并生成系统快照、站内提醒或报告草稿，不执行外部写入。状态、每日上限、版本号、运行记录和交付结果共同控制影响范围。
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.automation-summary-item {
  display: flex;
  min-width: 0;
  min-height: 88px;
  align-items: center;
  gap: 10px;
  padding: 15px;
  border-right: 1px solid hsl(var(--border));
}

.automation-summary-item:nth-child(2n) {
  border-right: 0;
}

.automation-summary-item:nth-child(-n + 2) {
  border-bottom: 1px solid hsl(var(--border));
}

.automation-summary-item strong,
.automation-summary-item small {
  display: block;
}

.automation-summary-item strong {
  color: hsl(var(--ink));
  font-size: 19px;
}

.automation-summary-item small {
  margin-top: 3px;
  color: hsl(var(--muted-foreground));
  font-size: 11px;
}

@media (min-width: 1280px) {
  .automation-summary-item,
  .automation-summary-item:nth-child(2n) {
    border-right: 1px solid hsl(var(--border));
    border-bottom: 0;
  }

  .automation-summary-item:last-child {
    border-right: 0;
  }
}
</style>
