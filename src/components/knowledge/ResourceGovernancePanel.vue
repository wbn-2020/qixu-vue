<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  Archive,
  Check,
  CircleAlert,
  Clock3,
  FileClock,
  Fingerprint,
  History,
  PencilLine,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-vue-next'

import { ApiError, isAbortError } from '@/api/client'
import {
  archiveKnowledgeResource,
  getKnowledgeResource,
  getKnowledgeResourceDeletionRequest,
  listKnowledgeResourceVersions,
  requestKnowledgeResourceDeletion,
  updateKnowledgeResource,
} from '@/api/knowledge'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type {
  KnowledgeDeletionEvidence,
  KnowledgeDeletionEvidenceStatus,
  KnowledgeDeletionRequest,
  KnowledgeDeletionRequestStatus,
  KnowledgeResource,
  KnowledgeResourceStatus,
  KnowledgeResourceVersion,
} from '@/types/knowledge'

type PanelTab = 'VERSIONS' | 'EDIT' | 'GOVERNANCE'

const props = defineProps<{
  resource: KnowledgeResource
}>()

const emit = defineEmits<{
  close: []
  updated: [resource: KnowledgeResource]
}>()

const appStore = useAppStore()
const activeTab = ref<PanelTab>('VERSIONS')
const versions = ref<KnowledgeResourceVersion[]>([])
const deletionRequest = ref<KnowledgeDeletionRequest>()
const loading = ref(false)
const historyError = ref('')
const deletionError = ref('')
const updateBusy = ref(false)
const archiveBusy = ref(false)
const deletionBusy = ref(false)
const refreshingDeletion = ref(false)
const archiveConfirmationOpen = ref(false)
const deletionConfirmationOpen = ref(false)
const titleDraft = ref('')
const contentDraft = ref('')
let abortController: AbortController | undefined
let versionsAbortController: AbortController | undefined
let deletionAbortController: AbortController | undefined

const tabs: Array<{ value: PanelTab; label: string }> = [
  { value: 'VERSIONS', label: '版本历史' },
  { value: 'EDIT', label: '生成新版本' },
  { value: 'GOVERNANCE', label: '归档与删除' },
]

const canEdit = computed(() => props.resource.status === 'ACTIVE')
const canArchive = computed(() => props.resource.status === 'ACTIVE')
const canRequestDeletion = computed(
  () => props.resource.status === 'ARCHIVED' && !deletionRequest.value,
)
const hashSummary = computed(() => shortenHash(props.resource.currentContentHash))

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function shortenHash(value?: string) {
  if (!value) return '未生成'
  return value.length > 16 ? `${value.slice(0, 12)}…${value.slice(-4)}` : value
}

