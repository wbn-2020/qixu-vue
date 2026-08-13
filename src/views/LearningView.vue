<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { BookOpenCheck, CircleHelp, Clock3, GraduationCap, Lightbulb, Plus, RotateCw, Sparkles } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  createLearningSession,
  createLearningTopic,
  generateLearningAi,
  listLearningSessions,
  listLearningTopics,
} from '@/api/learning'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppProgress from '@/components/ui/AppProgress.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { LearningAiResponse, LearningSession, LearningTopic } from '@/types/growth'

const appStore = useAppStore()
const topics = ref<LearningTopic[]>([])
const sessions = ref<LearningSession[]>([])
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const selectedTopicId = ref('')
const topicName = ref('')
const topicDescription = ref('')
const targetDate = ref('')
const sessionMinutes = ref(45)
const sessionNotes = ref('')
const aiMode = ref<'ADVICE' | 'QUESTION'>('ADVICE')
const aiGoal = ref('')
const aiResult = ref<LearningAiResponse>()
const aiBusy = ref(false)
let abortController: AbortController | undefined

const totalMinutes = computed(() => sessions.value.reduce((sum, session) => sum + session.durationMinutes, 0))
const selectedTopic = computed(() => topics.value.find((topic) => topic.id === selectedTopicId.value))
const latestSelectedSession = computed(() =>
  sessions.value.find((session) => session.topicId === selectedTopicId.value),
)
const averageMastery = computed(() => {
  if (!topics.value.length) return 0
  return Math.round(topics.value.reduce((sum, topic) => sum + Number(topic.mastery), 0) / topics.value.length)
})

async function loadLearning() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [topicRows, sessionRows] = await Promise.all([
      listLearningTopics(abortController.signal),
      listLearningSessions(undefined, abortController.signal),
    ])
    topics.value = topicRows
    sessions.value = sessionRows
    selectedTopicId.value ||= topicRows[0]?.id ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载学习模块时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function askLearningCoach() {
  if (!selectedTopic.value) {
    appStore.showToast('请先选择学习主题')
    return
  }
  aiBusy.value = true
  try {
    aiResult.value = await generateLearningAi(selectedTopic.value.id, {
      mode: aiMode.value,
      sessionId: latestSelectedSession.value?.id,
      goal: aiGoal.value.trim() || undefined,
    })
    if (aiResult.value.aiStatus === 'FAILED') {
      appStore.showToast(aiResult.value.message || 'AI 学习教练暂时不可用')
    }
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : 'AI 学习教练请求失败')
  } finally {
    aiBusy.value = false
  }
}

async function addTopic() {
  if (!topicName.value.trim()) return
  busy.value = true
  try {
    const topic = await createLearningTopic({
      name: topicName.value.trim(),
      description: topicDescription.value.trim() || undefined,
      targetDate: targetDate.value || undefined,
    })
    topics.value.unshift(topic)
    selectedTopicId.value = topic.id
    topicName.value = ''
    topicDescription.value = ''
    targetDate.value = ''
    appStore.showToast('学习主题已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '学习主题创建失败')
  } finally {
    busy.value = false
  }
}

async function logSession() {
  if (!selectedTopicId.value) {
    appStore.showToast('请先选择学习主题')
    return
  }
  busy.value = true
  const endedAt = new Date()
  const startedAt = new Date(endedAt.getTime() - sessionMinutes.value * 60_000)
  try {
    const session = await createLearningSession({
      topicId: selectedTopicId.value,
      durationMinutes: sessionMinutes.value,
      sessionType: 'STUDY',
      notes: sessionNotes.value.trim() || undefined,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
    })
    sessions.value.unshift(session)
    sessionNotes.value = ''
    appStore.showToast('学习时长已记录')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '学习记录保存失败')
  } finally {
    busy.value = false
  }
}

