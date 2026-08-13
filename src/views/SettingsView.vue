<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ArrowUpRight, Database, HardDrive, KeyRound, LogOut, RotateCw, ServerCog, ShieldCheck } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

import { ApiError } from '@/api/client'
import { changePassword } from '@/api/auth'
import { getWorkspaceSettings } from '@/api/settings'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import type { WorkspaceSettings } from '@/types/settings'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'

const workspace = ref<WorkspaceSettings>()
const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()
const loading = ref(true)
const error = ref<ApiError>()
const passwordBusy = ref(false)
const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmation: '',
})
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

async function submitPassword() {
  if (passwordForm.newPassword.length < 12) {
    appStore.showToast('新密码至少需要 12 个字符')
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirmation) {
    appStore.showToast('两次输入的新密码不一致')
    return
  }
  passwordBusy.value = true
  try {
      await changePassword(passwordForm.currentPassword, passwordForm.newPassword)
      authStore.clearSession()
  } catch (caught) {
    appStore.showToast(
      caught instanceof ApiError ? caught.message : '密码更新没有完成',
    )
  } finally {
    passwordBusy.value = false
  }
}

async function signOut() {
  try {
    await authStore.logout()
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '退出登录没有完成')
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
          <p class="mt-2 text-sm leading-6 text-muted-foreground">选择后端已登记的 Provider 和模型，密钥与供应商参数由后端本地配置管理。</p>
          <div class="mt-4 flex flex-wrap items-center gap-2">
            <AppBadge tone="blue">可配置</AppBadge>
            <AppButton size="sm" @click="router.push('/settings/ai')">
              管理 AI 模型
              <ArrowUpRight :size="14" />
            </AppButton>
          </div>
        </AppCard>
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><KeyRound :size="17" />凭据边界</div>
          <p class="mt-2 text-sm leading-6 text-muted-foreground">密钥与数据库密码不写入前端、本地存储或版本库。</p>
          <AppBadge class="mt-4" tone="green">不持久化密钥</AppBadge>
        </AppCard>
      </section>

      <section class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.72fr)]">
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><ShieldCheck :size="17" />账号与会话</div>
          <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt class="text-xs text-muted-foreground">用户</dt>
              <dd class="mt-1 font-semibold">{{ authStore.session?.displayName }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted-foreground">用户名</dt>
              <dd class="mt-1 font-semibold">{{ authStore.session?.username }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted-foreground">工作区角色</dt>
              <dd class="mt-1 font-semibold">{{ authStore.session?.workspace.role }}</dd>
            </div>
          </dl>
          <AppButton class="mt-5" size="sm" @click="signOut"><LogOut :size="15" />退出登录</AppButton>
        </AppCard>
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><KeyRound :size="17" />修改密码</div>
          <form class="mt-4 grid gap-3" @submit.prevent="submitPassword">
            <input v-model="passwordForm.currentPassword" class="h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" type="password" autocomplete="current-password" placeholder="当前密码" />
            <input v-model="passwordForm.newPassword" class="h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" type="password" autocomplete="new-password" placeholder="新密码，至少 12 个字符" />
            <input v-model="passwordForm.confirmation" class="h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" type="password" autocomplete="new-password" placeholder="再次输入新密码" />
            <AppButton variant="primary" size="sm" type="submit" :disabled="passwordBusy">
              {{ passwordBusy ? '正在更新...' : '更新密码并重新登录' }}
            </AppButton>
          </form>
        </AppCard>
      </section>
    </template>
  </div>
</template>
