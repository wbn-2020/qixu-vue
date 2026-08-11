<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, HeartPulse, Plus, RotateCw, Stethoscope } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { createLifeItem, createLifeLog, listLifeItems, listLifeLogs } from '@/api/life'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { LifeItem, LifeLog } from '@/types/growth'

const appStore = useAppStore()
const items = ref<LifeItem[]>([])
const logs = ref<LifeLog[]>([])
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const itemType = ref<'TASK' | 'HABIT' | 'HEALTH' | 'FAMILY' | 'ERRAND'>('HABIT')
const title = ref('')
const dueAt = ref('')
const recurrenceRule = ref('')
const selectedItemId = ref('')
const logValue = ref<number>()
const logNote = ref('')
let abortController: AbortController | undefined

const openCount = computed(() => items.value.filter((item) => item.status === 'OPEN').length)
const completedToday = computed(() => {
  const today = new Date().toISOString().slice(0, 10)
  return logs.value.filter((log) => log.logDate === today && log.completed).length
})

async function loadLife() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [itemRows, logRows] = await Promise.all([
      listLifeItems(abortController.signal),
      listLifeLogs(undefined, abortController.signal),
    ])
    items.value = itemRows
    logs.value = logRows
    selectedItemId.value ||= itemRows[0]?.id ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载生活模块时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function addItem() {
  if (!title.value.trim()) return
  busy.value = true
  try {
    const item = await createLifeItem({
      itemType: itemType.value,
      title: title.value.trim(),
      dueAt: dueAt.value ? new Date(dueAt.value).toISOString() : undefined,
      recurrenceRule: recurrenceRule.value.trim() || undefined,
    })
    items.value.unshift(item)
    selectedItemId.value = item.id
    title.value = ''
    dueAt.value = ''
    recurrenceRule.value = ''
    appStore.showToast('生活事项已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '生活事项创建失败')
  } finally {
    busy.value = false
  }
}

async function addLog() {
  if (!selectedItemId.value) return
  busy.value = true
  try {
    const log = await createLifeLog({
      itemId: selectedItemId.value,
      value: logValue.value,
      completed: true,
      note: logNote.value.trim() || undefined,
    })
    logs.value = logs.value.filter(
      (item) => !(item.itemId === log.itemId && item.logDate === log.logDate),
    )
    logs.value.unshift(log)
    logValue.value = undefined
    logNote.value = ''
    appStore.showToast('今日生活记录已保存')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '生活记录保存失败')
  } finally {
    busy.value = false
  }
}

onMounted(loadLife)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="生活" description="管理习惯、健康、家庭事务和日常跑腿，不与项目任务重复建模。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新生活数据" title="刷新生活数据" :disabled="loading" @click="loadLife">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-3 border-y border-border py-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">生活事项</span>
        <strong class="mt-1 block text-xl">{{ items.length }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">待处理</span>
        <strong class="mt-1 block text-xl">{{ openCount }}</strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">今日打卡</span>
        <strong class="mt-1 block text-xl">{{ completedToday }}</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !items.length" />
    <PageError v-else-if="error && !items.length" :message="error.message" :trace-id="error.traceId" @retry="loadLife" />
    <div v-else class="grid gap-7 xl:grid-cols-[minmax(0,1fr)_350px]">
      <section>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <HeartPulse :size="17" class="text-rose-strong" />
          <h2 class="text-base font-bold">生活事项</h2>
        </div>
        <div v-if="items.length" class="divide-y divide-border">
          <button
            v-for="item in items"
            :key="item.id"
            class="flex w-full items-center gap-4 px-1 py-4 text-left transition-colors hover:bg-muted/50"
            @click="selectedItemId = item.id"
          >
            <span
              class="grid size-9 shrink-0 place-items-center rounded-md"
              :class="item.status === 'DONE' ? 'bg-primary-soft text-primary-strong' : 'bg-rose-soft text-rose-strong'"
            >
              <Check v-if="item.status === 'DONE'" :size="17" />
              <Stethoscope v-else :size="17" />
            </span>
            <span class="min-w-0 flex-1">
              <strong class="block truncate text-sm">{{ item.title }}</strong>
              <small class="mt-1 block truncate text-xs text-muted-foreground">
                {{ item.itemType }} · {{ item.recurrenceRule || '单次事项' }}
              </small>
            </span>
            <AppBadge :tone="item.status === 'DONE' ? 'green' : 'amber'">{{ statusLabel(item.status) }}</AppBadge>
          </button>
        </div>
        <AppCard v-else class="mt-4 p-5">
          <DomainEmptyState :icon="HeartPulse" title="生活清单为空" description="从右侧添加习惯、健康或家庭事项。" />
        </AppCard>
      </section>

      <div class="space-y-4">
        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Plus :size="16" />添加生活事项</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addItem">
            <select v-model="itemType" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
              <option value="HABIT">习惯</option>
              <option value="HEALTH">健康</option>
              <option value="FAMILY">家庭</option>
              <option value="ERRAND">跑腿</option>
              <option value="TASK">生活任务</option>
            </select>
            <input v-model="title" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="事项标题" />
            <input v-model="dueAt" type="datetime-local" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            <input v-model="recurrenceRule" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="重复规则，例如：WEEKLY" />
            <AppButton variant="primary" type="submit" :disabled="busy">添加事项</AppButton>
          </form>
        </AppCard>

        <AppCard class="p-5">
          <div class="text-sm font-bold">记录今日完成</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addLog">
            <select v-model="selectedItemId" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
              <option value="">选择事项</option>
              <option v-for="item in items" :key="item.id" :value="item.id">{{ item.title }}</option>
            </select>
            <input v-model.number="logValue" type="number" step="0.1" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="数值（可选）" />
            <textarea v-model="logNote" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none" placeholder="简短记录" />
            <AppButton type="submit" :disabled="busy">完成打卡</AppButton>
          </form>
        </AppCard>
      </div>
    </div>
  </div>
</template>
