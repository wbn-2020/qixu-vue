<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type Component } from 'vue'
import {
  Activity,
  Braces,
  CheckCircle2,
  CircleAlert,
  CirclePause,
  Clock3,
  Cpu,
  Database,
  Eye,
  FileSearch,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  Layers3,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  Minus,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ServerCog,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Waypoints,
} from 'lucide-vue-next'

import {
  activateRetrievalIndex,
  activateRetrievalIndexGeneration,
  createRetrievalEvaluationSet,
  createRetrievalIndex,
  getRetrievalCapabilities,
  getRetrievalEvaluation,
  listRetrievalEvaluationSets,
  listRetrievalEvaluations,
  listRetrievalIndexGenerations,
  listRetrievalIndexes,
  rebuildRetrievalIndex,
  retireRetrievalIndexGeneration,
  runRetrievalEvaluation,
  searchRetrieval,
} from '@/api/retrieval'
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
  CreateRetrievalEvaluationSetRequest,
  CreateRetrievalIndexRequest,
  RetrievalCapabilities,
  RetrievalEvaluation,
  RetrievalEvaluationDetail,
  RetrievalEvaluationMetrics,
  RetrievalEvaluationSet,
  RetrievalEvaluationStatus,
  RetrievalIndex,
  RetrievalIndexGeneration,
  RetrievalIndexStatus,
  RetrievalMode,
  RetrievalProviderCapability,
  RetrievalSearchExplanationSignal,
  RetrievalSearchHit,
  RetrievalSearchResponse,
  RetrievalSearchResultSet,
} from '@/types/retrieval'
import { parseValidDate } from '@/utils/safeValues'

interface IndexFormState {
  name: string
  retrievalMode: RetrievalMode
  providerCode: string
  embeddingModel: string
  schemaVersion: string
}

interface EvaluationCaseFormState {
  query: string
  expectedResourceId: string
  expectedChunkId: string
  relevanceGrade: number
  expectedEmpty: boolean
}

interface EvaluationSetFormState {
  name: string
  description: string
  cases: EvaluationCaseFormState[]
}

interface ProviderOption {
  code: string
  name: string
  configured: boolean
  enabled: boolean
  available: boolean
  roles: RetrievalProviderCapability['roles']
  supportedModes: RetrievalMode[]
  models?: RetrievalProviderCapability['models']
  message?: string
  defaultEnabled?: boolean
  degraded?: boolean
  degradationReason?: string
  fallbackProviderCode?: string
  dataResidency?: string
}

interface SearchFormState {
  query: string
  topK: number
  resourceIds: string
  shadow: boolean
  retrievalMode: RetrievalMode
}

const appStore = useAppStore()

const capabilities = ref<RetrievalCapabilities>()
const indexes = ref<RetrievalIndex[]>()
const evaluationSets = ref<RetrievalEvaluationSet[]>()
const evaluations = ref<RetrievalEvaluation[]>()
const selectedIndexId = ref('')
const generations = ref<RetrievalIndexGeneration[]>()
const generationsLoading = ref(false)
const generationsError = ref<ApiError>()
const busyGenerationId = ref('')
const selectedEvaluationSetId = ref('')
const selectedEvaluationId = ref('')
const selectedEvaluationDetail = ref<RetrievalEvaluationDetail>()
const showCreateForm = ref(false)
const showEvaluationSetForm = ref(false)
const createBusy = ref(false)
const evaluationSetCreateBusy = ref(false)
const busyIndexId = ref('')
const evaluationBusy = ref(false)
const loadingCapabilities = ref(true)
const loadingIndexes = ref(true)
const loadingEvaluationSets = ref(true)
const loadingEvaluations = ref(true)
const loadingEvaluationDetail = ref(false)
const capabilitiesError = ref<ApiError>()
const indexesError = ref<ApiError>()
const evaluationSetsError = ref<ApiError>()
const evaluationsError = ref<ApiError>()
const evaluationDetailError = ref<ApiError>()
const searchResult = ref<RetrievalSearchResponse>()
const searchError = ref<ApiError>()
const searchBusy = ref(false)
let capabilitiesAbortController: AbortController | undefined
let indexesAbortController: AbortController | undefined
let generationsAbortController: AbortController | undefined
let evaluationSetsAbortController: AbortController | undefined
let evaluationsAbortController: AbortController | undefined
let evaluationDetailAbortController: AbortController | undefined
let searchAbortController: AbortController | undefined
let searchShadowTouched = false
let searchShadowDefaultApplied = false

const form = reactive<IndexFormState>({
  name: '',
  retrievalMode: 'MYSQL_FULLTEXT',
  providerCode: 'LOCAL_MYSQL',
  embeddingModel: '',
  schemaVersion: '1',
})

const evaluationSetForm = reactive<EvaluationSetFormState>({
  name: '',
  description: '',
  cases: [emptyEvaluationCase()],
})

const searchForm = reactive<SearchFormState>({
  query: '',
  topK: 5,
  resourceIds: '',
  shadow: false,
  retrievalMode: 'MYSQL_FULLTEXT',
})

const selectedIndex = computed(() => indexes.value?.find((index) => index.id === selectedIndexId.value))
const selectedEvaluationSet = computed(() =>
  evaluationSets.value?.find((evaluationSet) => evaluationSet.id === selectedEvaluationSetId.value),
)
const activeIndex = computed(() => indexes.value?.find((index) => index.isActive || index.status === 'ACTIVE'))
const buildingIndexCount = computed(() =>
  indexes.value?.filter((index) => index.status === 'BUILDING' || index.status === 'VERIFYING').length ?? 0,
)
const evaluationCaseCount = computed(() =>
  evaluationSets.value?.reduce((total, evaluationSet) => total + evaluationSet.queryCount, 0) ?? 0,
)
const latestEvaluation = computed(() => evaluations.value?.[0])
const evaluationRunsForSelectedSet = computed(() =>
  (evaluations.value ?? []).filter((evaluation) => evaluation.evaluationSetId === selectedEvaluationSetId.value),
)
const lifecycleStages: RetrievalIndexStatus[] = ['DRAFT', 'BUILDING', 'VERIFYING', 'READY', 'ACTIVE']
const selectedEvaluationMetricTiles = computed(() => [
  { label: 'Recall@K', value: formatPercent(selectedEvaluationDetail.value?.metrics?.recallAtK) },
  { label: 'MRR', value: formatPercent(selectedEvaluationDetail.value?.metrics?.mrr) },
  { label: 'nDCG', value: formatPercent(selectedEvaluationDetail.value?.metrics?.ndcg) },
  { label: '空结果率', value: formatPercent(selectedEvaluationDetail.value?.metrics?.emptyResultRate) },
  { label: '平均延迟', value: formatMetric(selectedEvaluationDetail.value?.metrics?.averageLatencyMs, ' ms') },
  { label: 'P95 延迟', value: formatMetric(selectedEvaluationDetail.value?.metrics?.p95LatencyMs, ' ms') },
])
const firstLoadFailed = computed(
  () =>
    !loadingCapabilities.value &&
    !loadingIndexes.value &&
    !loadingEvaluationSets.value &&
    !loadingEvaluations.value &&
    !capabilities.value &&
    !indexes.value &&
    !evaluationSets.value &&
    !evaluations.value,
)
const activeIndexForEvaluation = computed(() =>
  (indexes.value ?? []).find((index) => index.isActive || index.status === 'ACTIVE') ??
  (indexes.value ?? []).find((index) => index.status === 'READY'),
)
const allRetrievalModes: RetrievalMode[] = ['MYSQL_FULLTEXT', 'VECTOR', 'HYBRID']
const availableRetrievalModes = computed<RetrievalMode[]>(
  () => capabilities.value?.supportedModes ?? ['MYSQL_FULLTEXT', 'VECTOR', 'HYBRID'],
)
const canRunEvaluation = computed(
  () =>
    Boolean(selectedEvaluationSet.value) &&
    Boolean(activeIndexForEvaluation.value) &&
    ['READY', 'ACTIVE'].includes(activeIndexForEvaluation.value!.status),
)

const providerOptions = computed<ProviderOption[]>(() => {
  const fallback: ProviderOption = {
    code: 'LOCAL_MYSQL',
    name: 'MySQL 全文基线',
    configured: true,
    enabled: true,
    available: true,
    roles: ['FULLTEXT'],
    supportedModes: ['MYSQL_FULLTEXT'],
    defaultEnabled: true,
  }
  const declared = capabilities.value?.providers ?? []
  const merged = new Map<string, ProviderOption>([[fallback.code, fallback]])
  declared.forEach((provider) => {
    merged.set(provider.code, {
      code: provider.code,
      name: provider.name,
      configured: provider.configured,
      enabled: provider.enabled,
      available: provider.available ?? provider.configured,
      roles: provider.roles,
      supportedModes: provider.supportedModes,
      models: provider.models,
      message: provider.message,
      defaultEnabled: provider.defaultEnabled,
      degraded: provider.degraded,
      degradationReason: provider.degradationReason,
      fallbackProviderCode: provider.fallbackProviderCode,
      dataResidency: provider.dataResidency,
    })
  })
  return [...merged.values()]
})

const selectableProviders = computed(() =>
  providerOptions.value.filter((provider) => provider.supportedModes.includes(form.retrievalMode)),
)
const selectedProvider = computed(() =>
  providerOptions.value.find((provider) => provider.code === form.providerCode),
)
const selectedProviderModels = computed(() => selectedProvider.value?.models?.filter((model) => model.enabled !== false) ?? [])
const requiresEmbedding = computed(() => form.retrievalMode !== 'MYSQL_FULLTEXT')
const selectedProviderReady = computed(() => Boolean(selectedProvider.value && providerIsAvailable(selectedProvider.value)))
const canSubmitIndex = computed(
  () =>
    Boolean(form.name.trim()) &&
    Boolean(form.schemaVersion.trim()) &&
    Boolean(form.providerCode) &&
    selectedProviderReady.value &&
    (!requiresEmbedding.value || Boolean(form.embeddingModel)),
)
const embeddingProviders = computed(() =>
  providerOptions.value.filter((provider) => provider.roles.includes('EMBEDDING')),
)
const vectorProviders = computed(() =>
  providerOptions.value.filter((provider) => provider.roles.includes('VECTOR')),
)
const modeCapabilityRows = computed(() =>
  allRetrievalModes.map((mode) => {
    const declared = availableRetrievalModes.value.includes(mode)
    const providers = providerOptions.value.filter((provider) => provider.supportedModes.includes(mode))
    const available = declared && providers.some(providerIsAvailable)
    const defaultDisabled =
      mode !== 'MYSQL_FULLTEXT' &&
      (capabilities.value?.defaultDisabledModes?.includes(mode) ?? capabilities.value?.defaultMode !== mode)
    const degraded =
      Boolean(capabilities.value?.degraded) ||
      providers.some((provider) => provider.degraded) ||
      (!available && Boolean(capabilities.value?.fullTextFallbackEnabled))
    const status = available
      ? defaultDisabled
        ? 'READY_OFF'
        : 'AVAILABLE'
      : degraded
        ? 'DEGRADED'
        : 'UNAVAILABLE'

    return {
      mode,
      available,
      defaultDisabled,
      degraded,
      status,
      providers,
      message:
        providers.find((provider) => provider.degradationReason)?.degradationReason ??
        providers.find((provider) => provider.message)?.message ??
        (mode === 'MYSQL_FULLTEXT'
          ? '本地全文基线负责默认流量和故障降级。'
          : '需要可用的 Embedding 与 Vector Provider 后才可构建。'),
    }
  }),
)
const fallbackSummary = computed(() =>
  capabilities.value?.fullTextFallbackEnabled ? 'MySQL 全文降级已开启' : '未声明全文降级',
)
const shadowSupported = computed(() => capabilities.value?.shadowSearchSupported === true)
const selectedEvaluationSnapshotEntries = computed(() =>
  snapshotEntries(selectedEvaluationDetail.value?.configurationSnapshot),
)
const selectedIndexSnapshotEntries = computed(() =>
  snapshotEntries(selectedIndex.value?.configurationSnapshot),
)
const searchResultSets = computed<RetrievalSearchResultSet[]>(() => {
  const response = searchResult.value
  if (!response) return []
  const resultSets: RetrievalSearchResultSet[] = [
    { ...response.primary, label: response.primary.label ?? '主检索' },
  ]
  if (response.shadowResult) {
    resultSets.push({ ...response.shadowResult, label: response.shadowResult.label ?? '影子检索' })
  }
  return resultSets
})
const searchSnapshotEntries = computed(() => snapshotEntries(searchResult.value?.configurationSnapshot))

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function retrievalModeLabel(mode: RetrievalMode) {
  const labels: Record<RetrievalMode, string> = {
    MYSQL_FULLTEXT: 'MySQL 全文',
    VECTOR: '向量检索',
    HYBRID: '混合检索',
  }
  return labels[mode]
}

