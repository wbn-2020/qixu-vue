<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowUp,
  BookOpenText,
  BrainCircuit,
  FilePlus2,
  FolderPlus,
  Quote,
  RotateCw,
  Search,
  Sparkles,
} from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  askKnowledge,
  createKnowledgeCollection,
  createKnowledgeResource,
  listKnowledgeCollections,
  listKnowledgeResources,
  searchKnowledge,
} from '@/api/knowledge'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type {
  AskStoredResponse,
  KnowledgeCollection,
  KnowledgeResourcePage,
  SearchResponse,
} from '@/types/knowledge'

const appStore = useAppStore()
const collections = ref<KnowledgeCollection[]>([])
const resources = ref<KnowledgeResourcePage>()
const loading = ref(true)
const error = ref<ApiError>()
const searchBusy = ref(false)
const askBusy = ref(false)
const createBusy = ref(false)
const activeCollectionId = ref<string>()
const keyword = ref('')
const searchResult = ref<SearchResponse>()
const question = ref('')
const answer = ref<AskStoredResponse>()
const resourceTitle = ref('')
const resourceContent = ref('')
const collectionName = ref('')
let abortController: AbortController | undefined

const selectedResourceIds = computed(() =>
  activeCollectionId.value
    ? resources.value?.resources.map((resource) => resource.id) ?? []
    : [],
)

async function loadKnowledge() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const collectionRows = await listKnowledgeCollections(abortController.signal)
    collections.value = collectionRows
    if (
      activeCollectionId.value &&
      !collectionRows.some((collection) => collection.id === activeCollectionId.value)
    ) {
      activeCollectionId.value = undefined
    }
    activeCollectionId.value ??= collectionRows[0]?.id
    resources.value = await listKnowledgeResources(activeCollectionId.value, abortController.signal)
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载知识库时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function selectCollection(collectionId?: string) {
  activeCollectionId.value = collectionId
  loading.value = true
  try {
    resources.value = await listKnowledgeResources(collectionId)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '资料列表加载失败')
  } finally {
    loading.value = false
  }
}

async function submitSearch() {
  const value = keyword.value.trim()
  if (!value) return
  searchBusy.value = true
  try {
    searchResult.value = await searchKnowledge(value)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '搜索失败')
  } finally {
    searchBusy.value = false
  }
}

async function submitQuestion() {
  const value = question.value.trim()
  if (!value) return
  askBusy.value = true
  try {
    answer.value = await askKnowledge(value, selectedResourceIds.value)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '知识库问答失败')
  } finally {
    askBusy.value = false
  }
}

async function addResource() {
  if (!resourceTitle.value.trim() || !resourceContent.value.trim()) {
    appStore.showToast('资料标题和正文不能为空')
    return
  }
  createBusy.value = true
  try {
    await createKnowledgeResource({
      title: resourceTitle.value.trim(),
      content: resourceContent.value.trim(),
      sourceType: 'TEXT',
      collectionId: activeCollectionId.value,
    })
    resourceTitle.value = ''
    resourceContent.value = ''
    appStore.showToast('资料已切分并加入全文索引')
    resources.value = await listKnowledgeResources(activeCollectionId.value)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '资料创建失败')
  } finally {
    createBusy.value = false
  }
}

async function addCollection() {
  if (!collectionName.value.trim()) return
  try {
    const collection = await createKnowledgeCollection({ name: collectionName.value.trim() })
    collections.value.unshift(collection)
    activeCollectionId.value = collection.id
    collectionName.value = ''
    appStore.showToast('知识集合已创建')
    resources.value = await listKnowledgeResources(collection.id)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '集合创建失败')
  }
}

