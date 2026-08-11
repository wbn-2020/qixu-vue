<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { MessageSquareMore, Play, RotateCw, Sparkles, SquareCheckBig } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  completeInterviewSession,
  createInterviewSession,
  listInterviewSessions,
  startInterviewSession,
} from '@/api/interviews'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { InterviewSession, InterviewStyle } from '@/types/growth'

const styles: Array<{ value: InterviewStyle; label: string; description: string }> = [
  { value: 'FRIENDLY', label: '友好引导', description: '帮助你先进入状态，再逐步深入。' },
  { value: 'TECHNICAL', label: '技术深挖', description: '围绕原理、边界和工程取舍连续追问。' },
  { value: 'PRESSURE', label: '压力面试', description: '更短反馈、更高追问密度，检验稳定性。' },
  { value: 'HIRING_MANAGER', label: '招聘经理', description: '关注项目影响、协作与业务判断。' },
  { value: 'SYSTEM_DESIGN', label: '系统设计', description: '聚焦容量、数据、可靠性和演进方案。' },
]

const appStore = useAppStore()
const sessions = ref<InterviewSession[]>([])
const selectedStyle = ref<InterviewStyle>('TECHNICAL')
const selectedSessionId = ref('')
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const score = ref(75)
const feedback = ref('')
const transcript = ref('')
let abortController: AbortController | undefined

const selectedSession = computed(() => sessions.value.find((item) => item.id === selectedSessionId.value))

async function loadSessions() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    sessions.value = await listInterviewSessions(abortController.signal)
    selectedSessionId.value ||= sessions.value[0]?.id ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载模拟面试时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function createSession() {
  busy.value = true
  try {
    const session = await createInterviewSession({ style: selectedStyle.value })
    sessions.value.unshift(session)
    selectedSessionId.value = session.id
    appStore.showToast('模拟面试已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '模拟面试创建失败')
  } finally {
    busy.value = false
  }
}

async function startSession() {
  if (!selectedSession.value) return
  busy.value = true
  try {
    const session = await startInterviewSession(selectedSession.value)
    replaceSession(session)
    appStore.showToast('面试计时已开始')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '面试启动失败')
  } finally {
    busy.value = false
  }
}

async function completeSession() {
  if (!selectedSession.value) return
  busy.value = true
  try {
    const session = await completeInterviewSession(selectedSession.value, {
      overallScore: score.value,
      transcriptJson: transcript.value.trim() || undefined,
      feedback: feedback.value.trim() || undefined,
    })
    replaceSession(session)
    appStore.showToast('面试复盘已保存')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '面试复盘保存失败')
  } finally {
    busy.value = false
  }
}

function replaceSession(session: InterviewSession) {
  sessions.value = sessions.value.map((item) => (item.id === session.id ? session : item))
}

onMounted(loadSessions)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="模拟面试" description="选择面试官风格，记录过程与反馈；AI 只生成草稿和评分建议。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新面试记录" title="刷新面试记录" :disabled="loading" @click="loadSessions">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !sessions.length" />
    <PageError v-else-if="error && !sessions.length" :message="error.message" :trace-id="error.traceId" @retry="loadSessions" />
    <div v-else class="grid gap-7 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
      <aside>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <Sparkles :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">面试官风格</h2>
        </div>
        <div class="mt-3 grid gap-2">
          <button
            v-for="style in styles"
            :key="style.value"
            class="rounded-md border p-3 text-left transition-colors"
            :class="selectedStyle === style.value ? 'border-primary bg-primary-soft' : 'border-border hover:bg-muted'"
            @click="selectedStyle = style.value"
          >
            <strong class="text-sm">{{ style.label }}</strong>
            <p class="mt-1 text-xs leading-5 text-muted-foreground">{{ style.description }}</p>
          </button>
        </div>
        <AppButton class="mt-4 w-full" variant="primary" :disabled="busy" @click="createSession">
          <MessageSquareMore :size="16" />
          创建模拟面试
        </AppButton>
      </aside>

      <main>
        <AppCard v-if="selectedSession" class="overflow-hidden">
          <div class="border-b border-border bg-primary-soft p-5 sm:p-6">
            <div class="flex items-center justify-between gap-4">
              <AppBadge tone="green">{{ selectedSession.style }}</AppBadge>
              <span class="text-xs font-bold text-primary-strong">{{ statusLabel(selectedSession.status) }}</span>
            </div>
            <h2 class="mt-4 text-xl font-bold text-ink">
              {{ selectedSession.status === 'PLANNED' ? '准备好后开始本次模拟面试' : '模拟面试记录' }}
            </h2>
            <p class="mt-2 text-sm leading-6 text-primary-strong/80">
              真实问答内容后续由 AI Provider 对话接口补充；当前先保留会话、风格、评分和复盘闭环。
            </p>
          </div>
          <div class="p-5 sm:p-6">
            <div v-if="selectedSession.status === 'PLANNED'" class="py-10 text-center">
              <MessageSquareMore :size="36" class="mx-auto text-primary-strong" />
              <p class="mt-3 text-sm font-bold">面试尚未开始</p>
              <AppButton class="mt-5" variant="primary" :disabled="busy" @click="startSession">
                <Play :size="16" />
                开始面试
              </AppButton>
            </div>
            <div v-else-if="selectedSession.status === 'RUNNING'" class="space-y-4">
              <div class="rounded-md bg-muted p-4 text-sm leading-6">
                正在进行：请记录关键追问、你的回答和需要补证的项目事实。
              </div>
              <textarea v-model="transcript" class="min-h-56 w-full resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-6 outline-none" placeholder="记录问答过程或粘贴结构化 JSON" />
            </div>
            <div v-else class="py-6">
              <strong class="text-4xl">{{ selectedSession.overallScore ?? '-' }}</strong>
              <span class="ml-2 text-sm text-muted-foreground">综合评分</span>
              <p class="mt-4 whitespace-pre-wrap text-sm leading-6">{{ selectedSession.feedback || '尚未填写反馈。' }}</p>
            </div>
          </div>
        </AppCard>
        <AppCard v-else class="p-5">
          <DomainEmptyState :icon="MessageSquareMore" title="还没有面试记录" description="选择左侧风格并创建一场模拟面试。" />
        </AppCard>
      </main>

      <AppCard class="h-fit p-5">
        <div class="flex items-center gap-2 text-sm font-bold"><SquareCheckBig :size="16" />本场复盘</div>
        <form class="mt-4 grid gap-3" @submit.prevent="completeSession">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">综合评分：{{ score }}</span>
            <input v-model.number="score" type="range" min="0" max="100" step="5" class="accent-primary" />
          </label>
          <textarea v-model="feedback" class="min-h-32 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none" placeholder="优势、风险点和下一步练习方向" />
          <AppButton
            variant="primary"
            type="submit"
            :disabled="busy || selectedSession?.status !== 'RUNNING'"
          >
            完成并保存复盘
          </AppButton>
        </form>
      </AppCard>
    </div>
  </div>
</template>
