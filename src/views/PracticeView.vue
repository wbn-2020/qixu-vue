<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CheckCircle2, CircleHelp, Plus, RotateCw, SquarePen } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  createPracticeAttempt,
  createPracticeQuestion,
  listPracticeAttempts,
  listPracticeQuestions,
} from '@/api/practice'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { PracticeAttempt, PracticeQuestion } from '@/types/growth'

const appStore = useAppStore()
const questions = ref<PracticeQuestion[]>([])
const attempts = ref<PracticeAttempt[]>([])
const selectedQuestionId = ref('')
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const prompt = ref('')
const referenceAnswer = ref('')
const difficulty = ref<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM')
const answerText = ref('')
const score = ref(70)
let abortController: AbortController | undefined

const selectedQuestion = computed(() => questions.value.find((item) => item.id === selectedQuestionId.value))
const correctRate = computed(() => {
  const judged = attempts.value.filter((attempt) => attempt.correct !== undefined)
  if (!judged.length) return 0
  return Math.round((judged.filter((attempt) => attempt.correct).length / judged.length) * 100)
})

async function loadPractice() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [questionRows, attemptRows] = await Promise.all([
      listPracticeQuestions(undefined, abortController.signal),
      listPracticeAttempts(undefined, abortController.signal),
    ])
    questions.value = questionRows
    attempts.value = attemptRows
    selectedQuestionId.value ||= questionRows[0]?.id ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载刷题模块时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function addQuestion() {
  if (!prompt.value.trim()) return
  busy.value = true
  try {
    const question = await createPracticeQuestion({
      questionType: 'SHORT_ANSWER',
      prompt: prompt.value.trim(),
      answer: referenceAnswer.value.trim() || undefined,
      difficulty: difficulty.value,
    })
    questions.value.unshift(question)
    selectedQuestionId.value = question.id
    prompt.value = ''
    referenceAnswer.value = ''
    appStore.showToast('题目已加入训练库')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '题目创建失败')
  } finally {
    busy.value = false
  }
}

async function submitAttempt() {
  if (!selectedQuestion.value) return
  busy.value = true
  try {
    const attempt = await createPracticeAttempt({
      questionId: selectedQuestion.value.id,
      answerText: answerText.value.trim(),
      score: score.value,
      correct: score.value >= 60,
    })
    attempts.value.unshift(attempt)
    answerText.value = ''
    appStore.showToast('本次作答已记录')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '作答记录保存失败')
  } finally {
    busy.value = false
  }
}

onMounted(loadPractice)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="刷题训练" description="把题目、作答、错因和掌握度沉淀成可持续复习的训练记录。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新刷题数据" title="刷新刷题数据" :disabled="loading" @click="loadPractice">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-3 border-y border-border py-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">题目总数</span>
        <strong class="mt-1 block text-xl">{{ questions.length }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">作答次数</span>
        <strong class="mt-1 block text-xl">{{ attempts.length }}</strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">正确率</span>
        <strong class="mt-1 block text-xl">{{ correctRate }}%</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !questions.length" />
    <PageError v-else-if="error && !questions.length" :message="error.message" :trace-id="error.traceId" @retry="loadPractice" />
    <div v-else class="grid gap-7 xl:grid-cols-[300px_minmax(0,1fr)_350px]">
      <aside>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <SquarePen :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">训练题库</h2>
        </div>
        <div v-if="questions.length" class="mt-3 grid gap-1">
          <button
            v-for="question in questions"
            :key="question.id"
            class="rounded-md px-3 py-3 text-left transition-colors"
            :class="selectedQuestionId === question.id ? 'bg-primary-soft text-primary-strong' : 'hover:bg-muted'"
            @click="selectedQuestionId = question.id"
          >
            <strong class="line-clamp-2 text-sm leading-5">{{ question.prompt }}</strong>
            <span class="mt-2 flex items-center justify-between text-[11px]">
              <span>{{ question.questionType }}</span>
              <AppBadge :tone="question.difficulty === 'HARD' ? 'rose' : question.difficulty === 'EASY' ? 'green' : 'amber'">
                {{ question.difficulty }}
              </AppBadge>
            </span>
          </button>
        </div>
        <DomainEmptyState v-else :icon="CircleHelp" title="题库为空" description="从右侧加入第一道题目。" />
      </aside>

      <main>
        <AppCard v-if="selectedQuestion" class="overflow-hidden">
          <div class="border-b border-border bg-muted/55 p-5 sm:p-6">
            <div class="flex items-center justify-between gap-4">
              <AppBadge tone="blue">{{ selectedQuestion.questionType }}</AppBadge>
              <span class="text-xs text-muted-foreground">{{ selectedQuestion.difficulty }}</span>
            </div>
            <h2 class="mt-4 text-lg font-bold leading-7 text-ink">{{ selectedQuestion.prompt }}</h2>
          </div>
          <form class="p-5 sm:p-6" @submit.prevent="submitAttempt">
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">你的回答</span>
              <textarea v-model="answerText" class="min-h-40 resize-y rounded-md border border-input bg-background px-3 py-3 text-sm leading-6 outline-none" placeholder="先完整回答，再对照参考答案复盘。" />
            </label>
            <label class="mt-4 grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">自评得分：{{ score }}</span>
              <input v-model.number="score" type="range" min="0" max="100" step="5" class="accent-primary" />
            </label>
            <AppButton class="mt-5" variant="primary" type="submit" :disabled="busy">
              <CheckCircle2 :size="16" />
              提交本次作答
            </AppButton>
          </form>
          <div v-if="selectedQuestion.answer" class="border-t border-border p-5 sm:p-6">
            <span class="text-xs font-semibold text-muted-foreground">参考答案</span>
            <p class="mt-2 text-sm leading-6">{{ selectedQuestion.answer }}</p>
          </div>
        </AppCard>
        <AppCard v-else class="p-5">
          <DomainEmptyState :icon="SquarePen" title="请选择一道题" description="左侧题目会在这里展开作答。" />
        </AppCard>
      </main>

      <AppCard class="h-fit p-5">
        <div class="flex items-center gap-2 text-sm font-bold"><Plus :size="16" />加入题目</div>
        <form class="mt-4 grid gap-3" @submit.prevent="addQuestion">
          <textarea v-model="prompt" class="min-h-28 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none" placeholder="题目或面试追问" />
          <textarea v-model="referenceAnswer" class="min-h-24 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none" placeholder="参考答案（可选）" />
          <select v-model="difficulty" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
            <option value="EASY">简单</option>
            <option value="MEDIUM">中等</option>
            <option value="HARD">困难</option>
          </select>
          <AppButton variant="primary" type="submit" :disabled="busy">添加到题库</AppButton>
        </form>
      </AppCard>
    </div>
  </div>
</template>