function formatDateTime(value?: string) {
  if (!value) return '未记录'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function resourceStatusMeta(status: KnowledgeResourceStatus) {
  if (status === 'ACTIVE') return { label: '使用中', tone: 'green' as const }
  if (status === 'ARCHIVED') return { label: '已归档', tone: 'neutral' as const }
  if (status === 'DELETION_PENDING') return { label: '清理处理中', tone: 'amber' as const }
  return { label: '已逻辑删除', tone: 'neutral' as const }
}

function deletionStatusMeta(status: KnowledgeDeletionRequestStatus) {
  if (status === 'PROCESSING') {
    return {
      label: '处理中',
      tone: 'blue' as const,
      description: '后台正在依次清理各检索 Provider 中的索引或向量引用。',
    }
  }
  if (status === 'FAILED') {
    return {
      label: '处理失败',
      tone: 'rose' as const,
      description: '至少一个 Provider 未完成清理，后台任务可依据错误证据重试。',
    }
  }
  if (status === 'COMPLETED') {
    return {
      label: '已完成',
      tone: 'green' as const,
      description: 'Provider 引用已按证据完成处理，资料已标记为逻辑删除。',
    }
  }
  return {
    label: '等待处理',
    tone: 'amber' as const,
    description: '删除请求已进入队列，等待后台清理任务领取。',
  }
}

function evidenceStatusMeta(status: KnowledgeDeletionEvidenceStatus) {
  if (status === 'SUCCEEDED') return { label: '清理成功', tone: 'green' as const }
  if (status === 'FAILED') return { label: '清理失败', tone: 'rose' as const }
  if (status === 'SKIPPED') return { label: '无需处理', tone: 'neutral' as const }
  return { label: '等待处理', tone: 'amber' as const }
}

function creatorLabel(value: KnowledgeResourceVersion['createdByType']) {
  if (value === 'AI') return 'AI 写入'
  if (value === 'IMPORT') return '导入'
  if (value === 'SYSTEM') return '系统'
  return '手动编辑'
}

function operationLabel(value: string) {
  const labels: Record<string, string> = {
    DELETE_INDEX: '删除检索索引',
    DELETE_VECTOR: '删除向量引用',
    REMOVE_INDEX: '移除检索索引',
    REMOVE_VECTOR: '移除向量引用',
  }
  return labels[value] ?? value
}

function resetDraft() {
  titleDraft.value = props.resource.title
  contentDraft.value = ''
}

async function loadVersions(parentSignal?: AbortSignal) {
  versionsAbortController?.abort()
  const controller = new AbortController()
  versionsAbortController = controller
  const resourceId = props.resource.id
  const abortFromParent = () => controller.abort()
  parentSignal?.addEventListener('abort', abortFromParent, { once: true })
  historyError.value = ''
  try {
    const nextVersions = await listKnowledgeResourceVersions(resourceId, controller.signal)
    if (versionsAbortController !== controller) return
    versions.value = nextVersions
  } catch (caught) {
    if (
      versionsAbortController !== controller ||
      controller.signal.aborted ||
      isAbortError(caught)
    ) return
    historyError.value = toApiError(caught, '版本历史加载失败').message
  } finally {
    parentSignal?.removeEventListener('abort', abortFromParent)
    if (versionsAbortController === controller) {
      versionsAbortController = undefined
    }
  }
}

async function loadDeletionRequest(parentSignal?: AbortSignal, notify = false) {
  deletionAbortController?.abort()
  const controller = new AbortController()
  deletionAbortController = controller
  const resourceId = props.resource.id
  const abortFromParent = () => controller.abort()
  parentSignal?.addEventListener('abort', abortFromParent, { once: true })
  deletionError.value = ''
  try {
    const nextDeletionRequest = await getKnowledgeResourceDeletionRequest(
      resourceId,
      controller.signal,
    )
    if (deletionAbortController !== controller) return
    deletionRequest.value = nextDeletionRequest
    if (notify) appStore.showToast('删除处理状态已刷新')
  } catch (caught) {
    if (
      deletionAbortController !== controller ||
      controller.signal.aborted ||
      isAbortError(caught)
    ) return
    const apiError = toApiError(caught, '删除证据加载失败')
    if (apiError.code === 'QIXU_NOT_FOUND') {
      deletionRequest.value = undefined
      return
    }
    deletionError.value = apiError.message
    if (notify) appStore.showToast(apiError.message)
  } finally {
    parentSignal?.removeEventListener('abort', abortFromParent)
    if (deletionAbortController === controller) {
      deletionAbortController = undefined
    }
  }
}

async function loadPanel() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  loading.value = true
  versions.value = []
  deletionRequest.value = undefined
  resetDraft()
  try {
    await Promise.all([
      loadVersions(controller.signal),
      loadDeletionRequest(controller.signal),
    ])
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

async function submitUpdate() {
  const title = titleDraft.value.trim()
  const content = contentDraft.value.trim()
  if (!title || !content) {
    appStore.showToast('标题和完整新版正文不能为空')
    return
  }
  updateBusy.value = true
  try {
    const updated = await updateKnowledgeResource(props.resource.id, {
      title,
      content,
      sourceType: props.resource.sourceType,
      collectionId: props.resource.collectionId,
      expectedVersion: props.resource.version,
    })
    emit('updated', updated)
    titleDraft.value = updated.title
    contentDraft.value = ''
    await loadVersions()
    activeTab.value = 'VERSIONS'
    appStore.showToast(`已生成资料 v${updated.currentVersionNumber ?? '-'}，旧版本保持可追溯`)
  } catch (caught) {
    const apiError = toApiError(caught, '新版本保存失败')
    appStore.showToast(apiError.message)
    if (apiError.status === 409 || ['QIXU_CONFLICT', 'QIXU_VERSION_CONFLICT'].includes(apiError.code)) {
      try {
        emit('updated', await getKnowledgeResource(props.resource.id))
      } catch {
        // The original conflict message is more useful than a secondary refresh error.
      }
    }
  } finally {
    updateBusy.value = false
  }
}

async function confirmArchive() {
  archiveBusy.value = true
  try {
    await archiveKnowledgeResource(props.resource.id, props.resource.version)
    emit('updated', {
      ...props.resource,
      status: 'ARCHIVED',
      version: props.resource.version + 1,
    })
    archiveConfirmationOpen.value = false
    activeTab.value = 'GOVERNANCE'
    appStore.showToast('资料已归档，现在可以申请清理 Provider 引用')
  } catch (caught) {
    const apiError = toApiError(caught, '资料归档失败')
    appStore.showToast(apiError.message)
  } finally {
    archiveBusy.value = false
  }
}

async function confirmDeletionRequest() {
  deletionBusy.value = true
  try {
    deletionRequest.value = await requestKnowledgeResourceDeletion(
      props.resource.id,
      props.resource.version,
    )
    emit('updated', {
      ...props.resource,
      status: 'DELETION_PENDING',
      version: props.resource.version + 1,
    })
    deletionConfirmationOpen.value = false
    appStore.showToast('删除请求已进入后台清理队列')
  } catch (caught) {
    const apiError = toApiError(caught, '删除请求提交失败')
    appStore.showToast(apiError.message)
  } finally {
    deletionBusy.value = false
  }
}

async function refreshDeletion() {
  refreshingDeletion.value = true
  try {
    await loadDeletionRequest(undefined, true)
    if (deletionRequest.value?.status === 'COMPLETED' && props.resource.status !== 'DELETED') {
      emit('updated', {
        ...props.resource,
        status: 'DELETED',
        version: props.resource.version + 1,
      })
    }
  } finally {
    refreshingDeletion.value = false
  }
}

function evidenceKey(evidence: KnowledgeDeletionEvidence) {
  return `${evidence.providerCode}:${evidence.operationType}:${evidence.id}`
}

watch(
  () => props.resource.id,
  () => {
    activeTab.value = 'VERSIONS'
    archiveConfirmationOpen.value = false
    deletionConfirmationOpen.value = false
    loadPanel()
  },
  { immediate: true },
)

watch(
  () => props.resource.title,
  (title) => {
    if (!contentDraft.value) titleDraft.value = title
  },
)

onBeforeUnmount(() => {
  abortController?.abort()
  versionsAbortController?.abort()
  deletionAbortController?.abort()
})
</script>

<template>
  <AppCard class="overflow-hidden">
    <header class="border-b border-border bg-muted/45 px-4 py-4 sm:px-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <FileClock :size="17" class="text-primary-strong" />
            <h3 class="max-w-xl truncate text-sm font-bold text-ink">{{ resource.title }}</h3>
            <AppBadge :tone="resourceStatusMeta(resource.status).tone">
              {{ resourceStatusMeta(resource.status).label }}
            </AppBadge>
          </div>
          <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span class="inline-flex items-center gap-1">
              <History :size="13" />
              当前 v{{ resource.currentVersionNumber ?? '-' }}
            </span>
            <span class="inline-flex min-w-0 items-center gap-1 font-mono" :title="resource.currentContentHash">
              <Fingerprint :size="13" class="shrink-0" />
              {{ hashSummary }}
            </span>
          </div>
        </div>
        <AppButton variant="icon" aria-label="关闭资料详情" title="关闭资料详情" @click="emit('close')">
          <X :size="16" />
        </AppButton>
      </div>

      <div class="mt-4 inline-flex max-w-full overflow-x-auto rounded-md border border-border bg-background p-0.5">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          class="h-8 shrink-0 rounded px-3 text-xs font-semibold transition-colors"
          :class="
            activeTab === tab.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-ink'
          "
          :aria-pressed="activeTab === tab.value"
          @click="activeTab = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>
    </header>

    <div v-if="activeTab === 'VERSIONS'" class="p-4 sm:p-5">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h4 class="text-sm font-bold text-ink">不可变版本记录</h4>
          <p class="mt-1 text-xs leading-5 text-muted-foreground">
            每次编辑都会创建新版本；问答引用通过版本 ID、版本号和内容哈希保持稳定。
          </p>
        </div>
        <AppBadge tone="blue">{{ versions.length }} 个版本</AppBadge>
      </div>

      <div v-if="historyError" class="mt-4 flex items-start gap-2 rounded-md bg-rose-soft p-3 text-xs text-rose-strong">
        <CircleAlert :size="15" class="mt-0.5 shrink-0" />
        <span>{{ historyError }}</span>
      </div>
      <div v-else-if="loading && !versions.length" class="mt-4 grid gap-2">
        <span v-for="index in 3" :key="index" class="h-16 animate-pulse rounded-md bg-muted" />
      </div>
      <div v-else-if="versions.length" class="mt-4 divide-y divide-border border-y border-border">
        <article v-for="version in versions" :key="version.id" class="flex items-start gap-3 py-3.5">
          <span class="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-xs font-bold text-primary-strong">
            v{{ version.versionNumber }}
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <strong class="min-w-0 truncate text-sm text-ink">{{ version.title }}</strong>
              <AppBadge v-if="version.id === resource.currentVersionId" tone="green">当前</AppBadge>
              <AppBadge tone="neutral">{{ creatorLabel(version.createdByType) }}</AppBadge>
            </div>
            <div class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>{{ formatDateTime(version.createdAt) }}</span>
              <span class="font-mono" :title="version.contentHash">
                SHA-256 {{ shortenHash(version.contentHash) }}
              </span>
            </div>
          </div>
        </article>
      </div>
      <p v-else class="mt-4 rounded-md bg-muted p-4 text-center text-xs text-muted-foreground">
        暂无可展示的版本记录。
      </p>
    </div>

    <div v-else-if="activeTab === 'EDIT'" class="p-4 sm:p-5">
      <div class="flex items-start gap-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-md bg-blue-soft text-blue-strong">
          <PencilLine :size="17" />
        </span>
        <div>
          <h4 class="text-sm font-bold text-ink">编辑并生成新版本</h4>
          <p class="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
            当前接口不回传已保存正文。请提交完整的新版正文，保存后会生成新版本并重建当前检索片段。
          </p>
        </div>
      </div>

      <div v-if="!canEdit" class="mt-4 flex items-start gap-2 rounded-md bg-amber-soft p-3 text-xs leading-5 text-amber-strong">
        <CircleAlert :size="15" class="mt-0.5 shrink-0" />
        <span>只有使用中的资料可以生成新版本；归档或进入删除流程后内容保持冻结。</span>
      </div>
      <form v-else class="mt-4 grid gap-3" @submit.prevent="submitUpdate">
        <label class="grid gap-1.5 text-xs font-semibold text-ink">
          资料标题
          <input
            v-model="titleDraft"
            class="h-10 rounded-md border border-input bg-background px-3 text-sm font-normal outline-none"
            maxlength="240"
            autocomplete="off"
          />
        </label>
        <label class="grid gap-1.5 text-xs font-semibold text-ink">
          完整新版正文
          <textarea
            v-model="contentDraft"
            class="min-h-48 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm font-normal leading-6 outline-none"
            placeholder="粘贴完整的新版本正文。这里不是增量备注，提交内容会成为新的当前版本。"
          />
        </label>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs text-muted-foreground">
            保存基于资料记录版本 {{ resource.version }} 做并发校验。
          </p>
          <AppButton variant="primary" type="submit" :disabled="updateBusy">
            <Save :size="15" />
            保存为 v{{ (resource.currentVersionNumber ?? 0) + 1 }}
          </AppButton>
        </div>
      </form>
    </div>

    <div v-else class="p-4 sm:p-5">
      <div class="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(300px,1.18fr)]">
        <section>
          <div class="flex items-start gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-md bg-amber-soft text-amber-strong">
              <Archive :size="17" />
            </span>
            <div>
              <h4 class="text-sm font-bold text-ink">归档资料</h4>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">
                归档会停止资料参与当前检索，并冻结内容。归档后才允许申请 Provider 引用清理。
              </p>
            </div>
          </div>

          <div v-if="canArchive && !archiveConfirmationOpen" class="mt-4">
            <AppButton @click="archiveConfirmationOpen = true">
              <Archive :size="15" />
              归档资料
            </AppButton>
          </div>
          <div v-else-if="archiveConfirmationOpen" class="mt-4 rounded-md border border-amber-200 bg-amber-soft p-3">
            <strong class="text-xs text-amber-strong">确认归档“{{ resource.title }}”？</strong>
            <p class="mt-1 text-xs leading-5 text-amber-strong/90">
              归档后不能继续编辑或参与当前知识检索。
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <AppButton size="sm" variant="primary" :disabled="archiveBusy" @click="confirmArchive">
                <Check :size="14" />
                确认归档
              </AppButton>
              <AppButton size="sm" :disabled="archiveBusy" @click="archiveConfirmationOpen = false">
                取消
              </AppButton>
            </div>
          </div>
          <div v-else class="mt-4 rounded-md bg-muted p-3 text-xs leading-5 text-muted-foreground">
            资料当前状态为“{{ resourceStatusMeta(resource.status).label }}”，归档入口已关闭。
          </div>

          <div class="my-5 border-t border-border" />

          <div class="flex items-start gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-md bg-rose-soft text-rose-strong">
              <Trash2 :size="17" />
            </span>
            <div>
              <h4 class="text-sm font-bold text-ink">申请删除处理</h4>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">
                请求会异步清理检索 Provider 中的索引或向量引用，最终将资料标记为逻辑删除。
              </p>
            </div>
          </div>

          <div v-if="canRequestDeletion && !deletionConfirmationOpen" class="mt-4">
            <AppButton @click="deletionConfirmationOpen = true">
              <Trash2 :size="15" />
              申请删除处理
            </AppButton>
          </div>
          <div v-else-if="deletionConfirmationOpen" class="mt-4 rounded-md border border-rose-200 bg-rose-soft p-3">
            <strong class="text-xs text-rose-strong">确认提交删除请求？</strong>
            <p class="mt-1 text-xs leading-5 text-rose-strong/90">
              历史版本与审计证据仍会保留，用于稳定引用、追溯和恢复判断；这不是物理清除原始历史。
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <AppButton size="sm" variant="primary" :disabled="deletionBusy" @click="confirmDeletionRequest">
                <Check :size="14" />
                确认提交
              </AppButton>
              <AppButton size="sm" :disabled="deletionBusy" @click="deletionConfirmationOpen = false">
                取消
              </AppButton>
            </div>
          </div>
          <p
            v-else-if="resource.status === 'ACTIVE'"
            class="mt-4 rounded-md bg-muted p-3 text-xs leading-5 text-muted-foreground"
          >
            请先完成归档，系统才会开放删除请求。
          </p>
        </section>

        <section class="border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <ShieldCheck :size="17" class="text-primary-strong" />
                <h4 class="text-sm font-bold text-ink">Provider 清理证据</h4>
                <AppBadge v-if="deletionRequest" :tone="deletionStatusMeta(deletionRequest.status).tone">
                  {{ deletionStatusMeta(deletionRequest.status).label }}
                </AppBadge>
              </div>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">
                每个 Provider 独立记录操作结果，便于失败定位和后续重试。
              </p>
            </div>
            <AppButton
              v-if="deletionRequest"
              variant="icon"
              aria-label="刷新删除证据"
              title="刷新删除证据"
              :disabled="refreshingDeletion"
              @click="refreshDeletion"
            >
              <RefreshCw :size="15" />
            </AppButton>
          </div>

          <div v-if="deletionError" class="mt-4 flex items-start gap-2 rounded-md bg-rose-soft p-3 text-xs text-rose-strong">
            <CircleAlert :size="15" class="mt-0.5 shrink-0" />
            <span>{{ deletionError }}</span>
          </div>
          <div v-else-if="deletionRequest" class="mt-4">
            <div class="rounded-md bg-muted p-3">
              <p class="text-xs font-semibold text-ink">
                {{ deletionStatusMeta(deletionRequest.status).description }}
              </p>
              <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span class="inline-flex items-center gap-1">
                  <Clock3 :size="12" />
                  {{ formatDateTime(deletionRequest.requestedAt) }}
                </span>
                <span>尝试 {{ deletionRequest.attemptCount }} 次</span>
                <span>目标版本 #{{ deletionRequest.resourceVersionId }}</span>
              </div>
              <p
                v-if="deletionRequest.lastErrorMessage"
                class="mt-2 break-words text-xs leading-5 text-rose-strong"
              >
                {{ deletionRequest.lastErrorCode }} · {{ deletionRequest.lastErrorMessage }}
              </p>
            </div>

            <div v-if="deletionRequest.evidence.length" class="mt-3 divide-y divide-border border-y border-border">
              <article
                v-for="evidence in deletionRequest.evidence"
                :key="evidenceKey(evidence)"
                class="py-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <strong class="text-xs text-ink">{{ evidence.providerCode }}</strong>
                    <span class="ml-2 text-[11px] text-muted-foreground">
                      {{ operationLabel(evidence.operationType) }}
                    </span>
                  </div>
                  <AppBadge :tone="evidenceStatusMeta(evidence.status).tone">
                    {{ evidenceStatusMeta(evidence.status).label }}
                  </AppBadge>
                </div>
                <p
                  v-if="evidence.evidenceRef"
                  class="mt-2 break-all font-mono text-[11px] leading-5 text-muted-foreground"
                >
                  证据：{{ evidence.evidenceRef }}
                </p>
                <p
                  v-if="evidence.errorMessage"
                  class="mt-2 break-words text-xs leading-5 text-rose-strong"
                >
                  {{ evidence.errorCode }} · {{ evidence.errorMessage }}
                </p>
              </article>
            </div>
            <p v-else class="mt-3 text-xs leading-5 text-muted-foreground">
              后台任务尚未生成 Provider 证据，刷新后可查看最新进度。
            </p>
          </div>
          <div v-else class="mt-4 rounded-md bg-muted p-4 text-center">
            <ShieldCheck :size="23" class="mx-auto text-primary-strong" />
            <p class="mt-2 text-xs font-semibold text-ink">尚未提交删除请求</p>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">
              资料归档并确认申请后，这里会展示请求状态和每个 Provider 的处理证据。
            </p>
          </div>

          <div class="mt-4 flex items-start gap-2 rounded-md bg-blue-soft p-3 text-xs leading-5 text-blue-strong">
            <ShieldCheck :size="15" class="mt-0.5 shrink-0" />
            <span>逻辑删除只停止业务访问并清理外部索引引用，不代表物理销毁不可变版本或审计记录。</span>
          </div>
        </section>
      </div>
    </div>
  </AppCard>
</template>