function retrievalModeDescription(mode: RetrievalMode) {
  const descriptions: Record<RetrievalMode, string> = {
    MYSQL_FULLTEXT: '词法召回基线，默认开启并承担降级流量。',
    VECTOR: 'Embedding 生成向量后进行语义相似度召回。',
    HYBRID: '合并全文与向量候选，去重后输出融合排序。',
  }
  return descriptions[mode]
}

function providerIsAvailable(provider: ProviderOption) {
  return provider.configured && provider.enabled && provider.available
}

function providerStatus(provider: ProviderOption) {
  if (provider.degraded) return { label: '降级', tone: 'amber' as const }
  if (!provider.enabled) return { label: '默认关闭', tone: 'neutral' as const }
  if (!provider.configured || !provider.available) return { label: '不可用', tone: 'rose' as const }
  return { label: '可用', tone: 'green' as const }
}

function modeStatusLabel(status: string) {
  if (status === 'AVAILABLE') return '默认可用'
  if (status === 'READY_OFF') return '可用，默认关闭'
  if (status === 'DEGRADED') return '降级到全文'
  return '不可用'
}

function modeStatusTone(status: string) {
  if (status === 'AVAILABLE') return 'green' as const
  if (status === 'READY_OFF') return 'blue' as const
  if (status === 'DEGRADED') return 'amber' as const
  return 'neutral' as const
}

function indexStatusLabel(status: RetrievalIndexStatus) {
  const labels: Record<RetrievalIndexStatus, string> = {
    DRAFT: '待构建',
    BUILDING: '构建中',
    VERIFYING: '校验中',
    READY: '待启用',
    ACTIVE: '已启用',
    FAILED: '构建失败',
    RETIRED: '已退役',
  }
  return labels[status]
}

function indexStatusTone(status: RetrievalIndexStatus) {
  if (status === 'ACTIVE' || status === 'READY') return 'green' as const
  if (status === 'BUILDING' || status === 'VERIFYING') return 'blue' as const
  if (status === 'FAILED') return 'rose' as const
  if (status === 'DRAFT') return 'amber' as const
  return 'neutral' as const
}

function indexStatusIcon(status: RetrievalIndexStatus): Component {
  if (status === 'ACTIVE' || status === 'READY') return CheckCircle2
  if (status === 'BUILDING' || status === 'VERIFYING') return LoaderCircle
  if (status === 'FAILED') return CircleAlert
  if (status === 'RETIRED') return CirclePause
  return Clock3
}

function evaluationStatusLabel(status: RetrievalEvaluationStatus) {
  const labels: Record<RetrievalEvaluationStatus, string> = {
    QUEUED: '排队中',
    RUNNING: '评测中',
    SUCCEEDED: '已完成',
    FAILED: '失败',
    CANCELLED: '已取消',
  }
  return labels[status]
}

function evaluationStatusTone(status: RetrievalEvaluationStatus) {
  if (status === 'SUCCEEDED') return 'green' as const
  if (status === 'QUEUED' || status === 'RUNNING') return 'blue' as const
  if (status === 'FAILED') return 'rose' as const
  return 'neutral' as const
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

function formatPercent(value?: number) {
  if (value === undefined || value === null) return '未计算'
  const percent = value <= 1 ? value * 100 : value
  return `${percent.toFixed(percent >= 10 ? 1 : 2)}%`
}

function formatMetric(value?: number, suffix = '') {
  if (value === undefined || value === null) return '未计算'
  return `${value.toFixed(value >= 10 ? 0 : 2)}${suffix}`
}

function formatScore(value?: number) {
  if (value === undefined || value === null) return 'N/A'
  return value.toFixed(4)
}

function formatSnapshotValue(value: unknown): string {
  if (value === null || value === undefined) return '未设置'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (Array.isArray(value)) return value.length ? value.map(formatSnapshotValue).join(', ') : '空数组'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function snapshotEntries(snapshot?: Record<string, unknown>) {
  if (!snapshot) return []
  return Object.entries(snapshot).map(([key, value]) => ({
    key,
    value: formatSnapshotValue(value),
  }))
}

function searchHitSignals(hit: RetrievalSearchHit) {
  const explanation = Array.isArray(hit.explanation) ? undefined : hit.explanation
  const raw = hit.explanationSignals ?? (Array.isArray(hit.explanation) ? hit.explanation : explanation?.signals) ?? []
  const signals = raw.map((signal): RetrievalSearchExplanationSignal =>
    typeof signal === 'string' ? { label: signal } : signal,
  )
  if (explanation?.lexicalTerms?.length) {
    signals.unshift({
      label: '词法命中',
      value: explanation.lexicalTerms.join('、'),
    })
  }
  if (explanation?.fusionStrategy) {
    signals.push({
      label: '融合策略',
      value: explanation.fusionStrategy,
    })
  }
  if (explanation?.rerankReason) {
    signals.push({
      label: '重排',
      value: explanation.rerankReason,
    })
  }
  return signals
}

function searchHitSummary(hit: RetrievalSearchHit) {
  return Array.isArray(hit.explanation) ? undefined : hit.explanation?.summary
}

function searchHitKey(hit: RetrievalSearchHit, index: number) {
  return hit.id ?? `${hit.resourceId}-${hit.chunkId ?? 'resource'}-${index}`
}

function searchHitContent(hit: RetrievalSearchHit) {
  return hit.snippet ?? hit.content ?? '后端未返回命中摘要。'
}

function resetForm() {
  Object.assign(form, {
    name: '',
    retrievalMode: capabilities.value?.defaultMode ?? 'MYSQL_FULLTEXT',
    providerCode: 'LOCAL_MYSQL',
    embeddingModel: '',
    schemaVersion: '1',
  } satisfies IndexFormState)
}

function emptyEvaluationCase(): EvaluationCaseFormState {
  return {
    query: '',
    expectedResourceId: '',
    expectedChunkId: '',
    relevanceGrade: 1,
    expectedEmpty: false,
  }
}

function resetEvaluationSetForm() {
  evaluationSetForm.name = ''
  evaluationSetForm.description = ''
  evaluationSetForm.cases.splice(0, evaluationSetForm.cases.length, emptyEvaluationCase())
}

function openEvaluationSetForm() {
  resetEvaluationSetForm()
  showEvaluationSetForm.value = true
}

function closeEvaluationSetForm() {
  showEvaluationSetForm.value = false
  resetEvaluationSetForm()
}

function addEvaluationCase() {
  evaluationSetForm.cases.push(emptyEvaluationCase())
}

function removeEvaluationCase(index: number) {
  if (evaluationSetForm.cases.length === 1) {
    evaluationSetForm.cases.splice(0, 1, emptyEvaluationCase())
    return
  }
  evaluationSetForm.cases.splice(index, 1)
}

function setExpectedEmpty(evaluationCase: EvaluationCaseFormState, expectedEmpty: boolean) {
  evaluationCase.expectedEmpty = expectedEmpty
  if (expectedEmpty) {
    evaluationCase.expectedResourceId = ''
    evaluationCase.expectedChunkId = ''
  }
}

function upsertIndex(index: RetrievalIndex) {
  if (!indexes.value) {
    indexes.value = [index]
    return
  }
  const position = indexes.value.findIndex((current) => current.id === index.id)
  if (position >= 0) indexes.value.splice(position, 1, index)
  else indexes.value.unshift(index)
}

function upsertEvaluationSet(evaluationSet: RetrievalEvaluationSet) {
  if (!evaluationSets.value) {
    evaluationSets.value = [evaluationSet]
    return
  }
  const position = evaluationSets.value.findIndex((current) => current.id === evaluationSet.id)
  if (position >= 0) evaluationSets.value.splice(position, 1, evaluationSet)
  else evaluationSets.value.unshift(evaluationSet)
}

function upsertEvaluation(evaluation: RetrievalEvaluation, prepend = false) {
  if (!evaluations.value) {
    evaluations.value = [evaluation]
    return
  }
  const position = evaluations.value.findIndex((current) => current.id === evaluation.id)
  if (position >= 0) evaluations.value.splice(position, 1, evaluation)
  else if (prepend) evaluations.value.unshift(evaluation)
  else evaluations.value.push(evaluation)
}

async function loadCapabilities() {
  capabilitiesAbortController?.abort()
  const controller = new AbortController()
  capabilitiesAbortController = controller
  loadingCapabilities.value = true
  capabilitiesError.value = undefined
  try {
    const nextCapabilities = await getRetrievalCapabilities(controller.signal)
    if (capabilitiesAbortController !== controller) return
    capabilities.value = nextCapabilities
    const supported = nextCapabilities.shadowSearchSupported === true
    if (!supported) {
      searchForm.shadow = false
    } else if (!searchShadowDefaultApplied && !searchShadowTouched) {
      searchForm.shadow = nextCapabilities.shadowDefaultEnabled === true
    }
    searchShadowDefaultApplied = true
  } catch (caught) {
    if (capabilitiesAbortController !== controller || controller.signal.aborted) return
    capabilitiesError.value = toApiError(caught, '加载检索能力时发生未知错误')
  } finally {
    if (capabilitiesAbortController === controller) {
      capabilitiesAbortController = undefined
      loadingCapabilities.value = false
    }
  }
}

async function loadIndexes() {
  indexesAbortController?.abort()
  const controller = new AbortController()
  indexesAbortController = controller
  loadingIndexes.value = true
  indexesError.value = undefined
  try {
    const rows = await listRetrievalIndexes(controller.signal)
    if (indexesAbortController !== controller) return
    indexes.value = rows
    selectedIndexId.value = rows.some((index) => index.id === selectedIndexId.value)
      ? selectedIndexId.value
      : (rows.find((index) => index.isActive || index.status === 'ACTIVE') ?? rows[0])?.id ?? ''
  } catch (caught) {
    if (indexesAbortController !== controller || controller.signal.aborted) return
    indexesError.value = toApiError(caught, '加载索引集合时发生未知错误')
  } finally {
    if (indexesAbortController === controller) {
      indexesAbortController = undefined
      loadingIndexes.value = false
    }
  }
}

async function loadGenerations(indexId = selectedIndexId.value) {
  generationsAbortController?.abort()
  if (!indexId) {
    generationsAbortController = undefined
    generations.value = []
    generationsError.value = undefined
    generationsLoading.value = false
    return
  }
  const controller = new AbortController()
  generationsAbortController = controller
  generationsLoading.value = true
  generationsError.value = undefined
  try {
    const rows = await listRetrievalIndexGenerations(indexId, controller.signal)
    if (generationsAbortController !== controller) return
    generations.value = rows
  } catch (caught) {
    if (generationsAbortController !== controller || controller.signal.aborted) return
    generationsError.value = toApiError(caught, '加载索引 generation 时发生未知错误')
  } finally {
    if (generationsAbortController === controller) {
      generationsAbortController = undefined
      generationsLoading.value = false
    }
  }
}

async function loadEvaluationSets() {
  evaluationSetsAbortController?.abort()
  const controller = new AbortController()
  evaluationSetsAbortController = controller
  loadingEvaluationSets.value = true
  evaluationSetsError.value = undefined
  try {
    const rows = await listRetrievalEvaluationSets(controller.signal)
    if (evaluationSetsAbortController !== controller) return
    evaluationSets.value = rows
    selectedEvaluationSetId.value = rows.some((evaluationSet) => evaluationSet.id === selectedEvaluationSetId.value)
      ? selectedEvaluationSetId.value
      : rows.find((evaluationSet) => evaluationSet.status === 'ACTIVE')?.id ?? rows[0]?.id ?? ''
  } catch (caught) {
    if (evaluationSetsAbortController !== controller || controller.signal.aborted) return
    evaluationSetsError.value = toApiError(caught, '加载评测集时发生未知错误')
  } finally {
    if (evaluationSetsAbortController === controller) {
      evaluationSetsAbortController = undefined
      loadingEvaluationSets.value = false
    }
  }
}

async function loadEvaluations() {
  evaluationsAbortController?.abort()
  const controller = new AbortController()
  evaluationsAbortController = controller
  loadingEvaluations.value = true
  evaluationsError.value = undefined
  try {
    const rows = await listRetrievalEvaluations(controller.signal)
    if (evaluationsAbortController !== controller) return
    evaluations.value = rows
    if (!rows.some((evaluation) => evaluation.id === selectedEvaluationId.value)) {
      selectedEvaluationId.value = rows[0]?.id ?? ''
      selectedEvaluationDetail.value = undefined
    }
  } catch (caught) {
    if (evaluationsAbortController !== controller || controller.signal.aborted) return
    evaluationsError.value = toApiError(caught, '加载评测运行记录时发生未知错误')
  } finally {
    if (evaluationsAbortController === controller) {
      evaluationsAbortController = undefined
      loadingEvaluations.value = false
    }
  }
}

async function loadRetrievalCenter() {
  await Promise.all([loadCapabilities(), loadIndexes(), loadEvaluationSets(), loadEvaluations()])
}

async function selectEvaluation(evaluation: RetrievalEvaluation) {
  selectedEvaluationId.value = evaluation.id
  evaluationDetailAbortController?.abort()
  const controller = new AbortController()
  evaluationDetailAbortController = controller
  loadingEvaluationDetail.value = true
  evaluationDetailError.value = undefined
  try {
    const detail = await getRetrievalEvaluation(evaluation.id, controller.signal)
    if (evaluationDetailAbortController !== controller) return
    selectedEvaluationDetail.value = detail
  } catch (caught) {
    if (evaluationDetailAbortController !== controller || controller.signal.aborted) return
    evaluationDetailError.value = toApiError(caught, '加载评测详情时发生未知错误')
  } finally {
    if (evaluationDetailAbortController === controller) {
      evaluationDetailAbortController = undefined
      loadingEvaluationDetail.value = false
    }
  }
}

function openCreateForm() {
  resetForm()
  showCreateForm.value = true
}

function closeCreateForm() {
  showCreateForm.value = false
  resetForm()
}

async function submitIndex() {
  const name = form.name.trim()
  if (!name) {
    appStore.showToast('索引名称不能为空')
    return
  }
  if (!form.providerCode) {
    appStore.showToast('请选择一个可用的检索 Provider')
    return
  }
  if (!selectedProviderReady.value) {
    appStore.showToast('所选 Provider 当前不可用，请先完成后端配置或选择其他模式')
    return
  }
  if (requiresEmbedding.value && !form.embeddingModel) {
    appStore.showToast('向量与混合检索必须选择 Embedding 模型')
    return
  }
  if (!form.schemaVersion.trim()) {
    appStore.showToast('索引 Schema 版本不能为空')
    return
  }

  const payload: CreateRetrievalIndexRequest = {
    name,
    retrievalMode: form.retrievalMode,
    providerCode: form.providerCode,
    embeddingModel: requiresEmbedding.value ? form.embeddingModel.trim() : undefined,
    schemaVersion: form.schemaVersion.trim(),
  }
  createBusy.value = true
  try {
    const created = await createRetrievalIndex(payload)
    upsertIndex(created)
    selectedIndexId.value = created.id
    closeCreateForm()
    appStore.showToast('索引草稿已创建，可在隔离命名空间中重建')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '创建索引没有完成').message)
  } finally {
    createBusy.value = false
  }
}

