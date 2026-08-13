<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  ClipboardCheck,
  FileText,
  ListTodo,
  RefreshCw,
  X,
} from 'lucide-vue-next'

import { ApiError, isAbortError } from '@/api/client'
import { decideKnowledgeProposal, listKnowledgeProposals } from '@/api/knowledge'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type {
  KnowledgeProposal,
  KnowledgeProposalDecision,
  KnowledgeProposalExecutionStatus,
  KnowledgeProposalStatus,
} from '@/types/knowledge'

type ProposalFilter = 'ALL' | KnowledgeProposalStatus

const router = useRouter()
const appStore = useAppStore()
const emit = defineEmits<{
  openResource: [resourceId: string]
}>()
const proposals = ref<KnowledgeProposal[]>([])
const statusFilter = ref<ProposalFilter>('DRAFT')
const loading = ref(true)
const error = ref<ApiError>()
const busyProposalId = ref('')
const focusedProposalId = ref('')
let abortController: AbortController | undefined

const filters: Array<{ value: ProposalFilter; label: string }> = [
  { value: 'DRAFT', label: '待确认' },
  { value: 'CONFIRMED', label: '已执行' },
  { value: 'REJECTED', label: '已拒绝' },
  { value: 'ALL', label: '全部' },
]
const draftCount = computed(() => proposals.value.filter((proposal) => proposal.status === 'DRAFT').length)

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function proposalTypeMeta(type: KnowledgeProposal['proposalType']) {
  return type === 'TASK'
    ? { label: '任务', icon: ListTodo }
    : { label: '笔记', icon: FileText }
}

function statusMeta(status: KnowledgeProposalStatus) {
  if (status === 'CONFIRMED') return { label: '已确认', tone: 'green' as const }
  if (status === 'REJECTED') return { label: '已拒绝', tone: 'neutral' as const }
  return { label: '待确认', tone: 'amber' as const }
}

function executionMeta(status: KnowledgeProposalExecutionStatus) {
  if (status === 'SUCCEEDED') return { label: '执行成功', tone: 'green' as const }
  if (status === 'FAILED') return { label: '执行失败', tone: 'rose' as const }
  if (status === 'SKIPPED') return { label: '未执行', tone: 'neutral' as const }
  return { label: '等待决策', tone: 'blue' as const }
}

