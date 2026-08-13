<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Archive, Inbox, Link2, Plus, RotateCw, Send, Tag, X } from 'lucide-vue-next'

import { ApiError, isAbortError } from '@/api/client'
import { createInboxItem, listInboxItems, triageInboxItem } from '@/api/inbox'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { InboxItem, InboxItemStatus, InboxPage } from '@/types/inbox'

const appStore = useAppStore()
const page = ref<InboxPage>()
const loading = ref(true)
const error = ref<ApiError>()
const search = ref('')
const status = ref<InboxItemStatus | 'ALL'>('PENDING')
const captureTitle = ref('')
const captureContent = ref('')
const captureType = ref('NOTE')
const captureBusy = ref(false)
const busyItemId = ref<string>()
let abortController: AbortController | undefined

const statusOptions: Array<{ value: InboxItemStatus | 'ALL'; label: string }> = [
  { value: 'PENDING', label: '待整理' },
  { value: 'PROCESSED', label: '已整理' },
  { value: 'ARCHIVED', label: '已归档' },
  { value: 'ALL', label: '全部' },
]

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

async function loadItems() {
  abortController?.abort()
  const controller = new AbortController()
  abortController = controller
  const requestedStatus = status.value
  const requestedSearch = search.value.trim()
  loading.value = true
  error.value = undefined
  try {
    const nextPage = await listInboxItems(
      {
        status: requestedStatus === 'ALL' ? undefined : requestedStatus,
        q: requestedSearch || undefined,
        limit: 50,
      },
      controller.signal,
    )
    if (abortController !== controller) return
    page.value = nextPage
  } catch (caught) {
    if (abortController !== controller || controller.signal.aborted || isAbortError(caught)) return
    error.value = toApiError(caught, '加载收集箱时发生未知错误')
  } finally {
    if (abortController === controller) {
      abortController = undefined
      loading.value = false
    }
  }
}

async function capture() {
  const content = captureContent.value.trim()
  if (!content) {
    appStore.showToast('先写下一条内容')
    return
  }

  captureBusy.value = true
  try {
    await createInboxItem({
      title: captureTitle.value.trim() || undefined,
      content,
      type: captureType.value,
    })
    captureTitle.value = ''
    captureContent.value = ''
    appStore.showToast('已写入收集箱')
    await loadItems()
  } catch (caught) {
    appStore.showToast(toApiError(caught, '写入没有完成').message)
  } finally {
    captureBusy.value = false
  }
}

