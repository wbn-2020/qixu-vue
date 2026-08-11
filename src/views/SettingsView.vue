<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Database, HardDrive, KeyRound, RotateCw, ServerCog } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { getWorkspaceSettings } from '@/api/settings'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import type { WorkspaceSettings } from '@/types/settings'

const workspace = ref<WorkspaceSettings>()
const loading = ref(true)
const error = ref<ApiError>()
let abortController: AbortController | undefined

async function loadSettings() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    workspace.value = await getWorkspaceSettings(abortController.signal)
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载设置时发生未知错误')
  } finally {
    loading.value = false
  }
}

onMounted(loadSettings)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="设置" description="查看本地工作区、存储边界与 AI Provider 的配置状态。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新设置" title="刷新设置" :disabled="loading" @click="loadSettings">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !workspace" />
    <PageError v-else-if="error && !workspace" :message="error.message" :trace-id="error.traceId" @retry="loadSettings" />
    <template v-else-if="workspace">
      <AppCard class="overflow-hidden">
        <div class="flex items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
          <div>
            <span class="text-xs font-semibold text-muted-foreground">当前工作区</span>
            <h2 class="mt-1 text-lg font-bold text-ink">{{ workspace.name }}</h2>
            <p class="mt-1 text-xs text-muted-foreground">工作区 ID：{{ workspace.id }}</p>
          </div>
          <AppBadge tone="green">{{ statusLabel(workspace.status) }}</AppBadge>
        </div>
        <dl class="grid sm:grid-cols-3">
          <div class="border-b border-border p-5 sm:border-b-0 sm:border-r">
            <dt class="text-xs text-muted-foreground">时区</dt>
            <dd class="mt-1.5 text-sm font-bold">{{ workspace.timezone }}</dd>
          </div>
          <div class="border-b border-border p-5 sm:border-b-0 sm:border-r">
            <dt class="text-xs text-muted-foreground">语言</dt>
            <dd class="mt-1.5 text-sm font-bold">{{ workspace.locale }}</dd>
          </div>
          <div class="p-5">
            <dt class="text-xs text-muted-foreground">数据版本</dt>
            <dd class="mt-1.5 text-sm font-bold">v{{ workspace.version }}</dd>
          </div>
        </dl>
      </AppCard>

      <section class="grid gap-3 md:grid-cols-2">
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Database :size="17" />MySQL 数据</div>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">项目、任务、知识库与复盘使用结构化数据库保存。</p>
          <AppBadge class="mt-4" tone="green">本地模式</AppBadge>
        </AppCard>
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><HardDrive :size="17" />文件存储</div>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">当前使用受控本地目录，接口层已预留云存储替换边界。</p>
          <AppBadge class="mt-4" tone="blue">LOCAL</AppBadge>
        </AppCard>
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><ServerCog :size="17" />AI Provider</div>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">默认安全 Mock；启用 real-ai profile 后使用 OpenAI 兼容接口。</p>
          <AppBadge class="mt-4" tone="amber">环境变量配置</AppBadge>
        </AppCard>
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><KeyRound :size="17" />凭据边界</div>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">API Key 与数据库密码不写入前端、本地存储或版本库。</p>
          <AppBadge class="mt-4" tone="green">不持久化密钥</AppBadge>
        </AppCard>
      </section>
    </template>
  </div>
</template>
