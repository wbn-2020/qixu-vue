<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Cpu,
  Database,
  LockKeyhole,
  RefreshCw,
  ServerCog,
  ShieldCheck,
} from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { getRetrievalCapabilities } from '@/api/retrieval'
import AiRuntimePanel from '@/components/ai/AiRuntimePanel.vue'
import AiUsagePanel from '@/components/ai/AiUsagePanel.vue'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import type {
  RetrievalCapabilities,
  RetrievalMode,
  RetrievalProviderCapability,
} from '@/types/retrieval'

const router = useRouter()

const capabilities = ref<RetrievalCapabilities>()
const loading = ref(true)
const error = ref<ApiError>()
const contractPending = ref(false)
let abortController: AbortController | undefined

const embeddingProviders = computed(() =>
  (capabilities.value?.providers ?? []).filter((provider) => provider.roles.includes('EMBEDDING')),
)
const readyProviders = computed(() =>
  embeddingProviders.value.filter(providerAvailable),
)
const modelCount = computed(() =>
  embeddingProviders.value.reduce((total, provider) => total + (provider.models?.length ?? 0), 0),
)
const vectorModes = computed(() =>
  (capabilities.value?.supportedModes ?? []).filter((mode) => mode === 'VECTOR' || mode === 'HYBRID'),
)
const degradedProviders = computed(() =>
  embeddingProviders.value.filter((provider) => provider.degraded || !providerAvailable(provider)),
)
const fallbackLabel = computed(() =>
  capabilities.value?.fullTextFallbackEnabled ? 'MySQL 全文' : '未声明',
)
const emptyTitle = computed(() => {
  if (contractPending.value) return '后端尚未提供检索能力接口'
  if (error.value) return '暂时无法加载 Embedding 状态'
  return '尚未登记 Embedding Provider'
})
const emptyDescription = computed(() => {
  if (contractPending.value) return '接口接入后，这里只展示后端返回的非敏感能力声明。'
  if (error.value) return '请检查后端检索能力接口后重试，前端不会尝试读取本地配置或凭据。'
  return '向量与混合检索保持默认关闭；后端登记 Provider 和模型后会自动显示。'
})

function providerAvailable(provider: RetrievalProviderCapability) {
  return provider.enabled && provider.configured && (provider.available ?? provider.configured)
}

function providerStatus(provider: RetrievalProviderCapability) {
  if (provider.degraded) return { label: '降级', tone: 'amber' as const }
  if (!provider.enabled) return { label: '默认关闭', tone: 'neutral' as const }
  if (!provider.configured || provider.available === false) return { label: '不可用', tone: 'rose' as const }
  return { label: '可用', tone: 'green' as const }
}

function retrievalModeLabel(mode: RetrievalMode) {
  const labels: Record<RetrievalMode, string> = {
    MYSQL_FULLTEXT: 'MySQL 全文',
    VECTOR: '向量检索',
    HYBRID: '混合检索',
  }
  return labels[mode]
}

function toApiError(caught: unknown) {
  return caught instanceof ApiError
    ? caught
    : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载 Embedding 能力时发生未知错误')
}