async function rebuildIndex(index: RetrievalIndex) {
  busyIndexId.value = index.id
  try {
    const updated = await rebuildRetrievalIndex(index.id, index.version)
    upsertIndex(updated)
    selectedIndexId.value = updated.id
    await loadGenerations(updated.id)
    appStore.showToast('已提交索引重建，旧索引会保持可回滚状态')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '提交索引重建没有完成').message)
  } finally {
    busyIndexId.value = ''
  }
}

async function activateIndex(index: RetrievalIndex) {
  busyIndexId.value = index.id
  try {
    const updated = await activateRetrievalIndex(index.id, index.version)
    upsertIndex(updated)
    selectedIndexId.value = updated.id
    await loadIndexes()
    await loadGenerations(updated.id)
    appStore.showToast('检索索引已切换，全文基线仍保留为降级路径')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '切换活动索引没有完成').message)
  } finally {
    busyIndexId.value = ''
  }
}

async function activateGeneration(generation: RetrievalIndexGeneration) {
  const index = selectedIndex.value
  if (!index || generation.active || generation.status !== 'READY') return
  busyGenerationId.value = generation.id
  try {
    const updated = await activateRetrievalIndexGeneration(
      index.id,
      generation.id,
      index.version,
      generation.version,
    )
    upsertIndex(updated)
    await Promise.all([loadIndexes(), loadGenerations(index.id)])
    appStore.showToast(`Generation ${generation.generationNumber} 已切换为活动版本`)
  } catch (caught) {
    appStore.showToast(toApiError(caught, '切换 generation 没有完成').message)
  } finally {
    busyGenerationId.value = ''
  }
}

async function retireGeneration(generation: RetrievalIndexGeneration) {
  const index = selectedIndex.value
  if (!index || generation.active || generation.status === 'RETIRED') return
  busyGenerationId.value = generation.id
  try {
    await retireRetrievalIndexGeneration(index.id, generation.id, generation.version)
    await loadGenerations(index.id)
    appStore.showToast(`Generation ${generation.generationNumber} 已退休`)
  } catch (caught) {
    appStore.showToast(toApiError(caught, '退休 generation 没有完成').message)
  } finally {
    busyGenerationId.value = ''
  }
}

async function submitEvaluation() {
  if (!selectedEvaluationSet.value || !activeIndexForEvaluation.value) {
    appStore.showToast('请选择评测集和可评测的索引')
    return
  }
  evaluationBusy.value = true
  try {
    const created = await runRetrievalEvaluation({
      evaluationSetId: selectedEvaluationSet.value.id,
      retrievalIndexId: activeIndexForEvaluation.value.id,
      topK: 5,
    })
    upsertEvaluation(created, true)
    selectedEvaluationId.value = created.id
    selectedEvaluationDetail.value = undefined
    appStore.showToast('已提交离线评测，不会影响默认检索流量')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '提交离线评测没有完成').message)
  } finally {
    evaluationBusy.value = false
  }
}

async function submitEvaluationSet() {
  const name = evaluationSetForm.name.trim()
  if (!name) {
    appStore.showToast('评测集名称不能为空')
    return
  }

  const positiveInteger = /^[1-9]\d*$/
  for (const [index, evaluationCase] of evaluationSetForm.cases.entries()) {
    const query = evaluationCase.query.trim()
    const resourceId = evaluationCase.expectedResourceId.trim()
    const chunkId = evaluationCase.expectedChunkId.trim()
    if (!query) {
      appStore.showToast(`第 ${index + 1} 个用例缺少脱敏查询`)
      return
    }
    if (!evaluationCase.expectedEmpty && !resourceId && !chunkId) {
      appStore.showToast(`第 ${index + 1} 个用例至少需要预期资料或片段 ID`)
      return
    }
    if (evaluationCase.expectedEmpty && (resourceId || chunkId)) {
      appStore.showToast(`第 ${index + 1} 个无答案用例不能同时填写预期 ID`)
      return
    }
    if (resourceId && !positiveInteger.test(resourceId)) {
      appStore.showToast(`第 ${index + 1} 个用例的资料 ID 必须是正整数`)
      return
    }
    if (chunkId && !positiveInteger.test(chunkId)) {
      appStore.showToast(`第 ${index + 1} 个用例的片段 ID 必须是正整数`)
      return
    }
  }

  const cases = evaluationSetForm.cases.map((evaluationCase) => {
    const expectedEmpty = evaluationCase.expectedEmpty
    return {
      query: evaluationCase.query.trim(),
      expectedResourceId: evaluationCase.expectedResourceId.trim() || undefined,
      expectedChunkId: evaluationCase.expectedChunkId.trim() || undefined,
      relevanceGrade: expectedEmpty ? undefined : evaluationCase.relevanceGrade,
      ...(expectedEmpty ? { expectedEmpty: true } : {}),
    }
  })
  const payload: CreateRetrievalEvaluationSetRequest = {
    name,
    description: evaluationSetForm.description.trim() || undefined,
    cases,
  }
  evaluationSetCreateBusy.value = true
  try {
    const created = await createRetrievalEvaluationSet(payload)
    upsertEvaluationSet(created)
    selectedEvaluationSetId.value = created.id
    closeEvaluationSetForm()
    appStore.showToast('脱敏评测集已创建，可以提交离线评测')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '创建评测集没有完成').message)
  } finally {
    evaluationSetCreateBusy.value = false
  }
}