function formatDateTime(value?: string) {
  if (!value) return '未记录'
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function targetSummary(targetJson?: string) {
  if (!targetJson) return '未绑定业务上下文'
  try {
    const value = JSON.parse(targetJson) as Record<string, unknown>
    const targets: string[] = []
    if (value.projectId) targets.push(`项目 #${String(value.projectId)}`)
    if (value.areaId) targets.push(`领域 #${String(value.areaId)}`)
    if (value.resourceId) targets.push(`资料 #${String(value.resourceId)}`)
    if (Array.isArray(value.resourceIds)) {
      value.resourceIds.forEach((id) => targets.push(`资料 #${String(id)}`))
    }
    const embedded = Array.isArray(value.targets) ? value.targets : value.target ? [value.target] : []
    embedded.forEach((target) => {
      if (typeof target !== 'object' || target === null) return
      const row = target as Record<string, unknown>
      if (row.type && row.id) targets.push(`${String(row.type)} #${String(row.id)}`)
    })
    return [...new Set(targets)].join(' · ') || '已绑定业务上下文'
  } catch {
    return '上下文格式无法预览'
  }
}

function entityLabel(proposal: KnowledgeProposal) {
  if (proposal.executedEntityType === 'TASK') return `任务 #${proposal.executedEntityId}`
  if (proposal.executedEntityType === 'RESOURCE') return `资料 #${proposal.executedEntityId}`
  return `${proposal.executedEntityType ?? '实体'} #${proposal.executedEntityId ?? '-'}`
}

function entityActionLabel(proposal: KnowledgeProposal) {
  if (proposal.executedEntityType === 'TASK') return '前往今日任务'
  if (proposal.executedEntityType === 'RESOURCE') return '打开资料'
  return '查看执行结果'
}

function entityRoute(proposal: KnowledgeProposal) {
  if (!proposal.executedEntityId) return undefined
  if (proposal.executedEntityType === 'TASK') {
    return {
      path: '/today',
      query: { taskId: proposal.executedEntityId, source: 'ai-proposal' },
    }
  }
  if (proposal.executedEntityType === 'RESOURCE') {
    return {
      path: '/knowledge',
      query: { resourceId: proposal.executedEntityId },
    }
  }
  return undefined
}

async function focusProposal(proposalId?: string, controller?: AbortController) {
  if (!proposalId) return
  if (controller && abortController !== controller) return
  focusedProposalId.value = proposalId
  await nextTick()
  if (controller && abortController !== controller) return
  document.getElementById(`knowledge-proposal-${proposalId}`)?.scrollIntoView({
    behavior: 'smooth',
    block: 'center',
  })
}

async function loadProposals(focusId?: string) {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const requestedStatus = statusFilter.value
  loading.value = true
  error.value = undefined
  try {
    let nextProposals = await listKnowledgeProposals(
      requestedStatus === 'ALL' ? undefined : requestedStatus,
      controller.signal,
    )
    if (abortController !== controller) return
    if (focusId && !nextProposals.some((proposal) => proposal.id === focusId)) {
      statusFilter.value = 'ALL'
      nextProposals = await listKnowledgeProposals(undefined, controller.signal)
      if (abortController !== controller) return
    }
    proposals.value = nextProposals
    await focusProposal(focusId, controller)
  } catch (caught) {
    if (abortController !== controller || controller.signal.aborted || isAbortError(caught)) return
    error.value = toApiError(caught, '加载 AI 写入提案时发生未知错误')
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

async function decide(proposal: KnowledgeProposal, decision: KnowledgeProposalDecision) {
  if (proposal.status !== 'DRAFT' || busyProposalId.value) return
  busyProposalId.value = proposal.id
  try {
    const updated = await decideKnowledgeProposal(proposal.id, {
      decision,
      expectedVersion: proposal.version,
    })
    const index = proposals.value.findIndex((item) => item.id === proposal.id)
    if (decision === 'CONFIRM') {
      statusFilter.value = 'CONFIRMED'
      await loadProposals(updated.id)
    } else if (statusFilter.value === 'DRAFT' && index >= 0) {
      proposals.value.splice(index, 1)
    } else if (index >= 0) {
      proposals.value.splice(index, 1, updated)
    }
    appStore.showToast(
      decision === 'CONFIRM'
        ? updated.executionStatus === 'SUCCEEDED'
          ? `${proposalTypeMeta(updated.proposalType).label}已创建`
          : '提案已确认'
        : '提案已拒绝',
    )
  } catch (caught) {
    const apiError = toApiError(caught, '提案决策没有完成')
    appStore.showToast(apiError.message)
    if (apiError.status === 409 || apiError.code === 'QIXU_VERSION_CONFLICT') {
      await loadProposals(proposal.id)
    }
  } finally {
    busyProposalId.value = ''
  }
}

function selectFilter(filter: ProposalFilter) {
  if (statusFilter.value === filter) return
  statusFilter.value = filter
  focusedProposalId.value = ''
  loadProposals()
}

function openEntity(proposal: KnowledgeProposal) {
  if (proposal.executedEntityType === 'RESOURCE' && proposal.executedEntityId) {
    emit('openResource', proposal.executedEntityId)
    return
  }
  const route = entityRoute(proposal)
  if (route) {
    router.push(route)
  } else {
    appStore.showToast('当前实体类型暂未配置站内详情入口')
  }
}

defineExpose({ refresh: loadProposals })

onMounted(() => loadProposals())
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <AppCard class="overflow-hidden">
    <div class="border-b border-border p-4">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <ClipboardCheck :size="16" class="text-primary-strong" />
            <h2 class="text-sm font-bold text-ink">AI 写入提案</h2>
            <AppBadge v-if="statusFilter === 'DRAFT'" :tone="draftCount ? 'amber' : 'neutral'">
              {{ draftCount }} 待确认
            </AppBadge>
          </div>
          <p class="mt-1 text-xs leading-5 text-muted-foreground">
            AI 只生成草稿；确认后才会真正创建任务或笔记。
          </p>
        </div>
        <AppButton
          variant="icon"
          aria-label="刷新 AI 写入提案"
          title="刷新 AI 写入提案"
          :disabled="loading"
          @click="loadProposals()"
        >
          <RefreshCw :size="15" />
        </AppButton>
      </div>
      <div class="mt-3 inline-flex max-w-full overflow-x-auto rounded-md border border-border bg-background p-0.5" aria-label="提案状态筛选">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          class="h-7 shrink-0 rounded px-2.5 text-xs font-semibold transition-colors"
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

    <div
      v-if="error"
      class="flex items-start gap-2 border-b border-amber-200 bg-amber-soft px-4 py-3 text-xs leading-5 text-amber-strong"
      role="status"
    >
      <CircleAlert :size="15" class="mt-0.5 shrink-0" />
      <span>{{ error.message }}</span>
    </div>

    <div v-if="loading && !proposals.length" class="grid gap-2 p-4">
      <span v-for="index in 3" :key="index" class="h-24 animate-pulse rounded-md bg-muted" />
    </div>
    <div v-else-if="proposals.length" class="divide-y divide-border">
      <article
        v-for="proposal in proposals"
        :id="`knowledge-proposal-${proposal.id}`"
        :key="proposal.id"
        class="p-4 transition-colors"
        :class="focusedProposalId === proposal.id ? 'bg-primary-soft/55' : ''"
      >
        <div class="flex items-start gap-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-primary-strong">
            <component :is="proposalTypeMeta(proposal.proposalType).icon" :size="15" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <strong class="min-w-0 flex-1 truncate text-sm text-ink">
                {{ proposal.title || `${proposalTypeMeta(proposal.proposalType).label}提案` }}
              </strong>
              <AppBadge :tone="statusMeta(proposal.status).tone">
                {{ statusMeta(proposal.status).label }}
              </AppBadge>
            </div>
            <p class="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">
              {{ proposal.content }}
            </p>
            <p class="mt-2 truncate text-[10px] text-muted-foreground">
              {{ targetSummary(proposal.targetJson) }} · {{ formatDateTime(proposal.updatedAt) }}
            </p>

            <div v-if="proposal.status === 'DRAFT'" class="mt-3 flex flex-wrap gap-2">
              <AppButton
                size="sm"
                variant="primary"
                :disabled="busyProposalId === proposal.id"
                @click="decide(proposal, 'CONFIRM')"
              >
                <Check :size="14" />
                确认并创建{{ proposalTypeMeta(proposal.proposalType).label }}
              </AppButton>
              <AppButton
                size="sm"
                :disabled="busyProposalId === proposal.id"
                @click="decide(proposal, 'REJECT')"
              >
                <X :size="14" />
                拒绝
              </AppButton>
            </div>

            <div v-else class="mt-3 rounded-md bg-muted/65 px-3 py-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <AppBadge :tone="executionMeta(proposal.executionStatus).tone">
                    {{ executionMeta(proposal.executionStatus).label }}
                  </AppBadge>
                  <span v-if="proposal.executedEntityId" class="text-xs font-semibold text-ink">
                    {{ entityLabel(proposal) }}
                  </span>
                </div>
                <button
                  v-if="proposal.executionStatus === 'SUCCEEDED' && proposal.executedEntityId"
                  type="button"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
                  @click="openEntity(proposal)"
                >
                  {{ entityActionLabel(proposal) }}
                  <ArrowUpRight :size="13" />
                </button>
              </div>
              <p v-if="proposal.executionErrorCode" class="mt-2 break-all font-mono text-[10px] text-rose-strong">
                {{ proposal.executionErrorCode }}
              </p>
              <p v-else-if="proposal.executedAt" class="mt-2 text-[10px] text-muted-foreground">
                执行于 {{ formatDateTime(proposal.executedAt) }}
              </p>
            </div>
          </div>
        </div>
      </article>
    </div>
    <DomainEmptyState
      v-else
      :icon="ClipboardCheck"
      :title="statusFilter === 'DRAFT' ? '没有待确认的提案' : '当前筛选下没有提案'"
      description="知识问答产生写入建议后，会先进入这里等待你的明确决策。"
    />
  </AppCard>
</template>
