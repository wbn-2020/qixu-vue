<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Check,
  CircleAlert,
  Cpu,
  LockKeyhole,
  RefreshCw,
  Save,
  ServerCog,
} from 'lucide-vue-next'

import { getAiSettings, updateAiSettings } from '@/api/ai'
import { ApiError } from '@/api/client'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { AiProviderSetting, AiSettings } from '@/types/ai'

const appStore = useAppStore()
const settings = ref<AiSettings>()
const selectedProviderId = ref('')
const selectedModel = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref<ApiError>()
let abortController: AbortController | undefined

const selectableProviders = computed(() =>
  (settings.value?.providers ?? []).filter(
    (provider) => provider.enabled && provider.configured && provider.models.length > 0,
  ),
)
const selectedProvider = computed(() =>
  settings.value?.providers.find((provider) => provider.id === selectedProviderId.value),
)
const activeProvider = computed(() =>
  settings.value?.providers.find((provider) => provider.id === settings.value?.activeProvider),
)
const changed = computed(
  () =>
    selectedProviderId.value !== (settings.value?.activeProvider ?? '') ||
    selectedModel.value !== (settings.value?.activeModel ?? ''),
)
const canSave = computed(
  () =>
    changed.value &&
    Boolean(
      selectedProvider.value?.enabled &&
        selectedProvider.value.configured &&
        selectedProvider.value.models.includes(selectedModel.value),
    ),
)

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

function providerStatus(provider: AiProviderSetting) {
  if (!provider.enabled) return { label: '已关闭', tone: 'neutral' as const }
  if (!provider.configured) return { label: '待配置', tone: 'amber' as const }
  if (!provider.models.length) return { label: '缺少模型', tone: 'amber' as const }
  return { label: '可选择', tone: 'green' as const }
}

function syncSelection(response: AiSettings) {
  settings.value = response
  const provider =
    response.providers.find((item) => item.id === response.activeProvider) ??
    response.providers.find((item) => item.enabled && item.configured && item.models.length) ??
    response.providers[0]
  selectedProviderId.value = provider?.id ?? ''
  selectedModel.value =
    provider?.models.includes(response.activeModel ?? '')
      ? response.activeModel ?? ''
      : provider?.models[0] ?? ''
}

function chooseProvider(provider: AiProviderSetting) {
  if (!provider.enabled || !provider.configured || !provider.models.length) return
  selectedProviderId.value = provider.id
  selectedModel.value =
    provider.id === settings.value?.activeProvider &&
    provider.models.includes(settings.value?.activeModel ?? '')
      ? settings.value?.activeModel ?? provider.models[0]
      : provider.models[0]
}

async function loadSettings() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    syncSelection(await getAiSettings(abortController.signal))
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value = toApiError(caught, '加载聊天模型配置时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function saveSettings() {
  if (!canSave.value) return
  saving.value = true
  try {
    syncSelection(
      await updateAiSettings({
        providerId: selectedProviderId.value,
        model: selectedModel.value,
      }),
    )
    appStore.showToast('默认聊天模型已更新')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '更新聊天模型没有完成').message)
  } finally {
    saving.value = false
  }
}

