<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  ArchiveRestore,
  Boxes,
  CheckCircle2,
  CircleAlert,
  CloudCog,
  DatabaseBackup,
  GitCommitHorizontal,
  HardDriveDownload,
  ListFilter,
  Pause,
  PackageCheck,
  Play,
  Plus,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  TestTubeDiagonal,
  TimerReset,
} from 'lucide-vue-next'

import {
  createBackupRecord,
  createReleaseRecord,
  getOperationOverview,
  listBackupRecords,
  listOperationJobs,
  listReleaseRecords,
  updateBackupRecord,
  updateReleaseRecord,
} from '@/api/operations'
import {
  createStorageMigration,
  getStorageMigration,
  getStorageStatus,
  listStorageMigrations,
  pauseStorageMigration,
  resumeStorageMigration,
  verifyStorageMigration,
} from '@/api/storage'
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
  BackupRecord,
  BackupStatus,
  BackupType,
  BackupVerificationStatus,
  OperationJob,
  OperationJobStatus,
  OperationOverview,
  ReleaseEnvironment,
  ReleaseRecord,
  ReleaseStatus,
} from '@/types/operations'
import type {
  StorageMigration,
  StorageProviderStatus,
  StorageStatus,
} from '@/types/storage'
import { parseValidDate } from '@/utils/safeValues'

type ViewMode = 'OVERVIEW' | 'JOBS' | 'STORAGE' | 'RELEASES' | 'BACKUPS'

const appStore = useAppStore()
const overview = ref<OperationOverview>()
const jobs = ref<OperationJob[]>()
const releases = ref<ReleaseRecord[]>()
const backups = ref<BackupRecord[]>()
const storageStatus = ref<StorageStatus>()
const storageMigrations = ref<StorageMigration[]>()
const selectedStorageMigration = ref<StorageMigration>()
const loading = ref(true)
const refreshing = ref(false)
const saving = ref(false)
const error = ref<ApiError>()
const mode = ref<ViewMode>('OVERVIEW')
const jobStatus = ref<OperationJobStatus | ''>('')
const jobType = ref('')
const showReleaseForm = ref(false)
const showBackupForm = ref(false)
const verifyingBackupId = ref<string>()
let abortController: AbortController | undefined
let jobsAbortController: AbortController | undefined
let jobsRequestRevision = 0

const releaseForm = reactive({
  versionLabel: '',
  commitRef: '',
  artifactDigest: '',
  environmentCode: 'TEST' as ReleaseEnvironment,
  notes: '',
})

const backupForm = reactive({
  backupType: 'FULL' as BackupType,
  storageProvider: 'LOCAL',
  locatorHint: '',
  notes: '',
})

const backupEvidenceForm = reactive({
  sizeBytes: '',
  sha256: '',
  notes: '',
})

const storageMigrationForm = reactive({
  sourceProvider: 'LOCAL',
  targetProvider: 'OSS',
  dryRun: true,
  batchSize: 10,
  includeArchived: false,
})

const statusCounts = computed(() => ({
  queued: overview.value?.jobsByStatus.QUEUED ?? 0,
  running: overview.value?.jobsByStatus.RUNNING ?? 0,
  failed: overview.value?.jobsByStatus.FAILED ?? 0,
  succeeded: overview.value?.jobsByStatus.SUCCEEDED ?? 0,
}))

const activeJobs = computed(() => statusCounts.value.queued + statusCounts.value.running)

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError
    ? caught
    : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function formatTime(value?: string) {
  if (!value) return '未记录'
  const date = parseValidDate(value)
  if (!date) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

function formatBytes(value?: number) {
  if (value === undefined || value === null) return '未记录'
  if (value < 1024) return `${value} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = value / 1024
  let index = 0
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index += 1
  }
  return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[index]}`
}

function badgeTone(status?: string) {
  if (status === 'SUCCEEDED' || status === 'DEPLOYED' || status === 'PASSED' || status === 'READY_TO_VERIFY') return 'green' as const
  if (status === 'FAILED' || status === 'DOWN') return 'rose' as const
  if (status === 'RUNNING' || status === 'PREPARING' || status === 'VERIFYING' || status === 'COPYING') return 'blue' as const
  if (status === 'QUEUED' || status === 'PLANNED' || status === 'PAUSED' || status === 'VERIFY_PENDING') return 'amber' as const
  return 'neutral' as const
}

function statusLabel(status?: string) {
  const labels: Record<string, string> = {
    QUEUED: '排队中',
    RUNNING: '运行中',
    SUCCEEDED: '已成功',
    FAILED: '失败',
    CANCELLED: '已取消',
    PLANNED: '已计划',
    PREPARING: '准备中',
    DEPLOYED: '已部署',
    ROLLED_BACK: '已回滚',
    NOT_VERIFIED: '未验证',
    VERIFYING: '验证中',
    PASSED: '验证通过',
    READY_TO_VERIFY: '待整体验证',
    PAUSED: '已暂停',
    PENDING: '待处理',
    COPYING: '复制中',
    COPIED: '已复制',
    VERIFY_PENDING: '待验证',
    DRY_RUN: '盘点完成',
  }
  return status ? labels[status] ?? status : '未记录'
}

function releaseEnvironmentLabel(value: ReleaseEnvironment) {
  return {
    LOCAL: '本地',
    TEST: '测试',
    STAGING: '预发布',
    PRODUCTION: '生产',
  }[value]
}

function backupTypeLabel(value: BackupType) {
  return {
    FULL: '完整备份',
    DATABASE: '数据库',
    FILES: '文件对象',
    CONFIG: '配置元数据',
  }[value]
}

function shortDigest(value?: string) {
  if (!value) return '未登记'
  return value.length > 18 ? `${value.slice(0, 10)}...${value.slice(-6)}` : value
}

async function loadAll(quiet = false) {
  abortController?.abort()
  const controller = new AbortController()
  const requestedJobsRevision = ++jobsRequestRevision
  abortController = controller
  if (quiet) refreshing.value = true
  else loading.value = true
  error.value = undefined
  try {
    const [nextOverview, nextJobs, nextReleases, nextBackups, nextStorageStatus, nextStorageMigrations] = await Promise.all([
      getOperationOverview(controller.signal),
      listOperationJobs({ status: jobStatus.value || undefined, jobType: jobType.value || undefined }, controller.signal),
      listReleaseRecords(30, controller.signal),
      listBackupRecords(30, controller.signal),
      getStorageStatus(controller.signal),
      listStorageMigrations(30, controller.signal),
    ])
    if (abortController !== controller || controller.signal.aborted) return
    overview.value = nextOverview
    if (jobsRequestRevision === requestedJobsRevision) {
      jobs.value = nextJobs
    }
    releases.value = nextReleases
    backups.value = nextBackups
    storageStatus.value = nextStorageStatus
    storageMigrations.value = nextStorageMigrations
    if (selectedStorageMigration.value) {
      selectedStorageMigration.value = nextStorageMigrations.find(
        migration => migration.id === selectedStorageMigration.value?.id,
      )
    }
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    if (abortController !== controller || controller.signal.aborted) return
    error.value = toApiError(caught, '加载系统运维状态时发生未知错误')
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
      refreshing.value = false
    }
  }
}