function parseResourceIds(value: string) {
  const tokens = value
    .split(/[\s,，]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  const invalid = tokens.find((item) => !/^[1-9]\d*$/.test(item))
  return {
    invalid,
    values: [...new Set(tokens)],
  }
}

async function submitSearch() {
  const query = searchForm.query.trim()
  if (!query) {
    appStore.showToast('请输入检索查询')
    return
  }
  if (!Number.isInteger(searchForm.topK) || searchForm.topK < 1 || searchForm.topK > 20) {
    appStore.showToast('TopK 必须是 1 到 20 之间的整数')
    return
  }
  const resourceIds = parseResourceIds(searchForm.resourceIds)
  if (resourceIds.invalid) {
    appStore.showToast(`资源 ID “${resourceIds.invalid}” 不是正整数`)
    return
  }

  searchAbortController?.abort()
  const controller = new AbortController()
  searchAbortController = controller
  searchBusy.value = true
  searchError.value = undefined
  searchResult.value = undefined
  try {
    const result = await searchRetrieval(
      {
        query,
        topK: searchForm.topK,
        resourceIds: resourceIds.values,
        shadow: searchForm.shadow,
        retrievalMode: searchForm.retrievalMode,
      },
      controller.signal,
    )
    if (searchAbortController !== controller) return
    searchResult.value = result
  } catch (caught) {
    if (searchAbortController !== controller || controller.signal.aborted) return
    searchError.value = toApiError(caught, '检索试验没有完成')
  } finally {
    if (searchAbortController === controller) {
      searchAbortController = undefined
      searchBusy.value = false
    }
  }
}

watch(
  selectedIndexId,
  (indexId) => {
    void loadGenerations(indexId)
  },
  { immediate: true },
)

watch(
  () => form.retrievalMode,
  () => {
    const firstProvider = selectableProviders.value[0]
    if (!selectableProviders.value.some((provider) => provider.code === form.providerCode)) {
      form.providerCode = firstProvider?.code ?? ''
    }
    form.embeddingModel = requiresEmbedding.value ? selectedProviderModels.value[0]?.code ?? '' : ''
  },
)

watch(
  () => form.providerCode,
  () => {
    if (!selectedProviderModels.value.some((model) => model.code === form.embeddingModel)) {
      form.embeddingModel = requiresEmbedding.value ? selectedProviderModels.value[0]?.code ?? '' : ''
    }
  },
)

watch(
  () => capabilities.value?.shadowSearchSupported,
  (supported) => {
    if (supported === false) {
      searchForm.shadow = false
    }
  },
)

function updateSearchShadow(event: Event) {
  searchShadowTouched = true
  const enabled = (event.target as HTMLInputElement).checked
  searchForm.shadow = enabled && shadowSupported.value
}

onMounted(loadRetrievalCenter)
onBeforeUnmount(() => {
  capabilitiesAbortController?.abort()
  indexesAbortController?.abort()
  generationsAbortController?.abort()
  evaluationSetsAbortController?.abort()
  evaluationsAbortController?.abort()
  evaluationDetailAbortController?.abort()
  searchAbortController?.abort()
})
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="检索与索引" description="管理全文、向量与混合检索的索引生命周期；先通过离线评测，再切换真实查询流量。">
      <template #actions>
        <AppBadge :tone="capabilities?.fullTextFallbackEnabled ? 'blue' : 'amber'">{{ fallbackSummary }}</AppBadge>
        <AppButton variant="icon" aria-label="刷新检索控制台" title="刷新检索控制台" :disabled="loadingIndexes || loadingEvaluationSets || loadingEvaluations" @click="loadRetrievalCenter">
          <RefreshCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="(loadingCapabilities || loadingIndexes || loadingEvaluationSets || loadingEvaluations) && !indexes && !evaluationSets" />
    <PageError
      v-else-if="firstLoadFailed"
      :message="indexesError?.message ?? capabilitiesError?.message ?? evaluationSetsError?.message ?? evaluationsError?.message ?? '检索控制台暂时不可用'"
      :trace-id="indexesError?.traceId ?? capabilitiesError?.traceId ?? evaluationSetsError?.traceId ?? evaluationsError?.traceId"
      title="暂时无法加载检索控制台"
      @retry="loadRetrievalCenter"
    />

    <template v-else>
      <section class="grid grid-cols-2 border-y border-border py-3 lg:grid-cols-4">
        <div class="border-r border-border px-3 first:pl-0 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><Database :size="14" />活动索引</span>
          <strong class="mt-1.5 block truncate text-xl text-ink">{{ activeIndex?.name ?? '未切换' }}</strong>
          <small class="mt-1 block text-[11px] text-muted-foreground">{{ activeIndex ? retrievalModeLabel(activeIndex.retrievalMode) : '默认使用全文检索' }}</small>
        </div>
        <div class="border-r border-border px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><LoaderCircle :size="14" />构建队列</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ buildingIndexCount }}</strong>
          <small class="mt-1 block text-[11px] text-muted-foreground">构建与校验中的索引</small>
        </div>
        <div class="border-r border-border px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><FlaskConical :size="14" />评测样本</span>
          <strong class="mt-1.5 block text-2xl text-ink">{{ evaluationCaseCount }}</strong>
          <small class="mt-1 block text-[11px] text-muted-foreground">{{ evaluationSets?.length ?? 0 }} 个质量评测集</small>
        </div>
        <div class="px-3 sm:px-5">
          <span class="flex items-center gap-1.5 text-xs text-muted-foreground"><Gauge :size="14" />最近评测</span>
          <strong class="mt-1.5 block text-xl text-ink">{{ latestEvaluation ? evaluationStatusLabel(latestEvaluation.status) : '尚未运行' }}</strong>
          <small class="mt-1 block text-[11px] text-muted-foreground">{{ formatDateTime(latestEvaluation?.finishedAt ?? latestEvaluation?.requestedAt) }}</small>
        </div>
      </section>

      <div
        v-if="capabilitiesError || indexesError || evaluationSetsError || evaluationsError"
        class="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-soft px-3 py-2.5 text-xs leading-5 text-amber-strong"
        role="status"
      >
        <CircleAlert :size="15" class="mt-0.5 shrink-0" />
        <span>
          {{ capabilitiesError?.message ?? indexesError?.message ?? evaluationSetsError?.message ?? evaluationsError?.message }}
          可在局部刷新后继续操作已加载的数据。
        </span>
      </div>

      <AppCard class="overflow-hidden">
        <div class="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:p-5">
          <div>
            <div class="flex items-center gap-2">
              <SlidersHorizontal :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">检索能力矩阵</h2>
            </div>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">向量与混合检索保持默认关闭。只有 Provider、模型和索引全部通过校验后，才进入影子检索或受控切换。</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <AppBadge :tone="embeddingProviders.some(providerIsAvailable) ? 'green' : 'neutral'">
              Embedding {{ embeddingProviders.some(providerIsAvailable) ? '可用' : '未就绪' }}
            </AppBadge>
            <AppBadge :tone="vectorProviders.some(providerIsAvailable) ? 'green' : 'neutral'">
              Vector {{ vectorProviders.some(providerIsAvailable) ? '可用' : '未就绪' }}
            </AppBadge>
          </div>
        </div>

        <div class="grid divide-y divide-border lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <article v-for="modeCapability in modeCapabilityRows" :key="modeCapability.mode" class="min-w-0 p-4 sm:p-5">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <Database v-if="modeCapability.mode === 'MYSQL_FULLTEXT'" :size="16" class="shrink-0 text-primary-strong" />
                  <Cpu v-else-if="modeCapability.mode === 'VECTOR'" :size="16" class="shrink-0 text-blue-strong" />
                  <GitCompareArrows v-else :size="16" class="shrink-0 text-accent" />
                  <strong class="truncate text-sm text-ink">{{ retrievalModeLabel(modeCapability.mode) }}</strong>
                </div>
                <p class="mt-2 text-xs leading-5 text-muted-foreground">{{ retrievalModeDescription(modeCapability.mode) }}</p>
              </div>
              <AppBadge :tone="modeStatusTone(modeCapability.status)">{{ modeStatusLabel(modeCapability.status) }}</AppBadge>
            </div>

            <div class="mt-4 grid gap-2 border-t border-border pt-3">
              <div class="flex items-center justify-between gap-3 text-[11px]">
                <span class="text-muted-foreground">Provider</span>
                <span class="truncate font-semibold text-ink">
                  {{ modeCapability.providers.map((provider) => provider.name).join(' / ') || '尚未声明' }}
                </span>
              </div>
              <div class="flex items-center justify-between gap-3 text-[11px]">
                <span class="text-muted-foreground">默认状态</span>
                <span class="font-semibold text-ink">{{ modeCapability.defaultDisabled ? '关闭' : '开启' }}</span>
              </div>
              <div class="flex items-center justify-between gap-3 text-[11px]">
                <span class="text-muted-foreground">故障路径</span>
                <span class="font-semibold text-ink">
                  {{ modeCapability.mode === 'MYSQL_FULLTEXT' ? 'LIKE fallback' : capabilities?.fullTextFallbackEnabled ? 'MySQL 全文' : '未声明' }}
                </span>
              </div>
            </div>
            <p class="mt-3 min-h-10 text-[11px] leading-5" :class="modeCapability.degraded ? 'text-amber-strong' : 'text-muted-foreground'">
              {{ modeCapability.message }}
            </p>
          </article>
        </div>
      </AppCard>

      <AppCard v-if="showCreateForm" class="overflow-hidden">
        <div class="flex flex-col justify-between gap-3 border-b border-border bg-primary-soft/45 p-4 sm:flex-row sm:items-start">
          <div>
            <div class="flex items-center gap-2 text-sm font-bold text-primary-strong"><Plus :size="16" />新建可重建索引</div>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">全文模式不需要 Embedding；向量与混合模式必须选择可用 Provider 和模型。影子索引只参与对照，不接管主流量。</p>
          </div>
          <AppButton variant="ghost" size="sm" @click="closeCreateForm">取消</AppButton>
        </div>
        <form class="p-4" @submit.prevent="submitIndex">
          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,.85fr)_minmax(0,1fr)_150px]">
          <label class="grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">索引名称</span>
            <input v-model="form.name" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" maxlength="120" placeholder="例如：混合检索 v1 候选" />
          </label>
          <label class="grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">检索模式</span>
            <select v-model="form.retrievalMode" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30">
              <option v-for="mode in allRetrievalModes" :key="mode" :value="mode" :disabled="!availableRetrievalModes.includes(mode)">
                {{ retrievalModeLabel(mode) }}{{ !availableRetrievalModes.includes(mode) ? '（不可用）' : '' }}
              </option>
            </select>
          </label>
          <label class="grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">{{ requiresEmbedding ? 'Embedding / Vector Provider' : '全文 Provider' }}</span>
            <select v-model="form.providerCode" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30">
              <option value="" disabled>选择 Provider</option>
              <option v-for="provider in selectableProviders" :key="provider.code" :value="provider.code" :disabled="!providerIsAvailable(provider)">
                {{ provider.name }}{{ !providerIsAvailable(provider) ? '（不可用）' : '' }}
              </option>
            </select>
          </label>
          <label class="grid gap-1.5">
            <span class="text-[11px] font-semibold text-muted-foreground">Schema</span>
            <input v-model="form.schemaVersion" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" maxlength="40" />
          </label>
          </div>

          <div class="mt-4 grid gap-4 border-t border-border pt-4 lg:grid-cols-[minmax(0,1fr)_auto]">
            <label v-if="requiresEmbedding" class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">Embedding 模型 <span class="text-rose-strong">必选</span></span>
              <select v-model="form.embeddingModel" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" :disabled="!selectedProviderModels.length">
                <option value="" disabled>{{ selectedProviderModels.length ? '选择模型' : 'Provider 未返回可用模型' }}</option>
              <option v-for="model in selectedProviderModels" :key="model.code" :value="model.code">{{ model.name }}{{ model.dimension ? ` · ${model.dimension} 维` : '' }}</option>
            </select>
          </label>
            <div v-else class="flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
              <Database :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
              <span>MYSQL_FULLTEXT 直接使用本地全文 Provider，不要求 Embedding 模型。</span>
            </div>

            <div class="flex items-end justify-end">
              <AppButton variant="primary" type="submit" :disabled="createBusy || !canSubmitIndex">
                <LoaderCircle v-if="createBusy" :size="15" class="animate-spin" />
                <Plus v-else :size="15" />
                创建草稿
              </AppButton>
            </div>
          </div>

          <div v-if="selectedProvider" class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <AppBadge :tone="providerStatus(selectedProvider).tone">{{ providerStatus(selectedProvider).label }}</AppBadge>
            <span>{{ selectedProvider.message || '后端未返回 Provider 说明' }}</span>
            <span v-if="selectedProvider.dataResidency">数据驻留：{{ selectedProvider.dataResidency }}</span>
          </div>
        </form>
      </AppCard>

      <div class="grid gap-7 xl:grid-cols-[270px_minmax(0,1fr)_310px]">
        <aside class="min-w-0">
          <div class="flex items-center justify-between border-b border-border pb-3">
            <div class="flex items-center gap-2">
              <Layers3 :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">索引集合</h2>
              <AppBadge tone="neutral">{{ indexes?.length ?? 0 }}</AppBadge>
            </div>
            <AppButton variant="icon" aria-label="新建索引" title="新建索引" @click="openCreateForm">
              <Plus :size="16" />
            </AppButton>
          </div>

          <div v-if="loadingIndexes && !indexes" class="mt-3 grid gap-2">
            <div v-for="index in 4" :key="index" class="h-20 animate-pulse rounded-md bg-muted" />
          </div>
          <PageError v-else-if="indexesError && !indexes" class="min-h-64" :message="indexesError.message" :trace-id="indexesError.traceId" title="无法加载索引集合" @retry="loadIndexes" />
          <div v-else-if="indexes?.length" class="mt-3 grid gap-1.5">
            <article
              v-for="index in indexes"
              :key="index.id"
              class="rounded-md border transition-colors"
              :class="selectedIndexId === index.id ? 'border-primary/45 bg-primary-soft/35' : 'border-transparent hover:border-border hover:bg-muted/50'"
            >
              <button class="flex w-full items-start gap-2.5 p-3 text-left" type="button" :aria-pressed="selectedIndexId === index.id" @click="selectedIndexId = index.id">
                <span class="grid size-8 shrink-0 place-items-center rounded-md" :class="index.isActive || index.status === 'ACTIVE' ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'">
                  <component :is="indexStatusIcon(index.status)" :size="16" :class="index.status === 'BUILDING' || index.status === 'VERIFYING' ? 'animate-spin' : ''" />
                </span>
                <span class="min-w-0 flex-1">
                  <strong class="block truncate text-xs font-bold text-ink">{{ index.name }}</strong>
                  <small class="mt-1 block truncate text-[10px] text-muted-foreground">{{ retrievalModeLabel(index.retrievalMode) }} · {{ index.providerName ?? index.providerCode }}</small>
                  <span class="mt-2 flex items-center gap-1.5">
                    <span class="size-1.5 rounded-full" :class="index.isActive || index.status === 'ACTIVE' ? 'bg-primary' : 'bg-border'" />
                    <small class="text-[10px] text-muted-foreground">{{ indexStatusLabel(index.status) }}</small>
                  </span>
                </span>
              </button>
            </article>
          </div>
          <DomainEmptyState
            v-else-if="indexes"
            :icon="Database"
            title="还没有检索索引"
            description="先创建一个全文基线或候选混合索引，再将其交给离线评测。"
          >
            <template #action>
              <AppButton variant="primary" size="sm" @click="openCreateForm"><Plus :size="14" />新建索引</AppButton>
            </template>
          </DomainEmptyState>
        </aside>

        <main class="min-w-0 space-y-5">
          <AppCard v-if="selectedIndex" class="overflow-hidden">
            <div class="flex flex-col justify-between gap-4 border-b border-border bg-muted/30 p-5 sm:flex-row sm:items-start">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="truncate text-lg font-bold text-ink">{{ selectedIndex.name }}</h2>
                  <AppBadge :tone="indexStatusTone(selectedIndex.status)">{{ indexStatusLabel(selectedIndex.status) }}</AppBadge>
                  <AppBadge v-if="selectedIndex.isActive || selectedIndex.status === 'ACTIVE'" tone="blue">当前流量</AppBadge>
                  <AppBadge v-if="selectedIndex.shadowEnabled || selectedIndex.shadow?.enabled" tone="amber">影子对照</AppBadge>
                  <AppBadge v-if="selectedIndex.degraded" tone="amber">已降级</AppBadge>
                </div>
                <p class="mt-2 text-xs leading-5 text-muted-foreground">
                  {{ retrievalModeLabel(selectedIndex.retrievalMode) }} · {{ selectedIndex.providerName ?? selectedIndex.providerCode }}
                  <template v-if="selectedIndex.embeddingModel"> · {{ selectedIndex.embeddingModel }}</template>
                  · Schema {{ selectedIndex.schemaVersion }} · 索引版本 {{ selectedIndex.indexVersion }}
                </p>
              </div>
              <div class="flex shrink-0 flex-wrap gap-2">
                <AppButton
                  size="sm"
                  :disabled="busyIndexId === selectedIndex.id || selectedIndex.status === 'RETIRED'"
                  @click="rebuildIndex(selectedIndex)"
                >
                  <LoaderCircle v-if="busyIndexId === selectedIndex.id" :size="15" class="animate-spin" />
                  <RotateCcw v-else :size="15" />
                  重建
                </AppButton>
                <AppButton
                  v-if="!selectedIndex.isActive && selectedIndex.status === 'READY'"
                  variant="primary"
                  size="sm"
                  :disabled="busyIndexId === selectedIndex.id"
                  @click="activateIndex(selectedIndex)"
                >
                  <Play :size="15" />
                  启用
                </AppButton>
              </div>
            </div>

            <div class="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_220px]">
              <section>
                <div class="flex items-center justify-between gap-3">
                  <div>
                    <h3 class="text-sm font-bold text-ink">索引生命周期</h3>
                    <p class="mt-1 text-xs leading-5 text-muted-foreground">每次重建使用新的业务版本；切换只发生在评测、数量和抽样校验完成后。</p>
                  </div>
                  <AppBadge tone="neutral">v{{ selectedIndex.indexVersion }}</AppBadge>
                </div>
                <div class="mt-5 grid grid-cols-5 gap-1.5">
                  <div
                  v-for="stage in lifecycleStages"
                  :key="stage"
                  class="min-w-0 border-t-2 pt-2"
                  :class="selectedIndex.status === stage || (stage === 'ACTIVE' && selectedIndex.isActive) ? 'border-primary text-primary-strong' : 'border-border text-muted-foreground'"
                  >
                    <span class="block text-[10px] font-bold">{{ indexStatusLabel(stage) }}</span>
                    <span class="mt-1 block text-[10px] leading-4">
                      {{ stage === 'DRAFT' ? '定义配置' : stage === 'BUILDING' ? '隔离构建' : stage === 'VERIFYING' ? '质量校验' : stage === 'READY' ? '等待切换' : '服务流量' }}
                    </span>
                  </div>
                </div>
                <div v-if="selectedIndex.lastErrorMessage" class="mt-5 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong">
                  <CircleAlert :size="15" class="mt-0.5 shrink-0" />
                  <span>{{ selectedIndex.lastErrorMessage }}</span>
                </div>
                <div v-if="selectedIndex.degraded || selectedIndex.degradationReason" class="mt-5 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-soft px-3 py-2.5 text-xs leading-5 text-amber-strong">
                  <CircleAlert :size="15" class="mt-0.5 shrink-0" />
                  <span>{{ selectedIndex.degradationReason || `当前降级为 ${retrievalModeLabel(selectedIndex.fallbackMode ?? 'MYSQL_FULLTEXT')}。` }}</span>
                </div>
                <div class="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
                  <div>
                    <span class="text-[11px] text-muted-foreground">资料来源</span>
                    <strong class="mt-1 block text-lg text-ink">{{ selectedIndex.sourceResourceCount }}</strong>
                  </div>
                  <div>
                    <span class="text-[11px] text-muted-foreground">已就绪引用</span>
                    <strong class="mt-1 block text-lg text-ink">{{ selectedIndex.indexedReferenceCount }}</strong>
                  </div>
                  <div>
                    <span class="text-[11px] text-muted-foreground">待处理 / 失败</span>
                    <strong class="mt-1 block text-lg text-ink">{{ selectedIndex.pendingReferenceCount }} <small class="text-xs text-muted-foreground">/ {{ selectedIndex.failedReferenceCount }}</small></strong>
                  </div>
                </div>
              </section>
              <section class="border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <h3 class="flex items-center gap-2 text-sm font-bold text-ink"><Braces :size="16" class="text-primary-strong" />配置边界</h3>
                <dl class="mt-4 grid gap-3 text-xs">
                  <div>
                    <dt class="text-muted-foreground">命名空间</dt>
                    <dd class="mt-1 break-all font-medium text-ink">{{ selectedIndex.namespaceRef ?? '本地全文索引' }}</dd>
                  </div>
                  <div>
                    <dt class="text-muted-foreground">上次构建</dt>
                    <dd class="mt-1 font-medium text-ink">{{ formatDateTime(selectedIndex.lastBuiltAt) }}</dd>
                  </div>
                  <div>
                    <dt class="text-muted-foreground">上次校验</dt>
                    <dd class="mt-1 font-medium text-ink">{{ formatDateTime(selectedIndex.lastVerifiedAt) }}</dd>
                  </div>
                  <div v-if="selectedIndex.embeddingDimension">
                    <dt class="text-muted-foreground">向量维度</dt>
                    <dd class="mt-1 font-medium text-ink">{{ selectedIndex.embeddingDimension }}</dd>
                  </div>
                  <div>
                    <dt class="text-muted-foreground">影子检索</dt>
                    <dd class="mt-1 font-medium text-ink">
                      {{ selectedIndex.shadow?.enabled || selectedIndex.shadowEnabled ? '已配置，只对照' : '未启用' }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-muted-foreground">降级路径</dt>
                    <dd class="mt-1 font-medium text-ink">
                      {{ retrievalModeLabel(selectedIndex.fallbackMode ?? 'MYSQL_FULLTEXT') }}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
            <div v-if="selectedIndex.shadow?.enabled || selectedIndexSnapshotEntries.length" class="border-t border-border bg-muted/25 p-5">
              <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h3 class="flex items-center gap-2 text-sm font-bold text-ink"><Eye :size="15" class="text-primary-strong" />影子与配置快照</h3>
                  <p class="mt-1 text-[11px] leading-5 text-muted-foreground">快照用于复现实验配置，不包含 Provider 密钥或鉴权信息。</p>
                </div>
                <AppBadge v-if="selectedIndex.shadow?.trafficPercent !== undefined" tone="neutral">
                  对照流量 {{ selectedIndex.shadow.trafficPercent }}%
                </AppBadge>
              </div>
              <dl class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div v-if="selectedIndex.shadow?.indexName || selectedIndex.shadow?.indexId" class="min-w-0 rounded-md bg-background p-3">
                  <dt class="text-[10px] text-muted-foreground">影子索引</dt>
                  <dd class="mt-1 truncate text-xs font-semibold text-ink">{{ selectedIndex.shadow.indexName ?? selectedIndex.shadow.indexId }}</dd>
                </div>
                <div v-if="selectedIndex.shadow?.retrievalMode" class="min-w-0 rounded-md bg-background p-3">
                  <dt class="text-[10px] text-muted-foreground">影子模式</dt>
                  <dd class="mt-1 text-xs font-semibold text-ink">{{ retrievalModeLabel(selectedIndex.shadow.retrievalMode) }}</dd>
                </div>
                <div v-if="selectedIndex.shadow?.providerCode" class="min-w-0 rounded-md bg-background p-3">
                  <dt class="text-[10px] text-muted-foreground">影子 Provider</dt>
                  <dd class="mt-1 truncate text-xs font-semibold text-ink">{{ selectedIndex.shadow.providerCode }}</dd>
                </div>
                <div v-for="entry in selectedIndexSnapshotEntries" :key="entry.key" class="min-w-0 rounded-md bg-background p-3">
                  <dt class="break-all text-[10px] text-muted-foreground">{{ entry.key }}</dt>
                  <dd class="mt-1 break-words text-xs font-semibold text-ink">{{ entry.value }}</dd>
                </div>
              </dl>
            </div>
            <section class="border-t border-border p-5">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 class="flex items-center gap-2 text-sm font-bold text-ink"><Layers3 :size="16" class="text-primary-strong" />Generation 发布记录</h3>
                  <p class="mt-1 text-[11px] leading-5 text-muted-foreground">构建版本彼此隔离。只能启用已验证的 generation；当前流量版本不能在这里退休。</p>
                </div>
                <AppButton variant="icon" aria-label="刷新 generation 列表" title="刷新 generation 列表" :disabled="generationsLoading" @click="loadGenerations">
                  <RefreshCw :size="15" :class="generationsLoading ? 'animate-spin' : ''" />
                </AppButton>
              </div>
              <div v-if="generationsLoading && !generations" class="mt-4 grid gap-2">
                <div v-for="placeholder in 2" :key="placeholder" class="h-16 animate-pulse rounded-md bg-muted" />
              </div>
              <PageError
                v-else-if="generationsError && !generations"
                class="mt-4 min-h-32"
                title="无法加载 generation"
                :message="generationsError.message"
                :trace-id="generationsError.traceId"
                @retry="loadGenerations"
              />
              <div v-else-if="generations?.length" class="mt-4 divide-y divide-border rounded-md border border-border">
                <article v-for="generation in generations" :key="generation.id" class="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <strong class="text-xs text-ink">Generation {{ generation.generationNumber }}</strong>
                      <AppBadge :tone="indexStatusTone(generation.status)">{{ indexStatusLabel(generation.status) }}</AppBadge>
                      <AppBadge v-if="generation.active" tone="blue">当前流量</AppBadge>
                    </div>
                    <p class="mt-1 truncate text-[11px] text-muted-foreground">
                      {{ generation.documentCount }} 份资料 · {{ generation.vectorCount }} 个向量 · {{ formatDateTime(generation.builtAt ?? generation.createdAt) }}
                    </p>
                    <p v-if="generation.lastErrorMessage" class="mt-1 text-[11px] text-rose-strong">{{ generation.lastErrorMessage }}</p>
                  </div>
                  <div class="flex shrink-0 gap-2">
                    <AppButton
                      v-if="!generation.active && generation.status === 'READY'"
                      variant="primary"
                      size="sm"
                      :disabled="Boolean(busyGenerationId)"
                      @click="activateGeneration(generation)"
                    >
                      <LoaderCircle v-if="busyGenerationId === generation.id" :size="14" class="animate-spin" />
                      <Play v-else :size="14" />
                      切换
                    </AppButton>
                    <AppButton
                      v-if="!generation.active && generation.status !== 'RETIRED'"
                      size="sm"
                      :disabled="Boolean(busyGenerationId)"
                      @click="retireGeneration(generation)"
                    >
                      <LoaderCircle v-if="busyGenerationId === generation.id" :size="14" class="animate-spin" />
                      <CirclePause v-else :size="14" />
                      退休
                    </AppButton>
                  </div>
                </article>
              </div>
              <DomainEmptyState
                v-else-if="generations"
                class="mt-4 border border-dashed border-border"
                :icon="Layers3"
                title="还没有 generation"
                description="先提交一次索引重建，构建完成后会在这里保留可切换、可退休的版本记录。"
              />
            </section>
          </AppCard>

          <AppCard v-else class="p-5">
            <DomainEmptyState :icon="Waypoints" title="选择一个索引" description="从左侧选择索引，查看构建状态、版本边界和可执行操作。" />
          </AppCard>

          <div class="flex items-start gap-2.5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
            <LockKeyhole :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
            <p>索引只保存可重建的检索引用。资料正文、文件路径和 Provider 密钥不在此页面暴露；外部 Provider 不可用时继续保留 MySQL 全文降级。</p>
          </div>
        </main>

        <aside class="min-w-0">
          <AppCard class="overflow-hidden">
            <div class="border-b border-border bg-primary-soft/55 p-4">
              <div class="flex items-center gap-2 text-sm font-bold text-primary-strong"><ServerCog :size="16" />能力与 Provider</div>
              <p class="mt-1 text-[11px] leading-5 text-muted-foreground">仅展示后端已登记的能力，Provider 密钥与私密配置不下发到浏览器。</p>
            </div>
            <div v-if="loadingCapabilities && !capabilities" class="grid gap-2 p-4">
              <div v-for="index in 3" :key="index" class="h-16 animate-pulse rounded-md bg-muted" />
            </div>
            <div v-else-if="capabilitiesError && !capabilities" class="p-4">
              <p class="text-xs leading-5 text-rose-strong">{{ capabilitiesError.message }}</p>
              <AppButton class="mt-3" size="sm" @click="loadCapabilities">重试</AppButton>
            </div>
            <div v-else class="divide-y divide-border">
              <article v-for="provider in providerOptions" :key="provider.code" class="p-4">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <strong class="block truncate text-xs text-ink">{{ provider.name }}</strong>
                    <p class="mt-1 truncate text-[10px] text-muted-foreground">{{ provider.code }}</p>
                  </div>
                  <AppBadge :tone="providerStatus(provider).tone">{{ providerStatus(provider).label }}</AppBadge>
                </div>
                <div class="mt-3 flex flex-wrap gap-1">
                  <span v-for="role in provider.roles" :key="role" class="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary-strong">{{ role }}</span>
                  <span v-for="mode in provider.supportedModes" :key="mode" class="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{{ retrievalModeLabel(mode) }}</span>
                </div>
                <p v-if="provider.message || provider.degradationReason" class="mt-3 text-[11px] leading-5" :class="provider.degraded ? 'text-amber-strong' : 'text-muted-foreground'">
                  {{ provider.degradationReason || provider.message }}
                </p>
                <dl v-if="provider.models?.length || provider.dataResidency || provider.fallbackProviderCode" class="mt-3 grid gap-2 border-t border-border pt-3 text-[10px]">
                  <div v-if="provider.models?.length">
                    <dt class="text-muted-foreground">模型</dt>
                    <dd class="mt-1 flex flex-wrap gap-1">
                      <span v-for="model in provider.models" :key="model.code" class="rounded bg-background px-1.5 py-1 font-semibold text-ink">
                        {{ model.name }}{{ model.dimension ? ` · ${model.dimension}维` : '' }}
                      </span>
                    </dd>
                  </div>
                  <div v-if="provider.dataResidency" class="flex items-start justify-between gap-2">
                    <dt class="text-muted-foreground">数据驻留</dt>
                    <dd class="text-right font-semibold text-ink">{{ provider.dataResidency }}</dd>
                  </div>
                  <div v-if="provider.fallbackProviderCode" class="flex items-start justify-between gap-2">
                    <dt class="text-muted-foreground">降级 Provider</dt>
                    <dd class="text-right font-semibold text-ink">{{ provider.fallbackProviderCode }}</dd>
                  </div>
                </dl>
              </article>
              <div v-if="!providerOptions.length" class="p-4 text-xs leading-5 text-muted-foreground">后端尚未声明可用 Provider。</div>
            </div>
          </AppCard>

          <section class="mt-5 border-t border-border pt-4">
            <div class="flex items-start gap-2.5">
              <ShieldCheck :size="16" class="mt-0.5 shrink-0 text-primary-strong" />
              <p class="text-xs leading-5 text-muted-foreground">Provider 与模型由后端配置和审批。浏览器只读取非敏感能力声明，不接收密钥、鉴权头或厂商私密参数。</p>
            </div>
          </section>
        </aside>
      </div>

      <section class="border-t border-border pt-7">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div class="flex items-center gap-2">
              <Search :size="18" class="text-primary-strong" />
              <h2 class="text-lg font-bold text-ink">检索试验台</h2>
            </div>
            <p class="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">向预计接口 <span class="font-mono text-xs text-ink">POST /api/v1/retrieval/search</span> 发送受控查询，可按资源 ID 过滤并并排观察影子检索，不影响默认流量。</p>
          </div>
          <AppBadge :tone="shadowSupported ? 'blue' : 'neutral'">{{ shadowSupported ? '支持影子对照' : '仅主检索' }}</AppBadge>
        </div>

        <AppCard class="mt-5 overflow-hidden">
          <form class="grid gap-4 border-b border-border bg-muted/25 p-4 lg:grid-cols-[minmax(0,1.4fr)_150px_90px_minmax(210px,.75fr)_minmax(170px,.6fr)_auto]" @submit.prevent="submitSearch">
            <label class="grid gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">Query</span>
              <textarea
                v-model="searchForm.query"
                class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-5 outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                maxlength="2000"
                placeholder="输入要验证的自然语言查询"
              />
            </label>
            <label class="grid content-start gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">检索模式</span>
              <select
                v-model="searchForm.retrievalMode"
                class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
              >
                <option v-for="mode in availableRetrievalModes" :key="mode" :value="mode">
                  {{ retrievalModeLabel(mode) }}
                </option>
              </select>
            </label>
            <label class="grid content-start gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">TopK</span>
              <input
                v-model.number="searchForm.topK"
                class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                inputmode="numeric"
                max="20"
                min="1"
                type="number"
              />
            </label>
            <label class="grid content-start gap-1.5">
              <span class="text-[11px] font-semibold text-muted-foreground">资源 ID 过滤</span>
              <input
                v-model="searchForm.resourceIds"
                class="h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                placeholder="例如：12, 18, 42"
              />
              <span class="text-[10px] leading-4 text-muted-foreground">逗号、空格或换行分隔，留空检索全部资料。</span>
            </label>
            <label class="flex min-h-20 items-start gap-3 rounded-md border border-border bg-background px-3 py-3" :class="!shadowSupported ? 'opacity-60' : ''">
              <input
                class="mt-0.5 size-4 accent-primary"
                type="checkbox"
                :checked="searchForm.shadow"
                :disabled="!shadowSupported"
                @change="updateSearchShadow"
              />
              <span>
                <span class="flex items-center gap-1.5 text-xs font-semibold text-ink"><GitCompareArrows :size="14" />Shadow</span>
                <span class="mt-1 block text-[11px] leading-4 text-muted-foreground">返回主检索与影子策略的对照结果。</span>
              </span>
            </label>
            <div class="flex items-end justify-end">
              <AppButton variant="primary" type="submit" :disabled="searchBusy">
                <LoaderCircle v-if="searchBusy" :size="15" class="animate-spin" />
                <Search v-else :size="15" />
                {{ searchBusy ? '检索中' : '运行检索' }}
              </AppButton>
            </div>
          </form>

          <div v-if="searchBusy" class="grid gap-3 p-5 lg:grid-cols-2">
            <div v-for="index in searchForm.shadow ? 4 : 2" :key="index" class="h-32 animate-pulse rounded-md bg-muted" />
          </div>
          <div v-else-if="searchError" class="p-5">
            <div class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong">
              <CircleAlert :size="15" class="mt-0.5 shrink-0" />
              <div class="min-w-0">
                <p>{{ searchError.message }}</p>
                <p v-if="searchError.traceId" class="mt-1 break-all font-mono text-[10px] opacity-75">trace {{ searchError.traceId }}</p>
              </div>
            </div>
          </div>
          <div v-else-if="searchResult" class="p-4 sm:p-5">
            <div class="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-start">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <AppBadge tone="green">请求完成</AppBadge>
                </div>
                <p class="mt-2 text-xs leading-5 text-muted-foreground">查询：<span class="font-semibold text-ink">{{ searchResult.query ?? searchForm.query }}</span></p>
              </div>
              <AppBadge v-if="searchResult.shadow || searchForm.shadow" tone="blue">主 / 影子对照</AppBadge>
            </div>

            <div class="mt-5 grid gap-6" :class="searchResultSets.length > 1 ? 'xl:grid-cols-2' : ''">
              <section v-for="resultSet in searchResultSets" :key="`${resultSet.label}-${resultSet.indexId ?? resultSet.providerCode ?? 'default'}`" class="min-w-0">
                <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h3 class="text-sm font-bold text-ink">{{ resultSet.label }}</h3>
                      <AppBadge v-if="resultSet.retrievalMode" tone="neutral">{{ retrievalModeLabel(resultSet.retrievalMode) }}</AppBadge>
                      <AppBadge v-if="resultSet.fallbackUsed" tone="amber">已 fallback</AppBadge>
                      <AppBadge v-if="resultSet.degraded" tone="amber">降级</AppBadge>
                    </div>
                    <p class="mt-1 truncate text-[11px] text-muted-foreground">
                      {{ resultSet.indexName ?? resultSet.indexId ?? '未返回索引' }} · {{ resultSet.providerCode ?? '未返回 Provider' }}
                    </p>
                  </div>
                  <div class="flex shrink-0 items-center gap-3 text-[11px] text-muted-foreground">
                    <span>{{ resultSet.totalHits ?? resultSet.hits.length }} 命中</span>
                    <span>{{ formatMetric(resultSet.latencyMs, ' ms') }}</span>
                  </div>
                </div>

                <div v-if="resultSet.degradationReason" class="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-soft px-3 py-2 text-[11px] leading-5 text-amber-strong">
                  <CircleAlert :size="14" class="mt-0.5 shrink-0" />
                  <span>{{ resultSet.degradationReason }}</span>
                </div>

                <div v-if="resultSet.hits.length" class="mt-3 grid gap-2">
                  <article
                    v-for="(hit, hitIndex) in resultSet.hits"
                    :key="searchHitKey(hit, hitIndex)"
                    class="rounded-md border border-border bg-background p-3.5"
                  >
                    <div class="flex items-start gap-3">
                      <span class="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-[11px] font-bold text-ink">
                        {{ hit.rank ?? hitIndex + 1 }}
                      </span>
                      <div class="min-w-0 flex-1">
                        <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <div class="min-w-0">
                            <strong class="block truncate text-xs text-ink">{{ hit.resourceTitle || `资源 ${hit.resourceId}` }}</strong>
                            <span class="mt-1 block text-[10px] text-muted-foreground">resource {{ hit.resourceId }}<template v-if="hit.chunkId"> · chunk {{ hit.chunkId }}</template></span>
                          </div>
                          <div class="grid shrink-0 grid-cols-3 gap-1 text-center">
                            <div class="min-w-16 rounded bg-muted/70 px-2 py-1">
                              <span class="block text-[9px] text-muted-foreground">lexical</span>
                              <strong class="mt-0.5 block font-mono text-[10px] text-ink">{{ formatScore(hit.lexicalScore) }}</strong>
                            </div>
                            <div class="min-w-16 rounded bg-muted/70 px-2 py-1">
                              <span class="block text-[9px] text-muted-foreground">vector</span>
                              <strong class="mt-0.5 block font-mono text-[10px] text-ink">{{ formatScore(hit.vectorScore) }}</strong>
                            </div>
                            <div class="min-w-16 rounded bg-primary-soft px-2 py-1">
                              <span class="block text-[9px] text-primary-strong">fused</span>
                              <strong class="mt-0.5 block font-mono text-[10px] text-primary-strong">{{ formatScore(hit.fusedScore) }}</strong>
                            </div>
                          </div>
                        </div>
                        <p class="mt-3 text-xs leading-5 text-muted-foreground">{{ searchHitContent(hit) }}</p>
                        <p v-if="searchHitSummary(hit)" class="mt-2 text-[11px] leading-5 text-ink">{{ searchHitSummary(hit) }}</p>
                        <div v-if="searchHitSignals(hit).length" class="mt-3 flex flex-wrap gap-1.5">
                          <span
                            v-for="(signal, signalIndex) in searchHitSignals(hit)"
                            :key="`${signal.code ?? signal.label}-${signalIndex}`"
                            class="rounded bg-muted px-2 py-1 text-[10px] leading-4 text-muted-foreground"
                            :title="signal.description"
                          >
                            <strong class="font-semibold text-ink">{{ signal.label }}</strong>
                            <template v-if="signal.value !== undefined"> · {{ formatSnapshotValue(signal.value) }}</template>
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
                <DomainEmptyState v-else :icon="FileSearch" title="没有命中结果" description="当前配置返回空结果，可结合空结果率和解释信号调整查询或过滤条件。" />
              </section>
            </div>

            <div v-if="searchSnapshotEntries.length" class="mt-6 border-t border-border pt-5">
              <h3 class="flex items-center gap-2 text-sm font-bold text-ink"><Braces :size="15" class="text-primary-strong" />本次配置快照</h3>
              <dl class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div v-for="entry in searchSnapshotEntries" :key="entry.key" class="min-w-0 rounded-md bg-muted/55 p-3">
                  <dt class="break-all text-[10px] text-muted-foreground">{{ entry.key }}</dt>
                  <dd class="mt-1 break-words text-xs font-semibold text-ink">{{ entry.value }}</dd>
                </div>
              </dl>
            </div>
          </div>
          <DomainEmptyState
            v-else
            :icon="Search"
            title="运行一次受控检索"
            description="填写查询和 TopK，可选资源过滤与 Shadow，对比每条命中的词法、向量与融合得分。"
          />
        </AppCard>
      </section>

      <section class="border-t border-border pt-7">
        <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div class="flex items-center gap-2">
              <FlaskConical :size="18" class="text-primary-strong" />
              <h2 class="text-lg font-bold text-ink">离线质量评测</h2>
            </div>
            <p class="mt-2 text-sm leading-6 text-muted-foreground">评测集是索引切换的门槛。运行历史保留质量、延迟和失败摘要，不会将用户反馈直接作为真值标签。</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <AppButton :disabled="evaluationSetCreateBusy" @click="openEvaluationSetForm">
              <Plus :size="15" />
              新建评测集
            </AppButton>
            <AppButton variant="primary" :disabled="evaluationBusy || !canRunEvaluation" @click="submitEvaluation">
              <LoaderCircle v-if="evaluationBusy" :size="15" class="animate-spin" />
              <Play v-else :size="15" />
              运行当前评测
            </AppButton>
          </div>
        </div>

        <AppCard v-if="showEvaluationSetForm" class="mt-5 overflow-hidden">
          <div class="flex flex-col justify-between gap-3 border-b border-border bg-primary-soft/45 p-4 sm:flex-row sm:items-start">
            <div>
              <div class="flex items-center gap-2 text-sm font-bold text-primary-strong"><ListChecks :size="16" />新建脱敏评测集</div>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">有答案用例标注预期资料或片段；无答案用例勾选 expectedEmpty，用于衡量系统是否克制地返回空结果。</p>
            </div>
            <AppButton variant="ghost" size="sm" @click="closeEvaluationSetForm">取消</AppButton>
          </div>
          <form class="p-4" @submit.prevent="submitEvaluationSet">
            <div class="grid gap-4 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
              <label class="grid gap-1.5">
                <span class="text-[11px] font-semibold text-muted-foreground">评测集名称</span>
                <input
                  v-model="evaluationSetForm.name"
                  class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                  maxlength="120"
                  placeholder="例如：Java 项目资料基线"
                />
              </label>
              <label class="grid gap-1.5">
                <span class="text-[11px] font-semibold text-muted-foreground">说明</span>
                <input
                  v-model="evaluationSetForm.description"
                  class="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                  maxlength="500"
                  placeholder="记录样本范围、标注口径和适用场景"
                />
              </label>
            </div>

            <div class="mt-5 flex items-center justify-between border-t border-border pt-4">
              <div>
                <h3 class="text-sm font-bold text-ink">查询用例</h3>
                <p class="mt-1 text-[11px] leading-5 text-muted-foreground">有答案用例使用资源 ID 或片段 ID 建立真值；无答案用例不填写任何预期 ID。</p>
              </div>
              <AppButton size="sm" type="button" @click="addEvaluationCase"><Plus :size="14" />添加用例</AppButton>
            </div>

            <div class="mt-3 divide-y divide-border border-y border-border">
              <fieldset
                v-for="(evaluationCase, index) in evaluationSetForm.cases"
                :key="index"
                class="grid gap-3 py-4 lg:grid-cols-[minmax(0,1.4fr)_140px_minmax(110px,.5fr)_minmax(110px,.5fr)_100px_36px]"
              >
                <legend class="sr-only">评测用例 {{ index + 1 }}</legend>
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-semibold text-muted-foreground">脱敏查询 {{ index + 1 }}</span>
                  <input
                    v-model="evaluationCase.query"
                    class="h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                    maxlength="2000"
                    placeholder="用户实际会如何提问"
                  />
                </label>
                <label class="flex min-h-14 items-start gap-2.5 rounded-md border border-border bg-muted/35 px-3 py-2.5">
                  <input
                    :checked="evaluationCase.expectedEmpty"
                    class="mt-0.5 size-4 accent-primary"
                    type="checkbox"
                    @change="setExpectedEmpty(evaluationCase, ($event.target as HTMLInputElement).checked)"
                  />
                  <span>
                    <span class="block text-[11px] font-semibold text-ink">无答案用例</span>
                    <span class="mt-0.5 block text-[10px] leading-4 text-muted-foreground">预期返回空结果</span>
                  </span>
                </label>
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-semibold text-muted-foreground">资料 ID</span>
                  <input
                    v-model="evaluationCase.expectedResourceId"
                    class="h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                    :disabled="evaluationCase.expectedEmpty"
                    inputmode="numeric"
                    :placeholder="evaluationCase.expectedEmpty ? '无答案' : '可选'"
                  />
                </label>
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-semibold text-muted-foreground">片段 ID</span>
                  <input
                    v-model="evaluationCase.expectedChunkId"
                    class="h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                    :disabled="evaluationCase.expectedEmpty"
                    inputmode="numeric"
                    :placeholder="evaluationCase.expectedEmpty ? '无答案' : '可选'"
                  />
                </label>
                <label class="grid gap-1.5">
                  <span class="text-[11px] font-semibold text-muted-foreground">相关度</span>
                  <select
                    v-model.number="evaluationCase.relevanceGrade"
                    class="h-9 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                    :disabled="evaluationCase.expectedEmpty"
                  >
                    <option :value="1">一般</option>
                    <option :value="2">相关</option>
                    <option :value="3">强相关</option>
                  </select>
                </label>
                <div class="flex items-end">
                  <AppButton
                    variant="icon"
                    type="button"
                    :aria-label="`移除评测用例 ${index + 1}`"
                    :title="evaluationSetForm.cases.length === 1 ? '清空当前用例' : '移除当前用例'"
                    @click="removeEvaluationCase(index)"
                  >
                    <Minus :size="15" />
                  </AppButton>
                </div>
              </fieldset>
            </div>

            <div class="mt-4 flex justify-end">
              <AppButton variant="primary" type="submit" :disabled="evaluationSetCreateBusy">
                <LoaderCircle v-if="evaluationSetCreateBusy" :size="15" class="animate-spin" />
                <Plus v-else :size="15" />
                创建评测集
              </AppButton>
            </div>
          </form>
        </AppCard>

        <div class="mt-5 grid gap-7 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)]">
          <AppCard class="overflow-hidden">
            <div class="flex items-center justify-between border-b border-border p-4">
              <div class="flex items-center gap-2 text-sm font-bold text-ink"><ListChecks :size="16" class="text-primary-strong" />评测集</div>
              <div class="flex items-center gap-2">
                <AppBadge tone="neutral">{{ evaluationSets?.length ?? 0 }}</AppBadge>
                <AppButton variant="icon" aria-label="新建评测集" title="新建评测集" @click="openEvaluationSetForm">
                  <Plus :size="14" />
                </AppButton>
              </div>
            </div>
            <div v-if="loadingEvaluationSets && !evaluationSets" class="grid gap-2 p-4">
              <div v-for="index in 3" :key="index" class="h-16 animate-pulse rounded-md bg-muted" />
            </div>
            <div v-else-if="evaluationSetsError && !evaluationSets" class="p-4">
              <p class="text-xs leading-5 text-rose-strong">{{ evaluationSetsError.message }}</p>
              <AppButton class="mt-3" size="sm" @click="loadEvaluationSets">重试</AppButton>
            </div>
            <div v-else-if="evaluationSets?.length" class="overflow-x-auto">
              <table class="min-w-full text-left text-xs">
                <thead class="bg-muted/45 text-[11px] text-muted-foreground">
                  <tr>
                    <th class="px-4 py-3 font-semibold">评测集</th>
                    <th class="px-4 py-3 font-semibold">查询</th>
                    <th class="px-4 py-3 font-semibold">已标注</th>
                    <th class="px-4 py-3 font-semibold">无答案</th>
                    <th class="px-4 py-3 font-semibold">敏感用例</th>
                    <th class="px-4 py-3 font-semibold">状态</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border">
                  <tr
                    v-for="evaluationSet in evaluationSets"
                    :key="evaluationSet.id"
                    class="cursor-pointer transition-colors hover:bg-muted/45"
                    :class="selectedEvaluationSetId === evaluationSet.id ? 'bg-primary-soft/40' : ''"
                    tabindex="0"
                    @click="selectedEvaluationSetId = evaluationSet.id"
                    @keydown.enter="selectedEvaluationSetId = evaluationSet.id"
                  >
                    <td class="max-w-64 px-4 py-3">
                      <strong class="block truncate text-xs text-ink">{{ evaluationSet.name }}</strong>
                      <span class="mt-1 block truncate text-[10px] text-muted-foreground">{{ evaluationSet.description || '暂无说明' }}</span>
                    </td>
                    <td class="px-4 py-3 font-semibold text-ink">{{ evaluationSet.queryCount }}</td>
                    <td class="px-4 py-3 text-muted-foreground">{{ evaluationSet.labeledQueryCount }}</td>
                    <td class="px-4 py-3 text-muted-foreground">{{ evaluationSet.emptyQueryCount ?? 0 }}</td>
                    <td class="px-4 py-3 text-muted-foreground">{{ evaluationSet.sensitiveCaseCount }}</td>
                    <td class="px-4 py-3">
                      <AppBadge :tone="evaluationSet.status === 'ACTIVE' ? 'green' : evaluationSet.status === 'DRAFT' ? 'amber' : 'neutral'">
                        {{ evaluationSet.status === 'ACTIVE' ? '可运行' : evaluationSet.status === 'DRAFT' ? '草稿' : '已归档' }}
                      </AppBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <DomainEmptyState
              v-else-if="evaluationSets"
              :icon="FlaskConical"
              title="还没有质量评测集"
              description="先沉淀有答案与无答案的脱敏查询，才能让新的检索策略进入切换流程。"
            >
              <template #action>
                <AppButton variant="primary" size="sm" @click="openEvaluationSetForm"><Plus :size="14" />新建评测集</AppButton>
              </template>
            </DomainEmptyState>
          </AppCard>

          <AppCard class="overflow-hidden">
            <div class="flex items-center justify-between border-b border-border p-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2 text-sm font-bold text-ink"><Activity :size="16" class="text-primary-strong" />运行历史</div>
                <p class="mt-1 truncate text-[11px] text-muted-foreground">{{ selectedEvaluationSet?.name ?? '选择评测集后查看记录' }}</p>
              </div>
              <AppButton variant="icon" aria-label="刷新评测运行历史" title="刷新评测运行历史" :disabled="loadingEvaluations" @click="loadEvaluations">
                <RefreshCw :size="14" />
              </AppButton>
            </div>

            <div v-if="loadingEvaluations && !evaluations" class="grid gap-2 p-4">
              <div v-for="index in 3" :key="index" class="h-20 animate-pulse rounded-md bg-muted" />
            </div>
            <div v-else-if="evaluationsError && !evaluations" class="p-4">
              <p class="text-xs leading-5 text-rose-strong">{{ evaluationsError.message }}</p>
              <AppButton class="mt-3" size="sm" @click="loadEvaluations">重试</AppButton>
            </div>
            <div v-else-if="evaluationRunsForSelectedSet.length" class="divide-y divide-border">
              <button
                v-for="evaluation in evaluationRunsForSelectedSet.slice(0, 8)"
                :key="evaluation.id"
                class="w-full px-4 py-3.5 text-left transition-colors hover:bg-muted/45"
                :class="selectedEvaluationId === evaluation.id ? 'bg-primary-soft/35' : ''"
                type="button"
                @click="selectEvaluation(evaluation)"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <AppBadge :tone="evaluationStatusTone(evaluation.status)">{{ evaluationStatusLabel(evaluation.status) }}</AppBadge>
                      <span class="truncate text-[11px] text-muted-foreground">{{ evaluation.retrievalIndexName ?? evaluation.retrievalIndexId }}</span>
                    </div>
                    <p class="mt-2 text-[11px] text-muted-foreground">
                      {{ formatDateTime(evaluation.requestedAt) }} · {{ evaluation.completedCases }}/{{ evaluation.totalCases }} 用例
                    </p>
                  </div>
                  <span v-if="evaluation.metrics?.ndcg !== undefined" class="text-xs font-bold text-primary-strong">nDCG {{ formatPercent(evaluation.metrics.ndcg) }}</span>
                </div>
              </button>
            </div>
            <DomainEmptyState
              v-else-if="evaluations"
              :icon="Activity"
              title="当前评测集没有运行记录"
              description="选择已就绪索引并运行一次离线评测，结果会显示质量与延迟指标。"
            />
          </AppCard>
        </div>

        <AppCard class="mt-7 overflow-hidden">
          <div class="border-b border-border bg-muted/30 p-4">
            <div class="flex items-center gap-2 text-sm font-bold text-ink"><FileSearch :size="16" class="text-primary-strong" />评测运行详情</div>
          </div>
          <div v-if="loadingEvaluationDetail" class="grid gap-3 p-5 sm:grid-cols-4">
            <div v-for="index in 4" :key="index" class="h-16 animate-pulse rounded-md bg-muted" />
          </div>
          <div v-else-if="evaluationDetailError" class="p-5">
            <div class="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong">
              <CircleAlert :size="15" class="mt-0.5 shrink-0" />
              <span>{{ evaluationDetailError.message }}</span>
            </div>
            <AppButton v-if="selectedEvaluationId" class="mt-3" size="sm" @click="selectEvaluation({ id: selectedEvaluationId } as RetrievalEvaluation)">重新加载</AppButton>
          </div>
          <div v-else-if="selectedEvaluationDetail" class="p-5">
            <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <AppBadge :tone="evaluationStatusTone(selectedEvaluationDetail.status)">{{ evaluationStatusLabel(selectedEvaluationDetail.status) }}</AppBadge>
                  <span class="text-xs text-muted-foreground">{{ selectedEvaluationDetail.retrievalIndexName ?? selectedEvaluationDetail.retrievalIndexId }}</span>
                </div>
                <p class="mt-2 text-xs leading-5 text-muted-foreground">{{ selectedEvaluationDetail.summary || `完成 ${selectedEvaluationDetail.completedCases}/${selectedEvaluationDetail.totalCases} 个评测用例。` }}</p>
              </div>
              <span class="text-[11px] text-muted-foreground">{{ formatDateTime(selectedEvaluationDetail.finishedAt ?? selectedEvaluationDetail.requestedAt) }}</span>
            </div>
            <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <div v-for="metric in selectedEvaluationMetricTiles" :key="metric.label" class="border border-border bg-background p-3">
                <span class="text-[11px] text-muted-foreground">{{ metric.label }}</span>
                <strong class="mt-1 block text-base text-ink">{{ metric.value }}</strong>
              </div>
            </div>
            <div v-if="selectedEvaluationSnapshotEntries.length" class="mt-5 border-t border-border pt-5">
              <div class="flex items-center gap-2">
                <Braces :size="15" class="text-primary-strong" />
                <h3 class="text-sm font-bold text-ink">配置快照</h3>
              </div>
              <dl class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div v-for="entry in selectedEvaluationSnapshotEntries" :key="entry.key" class="min-w-0 rounded-md bg-muted/55 p-3">
                  <dt class="break-all text-[10px] text-muted-foreground">{{ entry.key }}</dt>
                  <dd class="mt-1 break-words text-xs font-semibold text-ink">{{ entry.value }}</dd>
                </div>
              </dl>
            </div>
            <div v-if="selectedEvaluationDetail.errorMessage" class="mt-5 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-soft px-3 py-2.5 text-xs leading-5 text-rose-strong">
              <CircleAlert :size="15" class="mt-0.5 shrink-0" />
              <span>{{ selectedEvaluationDetail.errorMessage }}</span>
            </div>
            <div v-if="selectedEvaluationDetail.cases?.length" class="mt-5 border-t border-border pt-5">
              <h3 class="text-sm font-bold text-ink">抽样用例</h3>
              <div class="mt-3 grid gap-2">
                <article v-for="evaluationCase in selectedEvaluationDetail.cases.slice(0, 5)" :key="evaluationCase.id" class="flex items-start gap-3 rounded-md bg-muted/45 p-3">
                  <span class="mt-0.5 size-2 shrink-0 rounded-full" :class="evaluationCase.status === 'PASSED' ? 'bg-primary' : evaluationCase.status === 'FAILED' ? 'bg-rose-strong' : 'bg-border'" />
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <strong class="min-w-0 truncate text-xs text-ink">{{ evaluationCase.query }}</strong>
                      <AppBadge v-if="evaluationCase.expectedEmpty" tone="neutral">预期无答案</AppBadge>
                      <AppBadge v-if="evaluationCase.returnedEmpty" :tone="evaluationCase.expectedEmpty ? 'green' : 'amber'">返回空结果</AppBadge>
                      <span v-if="evaluationCase.latencyMs !== undefined" class="text-[10px] text-muted-foreground">{{ formatMetric(evaluationCase.latencyMs, ' ms') }}</span>
                    </div>
                    <p class="mt-1 text-[11px] leading-5 text-muted-foreground">{{ evaluationCase.reason || evaluationCase.topResultSummary || '暂无结果摘要' }}</p>
                  </div>
                </article>
              </div>
            </div>
          </div>
          <DomainEmptyState v-else :icon="Sparkles" title="选择一条评测运行" description="从运行历史选择记录，这里会显示质量指标、延迟和抽样用例。" />
        </AppCard>
      </section>
    </template>
  </div>
</template>