onMounted(loadLearning)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="学习" description="围绕主题组织资料、学习会话、练习与阶段性输出。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新学习数据" title="刷新学习数据" :disabled="loading" @click="loadLearning">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-3 border-y border-border py-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">学习主题</span>
        <strong class="mt-1 block text-xl">{{ topics.length }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">累计学习</span>
        <strong class="mt-1 block text-xl">{{ Math.round(totalMinutes / 60) }}<small class="ml-1 text-xs">小时</small></strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">平均掌握度</span>
        <strong class="mt-1 block text-xl">{{ averageMastery }}%</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !topics.length" />
    <PageError v-else-if="error && !topics.length" :message="error.message" :trace-id="error.traceId" @retry="loadLearning" />
    <div v-else class="grid gap-7 xl:grid-cols-[minmax(0,1fr)_350px]">
      <section>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <GraduationCap :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">学习主题</h2>
        </div>
        <div v-if="topics.length" class="divide-y divide-border">
          <button
            v-for="topic in topics"
            :key="topic.id"
            class="flex w-full items-center gap-4 px-1 py-4 text-left transition-colors hover:bg-muted/50"
            @click="selectedTopicId = topic.id; aiResult = undefined"
          >
            <span class="grid size-9 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-strong">
              <BookOpenCheck :size="17" />
            </span>
            <span class="min-w-0 flex-1">
              <strong class="block truncate text-sm">{{ topic.name }}</strong>
              <small class="mt-1 block truncate text-xs text-muted-foreground">
                {{ topic.description || '尚未添加主题说明' }}
              </small>
              <AppProgress class="mt-2 max-w-sm" :value="Number(topic.mastery)" />
            </span>
            <span class="text-right">
              <strong class="block text-sm">{{ topic.mastery }}%</strong>
              <small class="mt-1 block text-[11px] text-muted-foreground">{{ statusLabel(topic.status) }}</small>
            </span>
          </button>
        </div>
        <AppCard v-else class="mt-4 p-5">
          <DomainEmptyState :icon="GraduationCap" title="还没有学习主题" description="从右侧创建一个长期学习方向。" />
        </AppCard>
      </section>

      <div class="space-y-4">
        <AppCard class="overflow-hidden">
          <div class="border-b border-border bg-primary-soft px-5 py-4">
            <div class="flex items-center gap-2 text-sm font-bold text-primary-strong">
              <Sparkles :size="16" />
              AI 学习教练
            </div>
            <p class="mt-1 text-xs leading-5 text-primary-strong/80">
              基于当前主题、掌握度和最近学习记录生成下一步建议或主动回忆题。
            </p>
          </div>
          <div class="p-5">
            <div class="grid grid-cols-2 rounded-md bg-muted p-1">
              <button
                class="flex h-8 items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors"
                :class="aiMode === 'ADVICE' ? 'bg-background text-primary-strong shadow-sm' : 'text-muted-foreground hover:text-ink'"
                type="button"
                @click="aiMode = 'ADVICE'"
              >
                <Lightbulb :size="14" />
                学习建议
              </button>
              <button
                class="flex h-8 items-center justify-center gap-1.5 rounded text-xs font-semibold transition-colors"
                :class="aiMode === 'QUESTION' ? 'bg-background text-primary-strong shadow-sm' : 'text-muted-foreground hover:text-ink'"
                type="button"
                @click="aiMode = 'QUESTION'"
              >
                <CircleHelp :size="14" />
                主动回忆
              </button>
            </div>
            <textarea
              v-model="aiGoal"
              class="mt-3 min-h-20 w-full resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none"
              placeholder="可选：这次希望重点解决什么？"
            />
            <AppButton class="mt-3 w-full" variant="primary" :disabled="aiBusy || !selectedTopic" @click="askLearningCoach">
              <Sparkles :size="15" />
              {{ aiBusy ? '生成中...' : aiMode === 'QUESTION' ? '生成一道题' : '生成学习建议' }}
            </AppButton>

            <div v-if="aiResult" class="mt-4 border-t border-border pt-4">
              <div class="flex items-center justify-between gap-3">
                <strong class="text-xs text-ink">{{ aiResult.mode === 'QUESTION' ? '主动回忆题' : '教练建议' }}</strong>
                <AppBadge :tone="aiResult.aiStatus === 'SUCCESS' ? 'green' : 'amber'">
                  {{ aiResult.aiStatus === 'SUCCESS' ? '已生成' : '暂不可用' }}
                </AppBadge>
              </div>
              <p class="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">
                {{ aiResult.content || aiResult.message }}
              </p>
              <p v-if="aiResult.provider" class="mt-3 text-[11px] text-muted-foreground">
                {{ aiResult.provider }} · {{ aiResult.model }}
              </p>
            </div>
          </div>
        </AppCard>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Plus :size="16" />新建学习主题</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addTopic">
            <input v-model="topicName" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="例如：Java 系统设计" />
            <textarea v-model="topicDescription" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none" placeholder="目标、范围和预期产出" />
            <input v-model="targetDate" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            <AppButton variant="primary" type="submit" :disabled="busy">创建主题</AppButton>
          </form>
        </AppCard>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Clock3 :size="16" />记录学习会话</div>
          <form class="mt-4 grid gap-3" @submit.prevent="logSession">
            <select v-model="selectedTopicId" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
              <option value="">选择主题</option>
              <option v-for="topic in topics" :key="topic.id" :value="topic.id">{{ topic.name }}</option>
            </select>
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">学习分钟</span>
              <input v-model.number="sessionMinutes" min="1" max="600" type="number" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            </label>
            <textarea v-model="sessionNotes" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none" placeholder="本次学到了什么" />
            <AppButton variant="primary" type="submit" :disabled="busy">记录完成</AppButton>
          </form>
        </AppCard>
      </div>
    </div>
  </div>
</template>