function providerLabel(provider: StorageProviderStatus) {
  if (provider.active) return '当前写入'
  if (!provider.enabled) return '未启用'
  if (!provider.configured) return '待配置'
  return '可用'
}

async function submitStorageMigration() {
  saving.value = true
  try {
    const migration = await createStorageMigration({
      sourceProvider: storageMigrationForm.sourceProvider,
      targetProvider: storageMigrationForm.targetProvider,
      dryRun: storageMigrationForm.dryRun,
      batchSize: storageMigrationForm.batchSize,
      includeArchived: storageMigrationForm.includeArchived,
    })
    selectedStorageMigration.value = migration
    appStore.showToast(
      migration.dryRun
        ? '存储盘点已生成，不会复制、切换或删除对象'
        : '存储迁移已排队，源对象会始终保留',
    )
    await loadAll(true)
    await openStorageMigration(migration)
  } catch (caught) {
    const apiError = toApiError(caught, '创建存储迁移时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

async function openStorageMigration(migration: StorageMigration) {
  try {
    selectedStorageMigration.value = await getStorageMigration(migration.id)
  } catch (caught) {
    const apiError = toApiError(caught, '加载存储迁移详情时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  }
}

async function runStorageAction(
  migration: StorageMigration,
  action: 'pause' | 'resume' | 'verify',
) {
  saving.value = true
  try {
    const next = action === 'pause'
      ? await pauseStorageMigration(migration.id)
      : action === 'resume'
        ? await resumeStorageMigration(migration.id)
        : await verifyStorageMigration(migration.id)
    selectedStorageMigration.value = next
    appStore.showToast({
      pause: '存储迁移已请求暂停',
      resume: '存储迁移已重新排队',
      verify: '存储整体验证已排队，验证成功后才切换文件指针',
    }[action])
    await loadAll(true)
    await openStorageMigration(next)
  } catch (caught) {
    const apiError = toApiError(caught, '更新存储迁移时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

async function loadJobs() {
  jobsAbortController?.abort()
  const controller = new AbortController()
  const requestRevision = ++jobsRequestRevision
  jobsAbortController = controller
  try {
    const nextJobs = await listOperationJobs({
      status: jobStatus.value || undefined,
      jobType: jobType.value || undefined,
    }, controller.signal)
    if (
      jobsAbortController !== controller ||
      controller.signal.aborted ||
      jobsRequestRevision !== requestRevision
    ) {
      return
    }
    jobs.value = nextJobs
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    if (jobsAbortController !== controller || controller.signal.aborted) return
    const apiError = toApiError(caught, '加载后台任务时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    if (jobsAbortController === controller) {
      jobsAbortController = undefined
    }
  }
}

async function submitRelease() {
  saving.value = true
  try {
    await createReleaseRecord({
      versionLabel: releaseForm.versionLabel.trim(),
      commitRef: releaseForm.commitRef.trim() || undefined,
      artifactDigest: releaseForm.artifactDigest.trim() || undefined,
      environmentCode: releaseForm.environmentCode,
      notes: releaseForm.notes.trim() || undefined,
    })
    Object.assign(releaseForm, {
      versionLabel: '',
      commitRef: '',
      artifactDigest: '',
      environmentCode: 'TEST',
      notes: '',
    })
    showReleaseForm.value = false
    appStore.showToast('发布计划已登记，尚未执行任何部署动作')
    await loadAll(true)
  } catch (caught) {
    const apiError = toApiError(caught, '创建发布记录时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

async function submitBackup() {
  saving.value = true
  try {
    await createBackupRecord({
      backupType: backupForm.backupType,
      storageProvider: backupForm.storageProvider.trim(),
      locatorHint: backupForm.locatorHint.trim() || undefined,
      notes: backupForm.notes.trim() || undefined,
    })
    Object.assign(backupForm, {
      backupType: 'FULL',
      storageProvider: 'LOCAL',
      locatorHint: '',
      notes: '',
    })
    showBackupForm.value = false
    appStore.showToast('备份计划已登记，尚未执行备份或读取文件')
    await loadAll(true)
  } catch (caught) {
    const apiError = toApiError(caught, '创建备份记录时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

async function transitionRelease(record: ReleaseRecord, status: ReleaseStatus) {
  saving.value = true
  try {
    await updateReleaseRecord(record.id, {
      expectedVersion: record.version,
      status,
      notes: record.notes,
    })
    appStore.showToast(`发布记录已更新为“${statusLabel(status)}”`)
    await loadAll(true)
  } catch (caught) {
    const apiError = toApiError(caught, '更新发布记录时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

async function transitionBackup(
  record: BackupRecord,
  status: BackupStatus,
  verificationStatus: BackupVerificationStatus,
  evidence?: { sizeBytes?: number; sha256?: string; notes?: string },
) {
  saving.value = true
  try {
    await updateBackupRecord(record.id, {
      expectedVersion: record.version,
      status,
      verificationStatus,
      sizeBytes: evidence?.sizeBytes ?? record.sizeBytes,
      sha256: evidence?.sha256 ?? record.sha256,
      notes: evidence?.notes ?? record.notes,
    })
    appStore.showToast('备份证据状态已更新')
    if (verificationStatus === 'PASSED' || verificationStatus === 'FAILED') {
      verifyingBackupId.value = undefined
    }
    await loadAll(true)
  } catch (caught) {
    const apiError = toApiError(caught, '更新备份记录时发生未知错误')
    appStore.showToast(`${apiError.message}${apiError.traceId ? ` · ${apiError.traceId}` : ''}`)
  } finally {
    saving.value = false
  }
}

function openBackupEvidence(record: BackupRecord) {
  verifyingBackupId.value = verifyingBackupId.value === record.id ? undefined : record.id
  backupEvidenceForm.sizeBytes = record.sizeBytes?.toString() ?? ''
  backupEvidenceForm.sha256 = record.sha256 ?? ''
  backupEvidenceForm.notes = record.notes ?? ''
}

async function submitBackupEvidence(
  record: BackupRecord,
  verificationStatus: Extract<BackupVerificationStatus, 'PASSED' | 'FAILED'>,
) {
  const parsedSize = Number(backupEvidenceForm.sizeBytes)
  const sha256 = backupEvidenceForm.sha256.trim()
  if (verificationStatus === 'PASSED'
    && (!Number.isSafeInteger(parsedSize) || parsedSize <= 0 || !/^[0-9a-fA-F]{64}$/.test(sha256))) {
    appStore.showToast('验证通过前请填写正整数文件大小和 64 位 SHA-256')
    return
  }
  await transitionBackup(record, 'SUCCEEDED', verificationStatus, {
    sizeBytes: Number.isSafeInteger(parsedSize) && parsedSize > 0 ? parsedSize : undefined,
    sha256: sha256 || undefined,
    notes: backupEvidenceForm.notes.trim() || undefined,
  })
}

onMounted(loadAll)
onBeforeUnmount(() => {
  abortController?.abort()
  jobsAbortController?.abort()
})
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader
      title="系统运维"
      description="集中查看后台任务、构建版本、发布计划与备份证据。页面只记录和观测，不直接执行服务器命令。"
    >
      <template #actions>
        <AppButton variant="icon" aria-label="刷新运维状态" title="刷新运维状态" :disabled="refreshing" @click="loadAll(true)">
          <RefreshCw :size="16" :class="{ 'animate-spin': refreshing }" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !overview" />
    <PageError v-else-if="error && !overview" :message="error.message" :trace-id="error.traceId" @retry="loadAll" />
    <template v-else-if="overview">
      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          class="rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/35 hover:bg-muted/25"
          type="button"
          @click="mode = 'JOBS'"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><TimerReset :size="15" />待处理任务</span>
            <AppBadge :tone="activeJobs ? 'amber' : 'green'">{{ activeJobs }}</AppBadge>
          </div>
          <strong class="mt-3 block text-xl text-ink">{{ statusCounts.running }} 运行 · {{ statusCounts.queued }} 排队</strong>
        </button>
        <button
          class="rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/35 hover:bg-muted/25"
          type="button"
          @click="mode = 'JOBS'; jobStatus = 'FAILED'; loadJobs()"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><CircleAlert :size="15" />失败任务</span>
            <AppBadge :tone="statusCounts.failed ? 'rose' : 'green'">{{ statusCounts.failed }}</AppBadge>
          </div>
          <strong class="mt-3 block text-xl text-ink">{{ statusCounts.succeeded }} 次成功</strong>
        </button>
        <button
          class="rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/35 hover:bg-muted/25"
          type="button"
          @click="mode = 'RELEASES'"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><PackageCheck :size="15" />最近发布</span>
            <AppBadge :tone="badgeTone(overview.latestRelease?.status)">{{ statusLabel(overview.latestRelease?.status) }}</AppBadge>
          </div>
          <strong class="mt-3 block truncate text-base text-ink">{{ overview.latestRelease?.versionLabel ?? '尚未登记' }}</strong>
        </button>
        <button
          class="rounded-lg border border-border bg-card p-4 text-left transition-colors hover:border-primary/35 hover:bg-muted/25"
          type="button"
          @click="mode = 'BACKUPS'"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><DatabaseBackup :size="15" />最近备份</span>
            <AppBadge :tone="badgeTone(overview.latestBackup?.verificationStatus)">{{ statusLabel(overview.latestBackup?.verificationStatus) }}</AppBadge>
          </div>
          <strong class="mt-3 block truncate text-base text-ink">{{ overview.latestBackup ? backupTypeLabel(overview.latestBackup.backupType) : '尚未登记' }}</strong>
        </button>
      </section>

      <div class="flex max-w-full gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="运维视图">
        <button
          v-for="tab in [
            { value: 'OVERVIEW', label: '运行概览' },
            { value: 'JOBS', label: '后台任务' },
            { value: 'STORAGE', label: '存储迁移' },
            { value: 'RELEASES', label: '发布记录' },
            { value: 'BACKUPS', label: '备份证据' },
          ]"
          :key="tab.value"
          class="-mb-px min-h-10 shrink-0 border-b-2 px-3 text-sm font-semibold transition-colors"
          :class="mode === tab.value ? 'border-primary text-primary-strong' : 'border-transparent text-muted-foreground hover:text-ink'"
          type="button"
          role="tab"
          :aria-selected="mode === tab.value"
          @click="mode = tab.value as ViewMode"
        >
          {{ tab.label }}
        </button>
      </div>

      <section v-if="mode === 'OVERVIEW'" class="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,.75fr)]">
        <AppCard class="overflow-hidden">
          <div class="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div>
              <div class="flex items-center gap-2">
                <Boxes :size="17" class="text-primary-strong" />
                <h2 class="text-base font-bold text-ink">最近任务</h2>
              </div>
              <p class="mt-1 text-xs text-muted-foreground">跨自动化、资讯、检索和存储迁移的统一任务事实。</p>
            </div>
            <AppButton size="sm" @click="mode = 'JOBS'">查看全部</AppButton>
          </div>
          <div v-if="overview.recentJobs.length" class="divide-y divide-border">
            <article v-for="job in overview.recentJobs" :key="job.id" class="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <strong class="truncate text-sm text-ink">{{ job.jobType }}</strong>
                  <AppBadge :tone="badgeTone(job.status)">{{ statusLabel(job.status) }}</AppBadge>
                </div>
                <p class="mt-1 truncate text-xs text-muted-foreground">{{ job.referenceType }} · {{ job.referenceId }} · 尝试 {{ job.attemptCount }}/{{ job.maxAttempts }}</p>
              </div>
              <time class="shrink-0 text-xs text-muted-foreground">{{ formatTime(job.updatedAt) }}</time>
            </article>
          </div>
          <DomainEmptyState v-else :icon="CheckCircle2" title="没有后台任务" description="创建自动化、资讯同步、检索重建或存储迁移后，运行状态会出现在这里。" />
        </AppCard>

        <div class="space-y-5">
          <AppCard class="p-5 sm:p-6">
            <div class="flex items-center gap-2">
              <ServerCog :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">构建身份</h2>
            </div>
            <dl class="mt-4 divide-y divide-border text-xs">
              <div class="flex items-center justify-between gap-4 py-2.5">
                <dt class="text-muted-foreground">服务</dt>
                <dd class="font-semibold text-ink">{{ overview.build.service }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4 py-2.5">
                <dt class="text-muted-foreground">版本</dt>
                <dd class="font-mono font-semibold text-ink">{{ overview.build.version }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4 py-2.5">
                <dt class="text-muted-foreground">Commit</dt>
                <dd class="max-w-44 truncate font-mono font-semibold text-ink" :title="overview.build.commitRef">{{ overview.build.commitRef }}</dd>
              </div>
              <div class="flex items-center justify-between gap-4 py-2.5">
                <dt class="text-muted-foreground">构建时间</dt>
                <dd class="text-right font-semibold text-ink">{{ formatTime(overview.build.buildTime) }}</dd>
              </div>
            </dl>
          </AppCard>

          <AppCard class="p-5 sm:p-6">
            <div class="flex items-center gap-2">
              <ShieldCheck :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">运维边界</h2>
            </div>
            <div class="mt-4 space-y-3 text-xs leading-5 text-muted-foreground">
              <p>发布和备份记录只保存安全元数据，不展示密码、密钥、完整连接串或绝对路径。</p>
              <p>页面不执行 Shell、数据库导出、文件删除或服务器变更；实际操作必须按环境审批和操作手册执行。</p>
            </div>
          </AppCard>
        </div>
      </section>

      <section v-else-if="mode === 'JOBS'" class="space-y-4">
        <AppCard class="p-4 sm:p-5">
          <div class="flex flex-col gap-3 md:flex-row md:items-end">
            <label class="min-w-0 flex-1">
              <span class="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><ListFilter :size="14" />任务类型</span>
              <input v-model="jobType" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" maxlength="48" placeholder="例如 RETRIEVAL_INDEX_BUILD" @keyup.enter="loadJobs" />
            </label>
            <label class="min-w-44">
              <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">状态</span>
              <select v-model="jobStatus" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" @change="loadJobs">
                <option value="">全部状态</option>
                <option value="QUEUED">排队中</option>
                <option value="RUNNING">运行中</option>
                <option value="SUCCEEDED">已成功</option>
                <option value="FAILED">失败</option>
                <option value="CANCELLED">已取消</option>
              </select>
            </label>
            <AppButton @click="loadJobs"><RefreshCw :size="15" />应用筛选</AppButton>
          </div>
        </AppCard>

        <AppCard v-if="jobs?.length" class="overflow-hidden">
          <div class="overflow-x-auto">
            <table class="min-w-[920px] w-full text-left text-xs">
              <thead class="bg-muted/55 text-[11px] text-muted-foreground">
                <tr>
                  <th class="px-4 py-3 font-semibold">任务</th>
                  <th class="px-4 py-3 font-semibold">状态</th>
                  <th class="px-4 py-3 font-semibold">引用</th>
                  <th class="px-4 py-3 font-semibold">尝试</th>
                  <th class="px-4 py-3 font-semibold">执行器</th>
                  <th class="px-4 py-3 font-semibold">更新时间</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-border">
                <tr v-for="job in jobs" :key="job.id" class="align-top">
                  <td class="px-4 py-3">
                    <strong class="block text-ink">{{ job.jobType }}</strong>
                    <span class="mt-1 block font-mono text-[10px] text-muted-foreground">#{{ job.id }}</span>
                    <p v-if="job.lastError" class="mt-2 max-w-72 text-[11px] leading-4 text-rose-strong">{{ job.lastError }}</p>
                  </td>
                  <td class="px-4 py-3"><AppBadge :tone="badgeTone(job.status)">{{ statusLabel(job.status) }}</AppBadge></td>
                  <td class="px-4 py-3 text-muted-foreground">{{ job.referenceType }}<span class="block font-mono text-[10px]">#{{ job.referenceId }}</span></td>
                  <td class="px-4 py-3 font-semibold text-ink">{{ job.attemptCount }}/{{ job.maxAttempts }}</td>
                  <td class="px-4 py-3 text-muted-foreground">{{ job.workerHint ?? '未领取' }}</td>
                  <td class="px-4 py-3 text-muted-foreground">{{ formatTime(job.updatedAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </AppCard>
        <DomainEmptyState v-else :icon="CheckCircle2" title="没有匹配的后台任务" description="调整任务类型或状态筛选后再试。" />
      </section>

      <section v-else-if="mode === 'STORAGE'" class="space-y-5">
        <div class="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
          <AppCard class="overflow-hidden">
            <div class="border-b border-border p-5 sm:p-6">
              <div class="flex items-center gap-2">
                <ServerCog :size="17" class="text-primary-strong" />
                <h2 class="text-base font-bold text-ink">Provider 状态</h2>
              </div>
              <p class="mt-1 text-xs text-muted-foreground">状态只说明服务端能力，不向浏览器暴露 Endpoint、Bucket 或访问密钥。</p>
            </div>
            <div v-if="storageStatus?.providers.length" class="divide-y divide-border">
              <article v-for="provider in storageStatus.providers" :key="provider.providerId" class="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                <div class="min-w-0">
                  <strong class="text-sm text-ink">{{ provider.providerId }}</strong>
                  <p class="mt-1 text-xs text-muted-foreground">{{ provider.configured ? '服务端配置完整' : '服务端配置未完成' }}</p>
                </div>
                <AppBadge :tone="provider.active || (provider.enabled && provider.configured) ? 'green' : provider.enabled ? 'amber' : 'neutral'">
                  {{ providerLabel(provider) }}
                </AppBadge>
              </article>
            </div>
            <DomainEmptyState v-else :icon="ServerCog" title="没有可用 Provider" description="后端至少应提供 LOCAL 存储；OSS 默认保持关闭。" />
          </AppCard>

          <AppCard class="p-5 sm:p-6">
            <div class="flex items-center gap-2">
              <TestTubeDiagonal :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">新建盘点或迁移</h2>
            </div>
            <form class="mt-4 grid gap-3" @submit.prevent="submitStorageMigration">
              <div class="grid grid-cols-2 gap-3">
                <label>
                  <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">源 Provider</span>
                  <select v-model="storageMigrationForm.sourceProvider" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option v-for="provider in storageStatus?.providers" :key="`source-${provider.providerId}`" :value="provider.providerId">{{ provider.providerId }}</option>
                  </select>
                </label>
                <label>
                  <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">目标 Provider</span>
                  <select v-model="storageMigrationForm.targetProvider" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option v-for="provider in storageStatus?.providers" :key="`target-${provider.providerId}`" :value="provider.providerId">{{ provider.providerId }}</option>
                  </select>
                </label>
              </div>
              <label>
                <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">单批对象数</span>
                <input v-model.number="storageMigrationForm.batchSize" type="number" min="1" max="100" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" />
              </label>
              <label class="flex min-h-9 items-center gap-2 text-sm text-ink">
                <input v-model="storageMigrationForm.dryRun" type="checkbox" class="h-4 w-4 rounded border-input accent-primary" />
                仅盘点（推荐先执行）
              </label>
              <label class="flex min-h-9 items-center gap-2 text-sm text-ink">
                <input v-model="storageMigrationForm.includeArchived" type="checkbox" class="h-4 w-4 rounded border-input accent-primary" />
                包含已归档文件
              </label>
              <p class="text-xs leading-5 text-muted-foreground">
                {{ storageMigrationForm.dryRun ? '盘点只生成对象清单和容量统计。' : '复制后需显式启动整体验证；任何阶段都不会删除源对象。' }}
              </p>
              <AppButton variant="primary" type="submit" :disabled="saving || storageMigrationForm.sourceProvider === storageMigrationForm.targetProvider">
                <Plus :size="15" />{{ storageMigrationForm.dryRun ? '开始盘点' : '创建迁移' }}
              </AppButton>
            </form>
          </AppCard>
        </div>

        <div class="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,.85fr)]">
          <AppCard class="overflow-hidden">
            <div class="border-b border-border p-5 sm:p-6">
              <div class="flex items-center gap-2">
                <HardDriveDownload :size="17" class="text-primary-strong" />
                <h2 class="text-base font-bold text-ink">迁移记录</h2>
              </div>
            </div>
            <div v-if="storageMigrations?.length" class="divide-y divide-border">
              <button v-for="migration in storageMigrations" :key="migration.id" type="button" class="block w-full px-5 py-4 text-left transition-colors hover:bg-muted/35 sm:px-6" @click="openStorageMigration(migration)">
                <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <strong class="text-sm text-ink">{{ migration.sourceProvider }} → {{ migration.targetProvider }}</strong>
                      <AppBadge :tone="badgeTone(migration.status)">{{ statusLabel(migration.status) }}</AppBadge>
                      <AppBadge v-if="migration.dryRun" tone="neutral">仅盘点</AppBadge>
                    </div>
                    <p class="mt-2 text-xs text-muted-foreground">{{ migration.totalItems }} 个对象 · {{ formatBytes(migration.totalBytes) }} · 批次 {{ migration.batchSize }}</p>
                    <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div class="h-full rounded-full bg-primary transition-[width] duration-200" :style="{ width: `${migration.progressPercent}%` }" />
                    </div>
                  </div>
                  <div class="shrink-0 text-right">
                    <strong class="text-sm text-ink">{{ migration.progressPercent }}%</strong>
                    <time class="mt-1 block text-[10px] text-muted-foreground">{{ formatTime(migration.updatedAt) }}</time>
                  </div>
                </div>
              </button>
            </div>
            <DomainEmptyState v-else :icon="HardDriveDownload" title="尚无迁移记录" description="先执行 dry run 盘点，确认对象数量和容量后再创建正式迁移。" />
          </AppCard>

          <AppCard class="overflow-hidden">
            <template v-if="selectedStorageMigration">
              <div class="border-b border-border p-5 sm:p-6">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 class="text-base font-bold text-ink">迁移 #{{ selectedStorageMigration.id }}</h2>
                    <p class="mt-1 text-xs text-muted-foreground">{{ selectedStorageMigration.phase }} · {{ selectedStorageMigration.sourceProvider }} → {{ selectedStorageMigration.targetProvider }}</p>
                  </div>
                  <AppBadge :tone="badgeTone(selectedStorageMigration.status)">{{ statusLabel(selectedStorageMigration.status) }}</AppBadge>
                </div>
                <div class="mt-4 flex flex-wrap gap-2">
                  <AppButton v-if="selectedStorageMigration.status === 'QUEUED' || selectedStorageMigration.status === 'RUNNING'" size="sm" :disabled="saving" @click="runStorageAction(selectedStorageMigration, 'pause')"><Pause :size="14" />暂停</AppButton>
                  <AppButton v-if="selectedStorageMigration.status === 'PAUSED' || selectedStorageMigration.status === 'FAILED'" size="sm" :disabled="saving" @click="runStorageAction(selectedStorageMigration, 'resume')"><Play :size="14" />恢复</AppButton>
                  <AppButton v-if="selectedStorageMigration.status === 'READY_TO_VERIFY'" size="sm" variant="primary" :disabled="saving" @click="runStorageAction(selectedStorageMigration, 'verify')"><ShieldCheck :size="14" />启动整体验证</AppButton>
                </div>
              </div>
              <dl class="grid grid-cols-2 gap-x-4 px-5 py-4 text-xs sm:px-6">
                <div class="border-b border-border py-2"><dt class="text-muted-foreground">已处理</dt><dd class="mt-1 font-semibold text-ink">{{ selectedStorageMigration.processedItems }}/{{ selectedStorageMigration.totalItems }}</dd></div>
                <div class="border-b border-border py-2"><dt class="text-muted-foreground">已验证</dt><dd class="mt-1 font-semibold text-ink">{{ selectedStorageMigration.verifiedItems }}/{{ selectedStorageMigration.totalItems }}</dd></div>
                <div class="border-b border-border py-2"><dt class="text-muted-foreground">复制容量</dt><dd class="mt-1 font-semibold text-ink">{{ formatBytes(selectedStorageMigration.copiedBytes) }}</dd></div>
                <div class="border-b border-border py-2"><dt class="text-muted-foreground">失败对象</dt><dd class="mt-1 font-semibold" :class="selectedStorageMigration.failedItems ? 'text-rose-strong' : 'text-ink'">{{ selectedStorageMigration.failedItems }}</dd></div>
              </dl>
              <p v-if="selectedStorageMigration.errorSummary" class="mx-5 mb-4 rounded-md bg-rose-soft p-3 text-xs leading-5 text-rose-strong sm:mx-6">{{ selectedStorageMigration.errorSummary }}</p>
              <div v-if="selectedStorageMigration.items.length" class="max-h-80 overflow-auto border-t border-border">
                <article v-for="item in selectedStorageMigration.items" :key="item.id" class="border-b border-border px-5 py-3 last:border-b-0 sm:px-6">
                  <div class="flex items-center justify-between gap-3">
                    <span class="font-mono text-[10px] text-muted-foreground">文件 #{{ item.fileObjectId }}</span>
                    <AppBadge :tone="badgeTone(item.status)">{{ statusLabel(item.status) }}</AppBadge>
                  </div>
                  <p class="mt-1 text-xs text-muted-foreground">{{ formatBytes(item.sizeBytes) }} · 尝试 {{ item.attemptCount }}/{{ item.maxAttempts }} · {{ item.pointerSwitched ? '指针已切换' : '源指针保留' }}</p>
                  <p v-if="item.errorSummary" class="mt-1 text-[11px] leading-4 text-rose-strong">{{ item.errorSummary }}</p>
                </article>
              </div>
              <p v-else class="px-5 pb-5 text-xs leading-5 text-muted-foreground sm:px-6">该记录尚无对象明细，或列表接口未展开详情。</p>
            </template>
            <div v-else class="grid min-h-72 place-items-center p-6 text-center">
              <div>
                <HardDriveDownload :size="30" class="mx-auto text-primary-strong" />
                <h2 class="mt-3 text-sm font-bold text-ink">选择一条迁移记录</h2>
                <p class="mx-auto mt-2 max-w-64 text-xs leading-5 text-muted-foreground">查看对象级进度、失败摘要和文件指针切换状态。</p>
              </div>
            </div>
          </AppCard>
        </div>
      </section>

      <section v-else-if="mode === 'RELEASES'" class="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
        <AppCard class="overflow-hidden">
          <div class="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div>
              <div class="flex items-center gap-2"><GitCommitHorizontal :size="17" class="text-primary-strong" /><h2 class="text-base font-bold text-ink">发布时间线</h2></div>
              <p class="mt-1 text-xs text-muted-foreground">状态需与实际操作证据一致，登记本身不会触发部署。</p>
            </div>
            <AppButton size="sm" @click="showReleaseForm = !showReleaseForm"><Plus :size="15" />登记计划</AppButton>
          </div>
          <div v-if="releases?.length" class="divide-y divide-border">
            <article v-for="record in releases" :key="record.id" class="p-5 sm:p-6">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong class="text-sm text-ink">{{ record.versionLabel }}</strong>
                    <AppBadge :tone="badgeTone(record.status)">{{ statusLabel(record.status) }}</AppBadge>
                    <AppBadge tone="neutral">{{ releaseEnvironmentLabel(record.environmentCode) }}</AppBadge>
                  </div>
                  <p class="mt-2 text-xs text-muted-foreground">Commit {{ record.commitRef ?? '未登记' }} · Artifact {{ shortDigest(record.artifactDigest) }}</p>
                  <p v-if="record.notes" class="mt-2 max-w-3xl text-xs leading-5 text-muted-foreground">{{ record.notes }}</p>
                </div>
                <time class="shrink-0 text-xs text-muted-foreground">{{ formatTime(record.requestedAt) }}</time>
              </div>
              <div class="mt-4 flex flex-wrap gap-2">
                <AppButton v-if="record.status === 'PLANNED'" size="sm" :disabled="saving" @click="transitionRelease(record, 'PREPARING')">标记准备中</AppButton>
                <AppButton v-if="record.status === 'PLANNED' || record.status === 'PREPARING'" size="sm" variant="ghost" :disabled="saving" @click="transitionRelease(record, 'CANCELLED')">取消计划</AppButton>
                <AppButton v-if="record.status === 'PREPARING'" size="sm" variant="primary" :disabled="saving" @click="transitionRelease(record, 'DEPLOYED')">登记部署完成</AppButton>
                <AppButton v-if="record.status === 'PREPARING'" size="sm" variant="ghost" :disabled="saving" @click="transitionRelease(record, 'FAILED')">登记失败</AppButton>
                <AppButton v-if="record.status === 'DEPLOYED'" size="sm" variant="ghost" :disabled="saving" @click="transitionRelease(record, 'ROLLED_BACK')"><ArchiveRestore :size="14" />登记回滚</AppButton>
              </div>
            </article>
          </div>
          <DomainEmptyState v-else :icon="PackageCheck" title="尚未登记发布记录" description="发布材料准备好后先登记计划，实际部署仍在受控环境中执行。" />
        </AppCard>

        <AppCard class="p-5 sm:p-6">
          <div v-if="showReleaseForm">
            <h2 class="text-base font-bold text-ink">新发布计划</h2>
            <form class="mt-4 grid gap-3" @submit.prevent="submitRelease">
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">版本标识</span><input v-model="releaseForm.versionLabel" required maxlength="80" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="例如 0.5.0-rc.1" /></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">目标环境</span><select v-model="releaseForm.environmentCode" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="LOCAL">本地</option><option value="TEST">测试</option><option value="STAGING">预发布</option><option value="PRODUCTION">生产</option></select></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">Commit</span><input v-model="releaseForm.commitRef" maxlength="80" class="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs" placeholder="可选，提交哈希或标签" /></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">产物 SHA-256</span><input v-model="releaseForm.artifactDigest" maxlength="64" pattern="[0-9a-fA-F]{64}" class="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs" placeholder="可选，64 位十六进制" /></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">说明</span><textarea v-model="releaseForm.notes" maxlength="1000" rows="4" class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="记录变更范围和验收入口，不填写凭据。" /></label>
              <AppButton variant="primary" type="submit" :disabled="saving"><Plus :size="15" />登记计划</AppButton>
            </form>
          </div>
          <div v-else class="grid min-h-64 place-items-center text-center">
            <div>
              <CloudCog :size="30" class="mx-auto text-primary-strong" />
              <h2 class="mt-3 text-sm font-bold text-ink">发布动作保持外置</h2>
              <p class="mx-auto mt-2 max-w-64 text-xs leading-5 text-muted-foreground">栖序记录版本、产物摘要和结果，不在 Web 页面运行部署脚本。</p>
            </div>
          </div>
        </AppCard>
      </section>

      <section v-else class="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
        <AppCard class="overflow-hidden">
          <div class="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div>
              <div class="flex items-center gap-2"><HardDriveDownload :size="17" class="text-primary-strong" /><h2 class="text-base font-bold text-ink">备份与验证证据</h2></div>
              <p class="mt-1 text-xs text-muted-foreground">只登记安全位置提示、大小和哈希，不保存绝对路径、DSN 或密钥。</p>
            </div>
            <AppButton size="sm" @click="showBackupForm = !showBackupForm"><Plus :size="15" />登记计划</AppButton>
          </div>
          <div v-if="backups?.length" class="divide-y divide-border">
            <article v-for="record in backups" :key="record.id" class="p-5 sm:p-6">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong class="text-sm text-ink">{{ backupTypeLabel(record.backupType) }}</strong>
                    <AppBadge :tone="badgeTone(record.status)">{{ statusLabel(record.status) }}</AppBadge>
                    <AppBadge :tone="badgeTone(record.verificationStatus)">{{ statusLabel(record.verificationStatus) }}</AppBadge>
                  </div>
                  <p class="mt-2 text-xs text-muted-foreground">{{ record.storageProvider }} · {{ record.locatorHint ?? '未记录位置提示' }} · {{ formatBytes(record.sizeBytes) }}</p>
                  <p class="mt-1 break-all font-mono text-[10px] text-muted-foreground">SHA-256 {{ shortDigest(record.sha256) }}</p>
                  <p v-if="record.notes" class="mt-2 max-w-3xl text-xs leading-5 text-muted-foreground">{{ record.notes }}</p>
                </div>
                <time class="shrink-0 text-xs text-muted-foreground">{{ formatTime(record.requestedAt) }}</time>
              </div>
              <div class="mt-4 flex flex-wrap gap-2">
                <AppButton v-if="record.status === 'PLANNED'" size="sm" :disabled="saving" @click="transitionBackup(record, 'RUNNING', 'NOT_VERIFIED')">标记运行中</AppButton>
                <AppButton v-if="record.status === 'PLANNED' || record.status === 'RUNNING'" size="sm" variant="ghost" :disabled="saving" @click="transitionBackup(record, 'CANCELLED', 'NOT_VERIFIED')">取消</AppButton>
                <AppButton v-if="record.status === 'RUNNING'" size="sm" variant="ghost" :disabled="saving" @click="transitionBackup(record, 'FAILED', 'NOT_VERIFIED')">登记失败</AppButton>
                <AppButton v-if="record.status === 'RUNNING'" size="sm" variant="primary" :disabled="saving" @click="transitionBackup(record, 'SUCCEEDED', 'NOT_VERIFIED')">登记完成</AppButton>
                <AppButton v-if="record.status === 'SUCCEEDED' && record.verificationStatus === 'NOT_VERIFIED'" size="sm" :disabled="saving" @click="transitionBackup(record, 'SUCCEEDED', 'VERIFYING')">开始验证</AppButton>
                <AppButton v-if="record.status === 'SUCCEEDED' && record.verificationStatus === 'FAILED'" size="sm" :disabled="saving" @click="transitionBackup(record, 'SUCCEEDED', 'VERIFYING')"><TimerReset :size="14" />重新验证</AppButton>
                <AppButton v-if="record.status === 'SUCCEEDED' && record.verificationStatus === 'VERIFYING'" size="sm" :disabled="saving" @click="openBackupEvidence(record)">
                  <ShieldCheck :size="14" />{{ verifyingBackupId === record.id ? '收起证据' : '录入证据' }}
                </AppButton>
              </div>
              <form
                v-if="record.status === 'SUCCEEDED' && record.verificationStatus === 'VERIFYING' && verifyingBackupId === record.id"
                class="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
                @submit.prevent="submitBackupEvidence(record, 'PASSED')"
              >
                <label>
                  <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">备份大小（字节）</span>
                  <input
                    v-model="backupEvidenceForm.sizeBytes"
                    required
                    inputmode="numeric"
                    pattern="[1-9][0-9]*"
                    class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    placeholder="例如 52428800"
                  />
                </label>
                <label>
                  <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">SHA-256</span>
                  <input
                    v-model="backupEvidenceForm.sha256"
                    required
                    maxlength="64"
                    pattern="[0-9a-fA-F]{64}"
                    class="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
                    placeholder="64 位十六进制摘要"
                  />
                </label>
                <label class="sm:col-span-2">
                  <span class="mb-1.5 block text-xs font-semibold text-muted-foreground">验证说明</span>
                  <textarea
                    v-model="backupEvidenceForm.notes"
                    maxlength="1000"
                    rows="3"
                    class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm"
                    placeholder="记录校验方式和隔离恢复演练结果，不填写路径或凭据。"
                  />
                </label>
                <div class="flex flex-wrap gap-2 sm:col-span-2">
                  <AppButton variant="primary" type="submit" :disabled="saving"><CheckCircle2 :size="14" />验证通过</AppButton>
                  <AppButton type="button" variant="ghost" :disabled="saving" @click="submitBackupEvidence(record, 'FAILED')"><CircleAlert :size="14" />验证失败</AppButton>
                </div>
              </form>
            </article>
          </div>
          <DomainEmptyState v-else :icon="DatabaseBackup" title="尚未登记备份记录" description="先创建备份计划；实际导出、复制和恢复演练由受控操作流程执行。" />
        </AppCard>

        <AppCard class="p-5 sm:p-6">
          <div v-if="showBackupForm">
            <h2 class="text-base font-bold text-ink">新备份计划</h2>
            <form class="mt-4 grid gap-3" @submit.prevent="submitBackup">
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">备份范围</span><select v-model="backupForm.backupType" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="FULL">完整备份</option><option value="DATABASE">数据库</option><option value="FILES">文件对象</option><option value="CONFIG">配置元数据</option></select></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">存储 Provider</span><input v-model="backupForm.storageProvider" required maxlength="24" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="LOCAL 或 OSS" /></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">安全位置提示</span><input v-model="backupForm.locatorHint" maxlength="255" class="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="例如 test-backup-202608，不填绝对路径" /></label>
              <label><span class="mb-1.5 block text-xs font-semibold text-muted-foreground">说明</span><textarea v-model="backupForm.notes" maxlength="1000" rows="4" class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="记录范围、保留策略和恢复目标。" /></label>
              <AppButton variant="primary" type="submit" :disabled="saving"><Plus :size="15" />登记计划</AppButton>
            </form>
          </div>
          <div v-else class="grid min-h-64 place-items-center text-center">
            <div>
              <DatabaseBackup :size="30" class="mx-auto text-primary-strong" />
              <h2 class="mt-3 text-sm font-bold text-ink">备份完成不等于可恢复</h2>
              <p class="mx-auto mt-2 max-w-64 text-xs leading-5 text-muted-foreground">只有大小、哈希和隔离恢复演练都有证据，验证状态才能标记为通过。</p>
            </div>
          </div>
        </AppCard>
      </section>
    </template>
  </div>
</template>