onMounted(loadKnowledge)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="个人知识库" description="把网页摘录、笔记与项目资料整理成可检索、可引用的个人知识。">
      <template #actions>
        <AppBadge tone="amber">全文检索 · 暂未启用向量库</AppBadge>
        <AppButton variant="icon" aria-label="刷新知识库" title="刷新知识库" :disabled="loading" @click="loadKnowledge">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !resources" />
    <PageError v-else-if="error && !resources" :message="error.message" :trace-id="error.traceId" @retry="loadKnowledge" />
    <div v-else-if="resources" class="grid gap-7 xl:grid-cols-[260px_minmax(0,1fr)_370px]">
      <aside class="space-y-5">
        <section>
          <div class="flex items-center justify-between border-b border-border pb-3">
            <h2 class="text-sm font-bold">知识集合</h2>
            <FolderPlus :size="16" class="text-primary-strong" />
          </div>
          <div class="mt-3 grid gap-1">
            <button
              class="flex items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm transition-colors"
              :class="!activeCollectionId ? 'bg-primary-soft font-bold text-primary-strong' : 'hover:bg-muted'"
              @click="selectCollection()"
            >
              <BrainCircuit :size="15" />
              <span class="min-w-0 flex-1 truncate">全部资料</span>
            </button>
            <button
              v-for="collection in collections"
              :key="collection.id"
              class="flex items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm transition-colors"
              :class="activeCollectionId === collection.id ? 'bg-primary-soft font-bold text-primary-strong' : 'hover:bg-muted'"
              @click="selectCollection(collection.id)"
            >
              <BookOpenText :size="15" />
              <span class="min-w-0 flex-1 truncate">{{ collection.name }}</span>
            </button>
          </div>
          <form class="mt-3 flex gap-2" @submit.prevent="addCollection">
            <input
              v-model="collectionName"
              class="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none"
              placeholder="新集合名称"
            />
            <AppButton variant="icon" type="submit" aria-label="创建集合" title="创建集合">
              <FolderPlus :size="16" />
            </AppButton>
          </form>
        </section>

        <AppCard class="p-4">
          <div class="flex items-center gap-2 text-sm font-bold"><BrainCircuit :size="16" />索引状态</div>
          <strong class="mt-4 block text-3xl">{{ resources.resources.length }}</strong>
          <span class="mt-1 block text-xs text-muted-foreground">个资料来源</span>
          <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
            <span class="block h-full w-full bg-primary" />
          </div>
          <p class="mt-2 text-xs text-muted-foreground">文本资料创建后即时切分并进入 MySQL 全文索引。</p>
        </AppCard>
      </aside>

      <main class="min-w-0 space-y-7">
        <form class="relative" @submit.prevent="submitSearch">
          <Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" :size="17" />
          <input
            v-model="keyword"
            class="h-11 w-full rounded-md border border-input bg-card pl-10 pr-24 text-sm outline-none"
            placeholder="搜索资料标题或内容片段"
          />
          <AppButton class="absolute right-1 top-1" size="sm" variant="primary" type="submit" :disabled="searchBusy">
            搜索
          </AppButton>
        </form>

        <section v-if="searchResult">
          <div class="flex items-center justify-between border-b border-border pb-3">
            <h2 class="text-base font-bold">“{{ searchResult.keyword }}” 的结果</h2>
            <span class="text-xs text-muted-foreground">{{ searchResult.items.length }} 个片段</span>
          </div>
          <div v-if="searchResult.items.length" class="divide-y divide-border">
            <article v-for="item in searchResult.items" :key="item.chunkId" class="py-4">
              <h3 class="text-sm font-bold">{{ item.resourceTitle || `资料 ${item.resourceId}` }}</h3>
              <p class="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{{ item.content }}</p>
            </article>
          </div>
          <p v-else class="py-10 text-center text-sm text-muted-foreground">没有匹配到资料片段。</p>
        </section>

        <section>
          <div class="flex items-center justify-between border-b border-border pb-3">
            <h2 class="text-base font-bold">资料来源</h2>
            <AppBadge tone="blue">{{ resources.resources.length }}</AppBadge>
          </div>
          <div v-if="resources.resources.length" class="divide-y divide-border">
            <article v-for="resource in resources.resources" :key="resource.id" class="flex items-start gap-3 py-4">
              <span class="grid size-9 shrink-0 place-items-center rounded-md bg-blue-soft text-blue-strong">
                <BookOpenText :size="17" />
              </span>
              <div class="min-w-0 flex-1">
                <h3 class="truncate text-sm font-bold">{{ resource.title }}</h3>
                <p class="mt-1 text-xs text-muted-foreground">{{ statusLabel(resource.sourceType) }} · {{ statusLabel(resource.parseStatus) }}</p>
              </div>
              <AppBadge :tone="resource.parseStatus === 'READY' ? 'green' : 'amber'">{{ statusLabel(resource.parseStatus) }}</AppBadge>
            </article>
          </div>
          <DomainEmptyState
            v-else
            :icon="BookOpenText"
            title="知识库还是空的"
            description="先在下方加入一段文本资料，系统会自动建立全文索引。"
          />
        </section>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><FilePlus2 :size="16" />加入文本资料</div>
          <div class="mt-4 grid gap-3">
            <input
              v-model="resourceTitle"
              class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none"
              placeholder="资料标题"
            />
            <textarea
              v-model="resourceContent"
              class="min-h-32 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 outline-none"
              placeholder="粘贴笔记、网页摘录或项目资料正文"
            />
            <AppButton class="justify-self-start" variant="primary" :disabled="createBusy" @click="addResource">
              <FilePlus2 :size="15" />
              建立索引
            </AppButton>
          </div>
        </AppCard>
      </main>

      <aside>
        <AppCard class="sticky top-24 overflow-hidden">
          <div class="border-b border-border bg-primary-soft p-4">
            <div class="flex items-center gap-2 text-sm font-bold text-primary-strong">
              <Sparkles :size="16" />
              知识库问答
            </div>
            <p class="mt-1 text-xs leading-5 text-primary-strong/80">回答会保留命中的资料片段作为引用。</p>
          </div>
          <div class="p-4">
            <div v-if="answer" class="mb-4">
              <p class="text-sm leading-6 text-ink">{{ answer.answer.answer }}</p>
              <div v-if="answer.answer.citations.length" class="mt-4 space-y-2">
                <div
                  v-for="citation in answer.answer.citations"
                  :key="citation.chunkId"
                  class="rounded-md bg-muted p-3 text-xs leading-5 text-muted-foreground"
                >
                  <Quote :size="13" class="mb-1 text-primary-strong" />
                  {{ citation.quote }}
                </div>
              </div>
              <p class="mt-3 text-[11px] text-muted-foreground">
                {{ answer.answer.provider }} · {{ answer.answer.model }}
              </p>
            </div>
            <div v-else class="py-8 text-center">
              <BrainCircuit :size="28" class="mx-auto text-primary-strong" />
              <p class="mt-3 text-sm font-bold">从你的资料开始提问</p>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">资料不足时助手会明确说明，不自动写入项目或任务。</p>
            </div>
            <form class="relative mt-3" @submit.prevent="submitQuestion">
              <textarea
                v-model="question"
                class="min-h-24 w-full resize-none rounded-md border border-input bg-background px-3 pb-11 pt-3 text-sm leading-6 outline-none"
                placeholder="例如：这些资料对工作台信息架构有哪些共识？"
              />
              <AppButton
                class="absolute bottom-2 right-2"
                variant="icon"
                type="submit"
                aria-label="发送问题"
                title="发送问题"
                :disabled="askBusy"
              >
                <ArrowUp :size="16" />
              </AppButton>
            </form>
          </div>
        </AppCard>
      </aside>
    </div>
  </div>
</template>