onMounted(loadSettings)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <AppCard class="overflow-hidden">
    <div class="flex flex-col justify-between gap-3 border-b border-border p-5 sm:flex-row sm:items-start sm:p-6">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <ServerCog :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold text-ink">聊天模型运行配置</h2>
          <AppBadge v-if="activeProvider" tone="green">
            {{ activeProvider.id }} · {{ settings?.activeModel }}
          </AppBadge>
        </div>
        <p class="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
          选择后端已登记且可用的 Provider 与模型。凭据、鉴权头和连接参数不会进入浏览器。
        </p>
      </div>
      <AppButton
        variant="icon"
        aria-label="刷新聊天模型配置"
        title="刷新聊天模型配置"
        :disabled="loading"
        @click="loadSettings"
      >
        <RefreshCw :size="16" />
      </AppButton>
    </div>

    <div
      v-if="error"
      class="flex items-start gap-3 border-b border-amber-200 bg-amber-soft px-5 py-3 text-sm text-amber-strong"
      role="status"
    >
      <CircleAlert :size="17" class="mt-0.5 shrink-0" />
      <div class="min-w-0 flex-1">
        <p>{{ error.message }}</p>
        <p v-if="error.traceId" class="mt-1 break-all font-mono text-[11px] opacity-75">
          trace {{ error.traceId }}
        </p>
      </div>
    </div>

    <div v-if="loading && !settings" class="grid gap-3 p-5 sm:p-6">
      <span v-for="index in 3" :key="index" class="h-14 animate-pulse rounded-md bg-muted" />
    </div>
    <div v-else-if="settings" class="grid xl:grid-cols-[minmax(0,1fr)_320px]">
      <div class="divide-y divide-border xl:border-r xl:border-border">
        <button
          v-for="provider in settings.providers"
          :key="provider.id"
          type="button"
          class="flex w-full items-start gap-3 px-5 py-4 text-left transition-colors sm:px-6"
          :class="
            selectedProviderId === provider.id
              ? 'bg-primary-soft/45'
              : provider.enabled && provider.configured && provider.models.length
                ? 'hover:bg-muted/55'
                : 'cursor-not-allowed opacity-65'
          "
          :disabled="!provider.enabled || !provider.configured || !provider.models.length"
          :aria-pressed="selectedProviderId === provider.id"
          @click="chooseProvider(provider)"
        >
          <span
            class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md"
            :class="selectedProviderId === provider.id ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'"
          >
            <Check v-if="selectedProviderId === provider.id" :size="15" />
            <Cpu v-else :size="15" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-2">
              <strong class="text-sm text-ink">{{ provider.id }}</strong>
              <AppBadge :tone="providerStatus(provider).tone">{{ providerStatus(provider).label }}</AppBadge>
              <AppBadge v-if="provider.id === settings.activeProvider" tone="blue">当前</AppBadge>
            </span>
            <span class="mt-1 block text-xs text-muted-foreground">
              {{ provider.type }} · {{ provider.models.length }} 个模型
            </span>
          </span>
        </button>
        <div v-if="!settings.providers.length" class="px-5 py-10 text-center text-sm text-muted-foreground">
          后端尚未登记聊天模型 Provider。
        </div>
      </div>

      <form class="flex flex-col p-5 sm:p-6" @submit.prevent="saveSettings">
        <div class="flex items-center gap-2">
          <Cpu :size="16" class="text-primary-strong" />
          <h3 class="text-sm font-bold text-ink">默认模型</h3>
        </div>
        <label class="mt-4 grid gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">Provider</span>
          <input
            class="h-9 rounded-md border border-input bg-muted/55 px-3 text-sm text-ink outline-none"
            :value="selectedProvider?.id || '未选择'"
            readonly
          />
        </label>
        <label class="mt-3 grid gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">模型</span>
          <select
            v-model="selectedModel"
            class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none"
            :disabled="!selectedProvider?.models.length"
          >
            <option v-for="model in selectedProvider?.models ?? []" :key="model" :value="model">
              {{ model }}
            </option>
          </select>
        </label>
        <div class="mt-4 flex items-start gap-2 rounded-md bg-muted/65 px-3 py-3">
          <LockKeyhole :size="15" class="mt-0.5 shrink-0 text-primary-strong" />
          <p class="text-xs leading-5 text-muted-foreground">
            此操作只切换后端允许的默认路由，不创建、读取或展示任何 API Key。
          </p>
        </div>
        <AppButton class="mt-5 w-full" variant="primary" type="submit" :disabled="saving || !canSave">
          <Save :size="15" />
          {{ saving ? '正在保存' : changed ? '保存默认模型' : '当前配置已生效' }}
        </AppButton>
        <p class="mt-3 text-center text-[11px] text-muted-foreground">
          {{ selectableProviders.length }} 个 Provider 当前可选择
        </p>
      </form>
    </div>
  </AppCard>
</template>
