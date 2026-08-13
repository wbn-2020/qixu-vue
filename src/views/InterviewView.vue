<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Bot, MessageSquareMore, Play, RotateCw, Send, Sparkles, SquareCheckBig, WandSparkles } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  answerAiInterview,
  completeInterviewSession,
  createInterviewSession,
  listInterviewSessions,
  startAiInterviewSession,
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
const aiContext = ref('')
const aiQuestion = ref('')
const aiAnswer = ref('')
const aiFeedback = ref('')
const aiScore = ref<number>()
const aiBusy = ref(false)
let abortController: AbortController | undefined

const selectedSession = computed(() => sessions.value.find((item) => item.id === selectedSessionId.value))
const transcriptTurns = computed<Array<{ role?: string; kind?: string; content?: string; createdAt?: string }>>(() => {
  const value = selectedSession.value?.transcriptJson
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
})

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

async function startAiSession() {
  if (!selectedSession.value) return
  aiBusy.value = true
  try {
    const result = await startAiInterviewSession(selectedSession.value, aiContext.value)
    replaceSession(result.session)
    aiQuestion.value = result.question || ''
    if (result.aiStatus === 'FAILED') {
      appStore.showToast(result.message || '面试已开始，但 AI 暂时不可用')
    } else {
      appStore.showToast('面试已开始，首题已生成')
    }
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : 'AI 面试启动失败')
  } finally {
    aiBusy.value = false
  }
}

async function submitAiAnswer() {
  if (!selectedSession.value || !aiAnswer.value.trim()) {
    appStore.showToast('先写下本轮回答')
    return
  }
  aiBusy.value = true
  try {
    const result = await answerAiInterview(selectedSession.value, {
      answer: aiAnswer.value.trim(),
      context: aiContext.value,
    })
    replaceSession(result.session)
    aiQuestion.value = result.nextQuestion || ''
    aiFeedback.value = result.feedback || result.message || ''
    aiScore.value = result.score
    aiAnswer.value = ''
    if (result.aiStatus === 'FAILED') {
      appStore.showToast(result.message || '回答已记录，AI 暂时不可用')
    }
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : 'AI 面试回答提交失败')
  } finally {
    aiBusy.value = false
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
    <DomainPageHeader title="模拟面试" description="选择面试官风格，让 AI 逐轮提问、反馈和追问；人工记录始终保留。">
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
              先把岗位、项目或技术方向写进上下文，再决定由 AI 主持本场，或只记录一次人工面试。
            </p>
          </div>
          <div class="p-5 sm:p-6">
            <div v-if="selectedSession.status === 'PLANNED'" class="py-10 text-center">
              <MessageSquareMore :size="36" class="mx-auto text-primary-strong" />
              <p class="mt-3 text-sm font-bold">面试尚未开始</p>
              <div class="mx-auto mt-5 grid max-w-sm gap-2 sm:grid-cols-2">
                <AppButton variant="primary" :disabled="busy || aiBusy" @click="startAiSession">
                  <WandSparkles :size="16" />
                  AI 开始
                </AppButton>
                <AppButton :disabled="busy || aiBusy" @click="startSession">
                  <Play :size="16" />
                  仅记录
                </AppButton>
              </div>
            </div>
            <div v-else-if="selectedSession.status === 'RUNNING'" class="space-y-4">
              <div class="flex items-start gap-3 rounded-md border border-primary/20 bg-primary-soft/60 p-4 text-sm leading-6 text-primary-strong">
                <Bot :size="18" class="mt-0.5 shrink-0" />
                <div class="min-w-0">
                  <strong class="block text-xs">本场 AI 面试</strong>
                  <span class="mt-1 block text-xs text-primary-strong/80">回答会被追加到本场转录，AI 失败时也会保留你的回答。</span>
                </div>
              </div>

              <div v-if="transcriptTurns.length" class="space-y-2">
                <div
                  v-for="(turn, index) in transcriptTurns"
                  :key="`${turn.createdAt ?? index}-${index}`"
                  class="rounded-md px-3 py-2.5 text-sm leading-6"
                  :class="turn.role === 'ASSISTANT' ? 'bg-primary-soft text-primary-strong' : 'bg-muted text-ink'"
                >
                  <span class="mb-1 block text-[11px] font-bold opacity-70">
                    {{ turn.role === 'ASSISTANT' ? (turn.kind === 'FEEDBACK' ? 'AI 反馈' : '面试官') : '你的回答' }}
                  </span>
                  <p class="whitespace-pre-wrap">{{ turn.content }}</p>
                </div>
              </div>

              <div v-if="aiQuestion" class="rounded-md border border-primary/25 bg-primary-soft p-4">
                <div class="flex items-center gap-2 text-xs font-bold text-primary-strong">
                  <MessageSquareMore :size="14" />
                  当前问题
                </div>
                <p class="mt-2 text-sm font-semibold leading-6 text-ink">{{ aiQuestion }}</p>
              </div>

              <form class="grid gap-3" @submit.prevent="submitAiAnswer">
                <textarea
                  v-model="aiAnswer"
                  class="min-h-32 w-full resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-6 outline-none"
                  placeholder="输入你的回答，AI 会给出反馈并决定是否继续追问"
                />
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs text-muted-foreground">面试上下文可在右侧补充</span>
                  <AppButton variant="primary" type="submit" :disabled="aiBusy || !aiAnswer.trim()">
                    <Send :size="15" />
                    {{ aiBusy ? '分析中...' : '提交回答' }}
                  </AppButton>
                </div>
              </form>

              <div v-if="aiFeedback" class="rounded-md border border-border bg-muted/55 p-4">
                <div class="flex items-center justify-between gap-3">
                  <strong class="text-xs">本轮反馈</strong>
                  <AppBadge v-if="aiScore !== undefined" tone="blue">{{ aiScore }} 分</AppBadge>
                </div>
                <p class="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{{ aiFeedback }}</p>
              </div>

              <textarea
                v-model="transcript"
                class="min-h-20 w-full resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none"
                placeholder="补充人工观察或项目事实（可选）"
              />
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
          <textarea
            v-model="aiContext"
            class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none"
            placeholder="面试上下文：岗位、项目或技术范围（可选）"
          />
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">综合评分：{{ score }}</span>
            <input v-model.number="score" type="range" min="0" max="100" step="5" class="accent-primary" />
          </label>
          <textarea v-model="feedback" class="min-h-32 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none" placeholder="优势、风险点和下一步练习方向；AI 反馈可以继续编辑" />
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