async function triage(item: InboxItem, action: 'CREATE_TASK' | 'KEEP_AS_NOTE' | 'ARCHIVE') {
  busyItemId.value = item.id
  try {
    await triageInboxItem(item.id, {
      action,
      expectedVersion: item.version,
    })
    appStore.showToast(action === 'ARCHIVE' ? '输入已归档' : '输入已整理')
    await loadItems()
  } catch (caught) {
    appStore.showToast(toApiError(caught, '整理没有完成').message)
  } finally {
    busyItemId.value = undefined
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function displayTitle(item: InboxItem) {
  return item.title?.trim() || item.content?.trim() || '未命名输入'
}

onMounted(loadItems)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="收集箱" description="先把刚出现的输入放在这里，再决定它应该成为任务、笔记还是归档。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新收集箱" title="刷新收集箱" :disabled="loading" @click="loadItems">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <AppCard class="border-primary/25 bg-primary-soft/55 p-4 sm:p-5">
      <form class="grid gap-3" @submit.prevent="capture">
        <div class="flex items-center gap-2 text-sm font-bold text-primary-strong">
          <Plus :size="16" />
          快速收集
        </div>
        <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">标题（可选）</span>
            <input
              v-model="captureTitle"
              class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground"
              placeholder="给这条输入一个容易回忆的名字"
            />
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">类型</span>
            <select v-model="captureType" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
              <option value="NOTE">快速记录</option>
              <option value="LINK">网页链接</option>
              <option value="IDEA">想法</option>
              <option value="TASK">待办</option>
            </select>
          </label>
        </div>
        <label class="grid gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">内容</span>
          <textarea
            v-model="captureContent"
            class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground"
            placeholder="粘贴链接、记下一句话，或写下还没有整理的想法"
          />
        </label>
        <div class="flex justify-end">
          <AppButton variant="primary" type="submit" :disabled="captureBusy">
            <Send :size="15" />
            写入收集箱
          </AppButton>
        </div>
      </form>
    </AppCard>

    <section>
      <div class="flex flex-col justify-between gap-3 border-b border-border pb-3 sm:flex-row sm:items-center">
        <div class="flex items-center gap-2">
          <Inbox :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">输入列表</h2>
          <AppBadge v-if="page" tone="green">{{ page.items.length }} 条</AppBadge>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row">
          <label class="sr-only" for="inbox-search">搜索收集箱</label>
          <input
            id="inbox-search"
            v-model="search"
            class="h-8 rounded-md border border-input bg-background px-3 text-xs outline-none placeholder:text-muted-foreground"
            placeholder="搜索输入"
            @keydown.enter="loadItems"
          />
          <label class="sr-only" for="inbox-status">收集箱状态</label>
          <select id="inbox-status" v-model="status" class="h-8 rounded-md border border-input bg-background px-2 text-xs outline-none" @change="loadItems">
            <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </div>
      </div>

      <PageSkeleton v-if="loading && !page" class="pt-5" />
      <PageError v-else-if="error && !page" :message="error.message" :trace-id="error.traceId" @retry="loadItems" />
      <AppCard v-else-if="page && page.items.length" class="mt-4 overflow-hidden">
        <div class="divide-y divide-border">
          <article v-for="item in page.items" :key="item.id" class="p-4 sm:p-5">
            <div class="flex items-start gap-3">
              <span class="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                <Link2 v-if="item.type === 'LINK'" :size="15" />
                <Tag v-else :size="15" />
              </span>
              <div class="min-w-0 flex-1">
                <h3 class="truncate text-sm font-bold text-ink">{{ displayTitle(item) }}</h3>
                <p v-if="item.title && item.content" class="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{{ item.content }}</p>
                <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>{{ item.type }}</span>
                  <time :datetime="item.createdAt">{{ formatDate(item.createdAt) }}</time>
                  <span v-if="item.projectName">已关联 {{ item.projectName }}</span>
                </div>
              </div>
              <AppBadge :tone="item.status === 'PENDING' ? 'amber' : item.status === 'PROCESSED' ? 'green' : 'blue'">
                {{ item.status === 'PENDING' ? '待整理' : item.status === 'PROCESSED' ? '已整理' : '已归档' }}
              </AppBadge>
            </div>
            <div v-if="item.status === 'PENDING'" class="mt-4 flex flex-wrap gap-2 pl-11">
              <AppButton size="sm" :disabled="busyItemId === item.id" @click="triage(item, 'CREATE_TASK')">转为任务</AppButton>
              <AppButton size="sm" :disabled="busyItemId === item.id" @click="triage(item, 'KEEP_AS_NOTE')">保留为笔记</AppButton>
              <AppButton size="sm" :disabled="busyItemId === item.id" @click="triage(item, 'ARCHIVE')">
                <Archive :size="14" />
                归档
              </AppButton>
            </div>
          </article>
        </div>
      </AppCard>
      <AppCard v-else-if="page" class="mt-4">
        <DomainEmptyState
          :icon="status === 'PENDING' ? Inbox : X"
          :title="status === 'PENDING' ? '收集箱是空的' : '没有匹配的输入'"
          :description="status === 'PENDING' ? '新的想法、链接或待办可以先从上方快速收集。' : '调整状态或搜索条件后再试。'"
        />
      </AppCard>
    </section>
  </div>
</template>