async function loadCapabilities() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  contractPending.value = false
  try {
    capabilities.value = await getRetrievalCapabilities(abortController.signal)
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    const apiError = toApiError(caught)
    if (apiError.status === 404) {
      contractPending.value = true
      capabilities.value = {
        supportedModes: ['MYSQL_FULLTEXT'],
        providers: [],
        defaultMode: 'MYSQL_FULLTEXT',
        evaluationEnabled: false,
        fullTextFallbackEnabled: true,
      }
    } else {
      error.value = apiError
      capabilities.value = undefined
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadCapabilities)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader
      title="AI 配置与观测"
      description="管理后端已登记的聊天模型路由，查看调用审计，并核对向量检索所需的 Embedding 能力。"
    >
      <template #actions>
        <AppButton variant="icon" aria-label="刷新 Embedding 配置" title="刷新 Embedding 配置" :disabled="loading" @click="loadCapabilities">
          <RefreshCw :size="16" />
        </AppButton>
        <AppButton @click="router.push('/settings')">
          <ArrowLeft :size="16" />
          设置总览
        </AppButton>
      </template>
    </DomainPageHeader>

    <AiRuntimePanel />
    <AiUsagePanel />

    <section class="space-y-4">
      <div>
        <div class="flex items-center gap-2">
          <Cpu :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold text-ink">Embedding 与检索能力</h2>
        </div>
        <p class="mt-1 text-xs leading-5 text-muted-foreground">
          只读展示后端公开的向量 Provider、模型、维度和降级策略。
        </p>
      </div>

    <div
      v-if="contractPending || error"
      class="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-soft px-4 py-3 text-sm text-amber-strong"
      role="status"
    >
      <CircleAlert :size="18" class="mt-0.5 shrink-0" />
      <div class="min-w-0 flex-1">
        <p>{{ contractPending ? '后端暂未提供检索能力接口，当前仅展示安全空状态。' : error?.message }}</p>
        <p v-if="error?.traceId" class="mt-1 break-all font-mono text-[11px] opacity-75">trace {{ error.traceId }}</p>
      </div>
    </div>

    <PageSkeleton v-if="loading && !capabilities" />
    <template v-else-if="capabilities">
      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-lg border border-border bg-card p-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <ServerCog :size="15" class="text-primary-strong" />
            Embedding Provider
          </div>
          <div class="mt-2 flex items-end justify-between gap-3">
            <strong class="text-2xl text-ink">{{ embeddingProviders.length }}</strong>
            <AppBadge :tone="readyProviders.length ? 'green' : 'neutral'">{{ readyProviders.length }} 个可用</AppBadge>
          </div>
        </div>
        <div class="rounded-lg border border-border bg-card p-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Cpu :size="15" class="text-blue-strong" />
            已声明模型
          </div>
          <div class="mt-2 flex items-end justify-between gap-3">
            <strong class="text-2xl text-ink">{{ modelCount }}</strong>
            <span class="text-xs text-muted-foreground">含向量维度</span>
          </div>
        </div>
        <div class="rounded-lg border border-border bg-card p-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <ShieldCheck :size="15" class="text-primary-strong" />
            向量模式
          </div>
          <div class="mt-2 flex items-end justify-between gap-3">
            <strong class="text-2xl text-ink">{{ vectorModes.length }}</strong>
            <AppBadge tone="neutral">默认关闭</AppBadge>
          </div>
        </div>
        <div class="rounded-lg border border-border bg-card p-4">
          <div class="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Database :size="15" class="text-accent" />
            故障降级
          </div>
          <div class="mt-2 min-w-0">
            <strong class="block truncate text-sm text-ink">{{ fallbackLabel }}</strong>
            <span class="mt-1 block text-xs text-muted-foreground">{{ degradedProviders.length }} 个 Provider 需关注</span>
          </div>
        </div>
      </section>

      <section class="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]">
        <AppCard class="overflow-hidden">
          <div class="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-start sm:p-6">
            <div>
              <div class="flex items-center gap-2">
                <Cpu :size="17" class="text-primary-strong" />
                <h2 class="text-base font-bold text-ink">Embedding 能力声明</h2>
                <AppBadge tone="neutral">{{ embeddingProviders.length }}</AppBadge>
              </div>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">展示 Provider code、模型、维度、支持模式和可用性，不展示 Endpoint、密钥或鉴权头。</p>
            </div>
            <AppBadge tone="blue">只读</AppBadge>
          </div>

          <div v-if="embeddingProviders.length" class="divide-y divide-border">
            <article v-for="provider in embeddingProviders" :key="provider.code" class="p-5 sm:p-6">
              <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong class="text-sm text-ink">{{ provider.name }}</strong>
                    <AppBadge :tone="providerStatus(provider).tone">{{ providerStatus(provider).label }}</AppBadge>
                  </div>
                  <p class="mt-1 break-all font-mono text-[10px] text-muted-foreground">{{ provider.code }}</p>
                </div>
                <div class="flex flex-wrap gap-1">
                  <span v-for="mode in provider.supportedModes" :key="mode" class="rounded bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                    {{ retrievalModeLabel(mode) }}
                  </span>
                </div>
              </div>

              <p v-if="provider.degradationReason || provider.message" class="mt-3 text-xs leading-5" :class="provider.degraded ? 'text-amber-strong' : 'text-muted-foreground'">
                {{ provider.degradationReason || provider.message }}
              </p>

              <div class="mt-4 overflow-x-auto rounded-md border border-border">
                <table class="min-w-full text-left text-xs">
                  <thead class="bg-muted/55 text-[10px] text-muted-foreground">
                    <tr>
                      <th class="px-3 py-2 font-semibold">模型</th>
                      <th class="px-3 py-2 font-semibold">维度</th>
                      <th class="px-3 py-2 font-semibold">状态</th>
                    </tr>
                  </thead>
                  <tbody v-if="provider.models?.length" class="divide-y divide-border">
                    <tr v-for="model in provider.models" :key="model.code">
                      <td class="px-3 py-2.5">
                        <strong class="block text-xs text-ink">{{ model.name }}</strong>
                        <span class="mt-0.5 block font-mono text-[10px] text-muted-foreground">{{ model.code }}</span>
                      </td>
                      <td class="px-3 py-2.5 font-semibold text-ink">{{ model.dimension ?? '未声明' }}</td>
                      <td class="px-3 py-2.5">
                        <AppBadge :tone="model.enabled === false ? 'neutral' : 'green'">{{ model.enabled === false ? '关闭' : '可选' }}</AppBadge>
                      </td>
                    </tr>
                  </tbody>
                  <tbody v-else>
                    <tr>
                      <td class="px-3 py-4 text-muted-foreground" colspan="3">后端未返回可用模型，向量索引不能创建。</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <dl v-if="provider.dataResidency || provider.fallbackProviderCode" class="mt-4 grid gap-3 sm:grid-cols-2">
                <div v-if="provider.dataResidency" class="rounded-md bg-muted/55 p-3">
                  <dt class="text-[10px] text-muted-foreground">数据驻留</dt>
                  <dd class="mt-1 text-xs font-semibold text-ink">{{ provider.dataResidency }}</dd>
                </div>
                <div v-if="provider.fallbackProviderCode" class="rounded-md bg-muted/55 p-3">
                  <dt class="text-[10px] text-muted-foreground">降级 Provider</dt>
                  <dd class="mt-1 text-xs font-semibold text-ink">{{ provider.fallbackProviderCode }}</dd>
                </div>
              </dl>
            </article>
          </div>
          <DomainEmptyState v-else :icon="Cpu" :title="emptyTitle" :description="emptyDescription" />
        </AppCard>

        <div class="space-y-5">
          <AppCard class="p-5 sm:p-6">
            <div class="flex items-center gap-2">
              <ShieldCheck :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">运行边界</h2>
            </div>
            <div class="mt-4 grid gap-3">
              <div class="flex items-start gap-3 rounded-md bg-muted/65 px-3 py-3">
                <Check :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
                <p class="text-xs leading-5 text-muted-foreground">VECTOR 与 HYBRID 保持默认关闭，先经过离线评测和影子检索。</p>
              </div>
              <div class="flex items-start gap-3 rounded-md bg-muted/65 px-3 py-3">
                <Check :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
                <p class="text-xs leading-5 text-muted-foreground">Provider 不可用或超时时，检索控制台保留 MySQL 全文降级状态。</p>
              </div>
              <div class="flex items-start gap-3 rounded-md bg-muted/65 px-3 py-3">
                <Check :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
                <p class="text-xs leading-5 text-muted-foreground">模型变更需要重建并验证索引，不在此页面直接切换真实流量。</p>
              </div>
            </div>
          </AppCard>

          <AppCard class="p-5 sm:p-6">
            <div class="flex items-center gap-2">
              <LockKeyhole :size="17" class="text-primary-strong" />
              <h2 class="text-base font-bold text-ink">敏感信息隔离</h2>
            </div>
            <p class="mt-3 text-xs leading-5 text-muted-foreground">本页没有密钥输入框，也不会读取、展示、缓存或提交 API Key、Authorization Header、数据库密码和厂商私密参数。</p>
            <div class="mt-4 rounded-md border border-primary/20 bg-primary-soft/60 px-3 py-3 text-xs leading-5 text-primary-strong">
              任何凭据配置都必须在后端受控环境完成，前端只消费经过脱敏的能力声明。
            </div>
          </AppCard>
        </div>
      </section>
    </template>
    </section>
  </div>
</template>
