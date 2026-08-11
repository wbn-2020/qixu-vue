<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChartNoAxesCombined, Plus, RotateCw, ShieldAlert } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  createInvestmentReview,
  createInvestmentWatch,
  listInvestmentReviews,
  listInvestmentWatches,
} from '@/api/investing'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { InvestmentReview, InvestmentWatch } from '@/types/growth'

const appStore = useAppStore()
const watches = ref<InvestmentWatch[]>([])
const reviews = ref<InvestmentReview[]>([])
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const symbol = ref('')
const name = ref('')
const market = ref('')
const thesis = ref('')
const riskNotes = ref('')
const nextReviewDate = ref('')
const selectedWatchId = ref('')
const conclusion = ref('')
const confidence = ref(50)
const nextAction = ref('')
let abortController: AbortController | undefined

const dueReviewCount = computed(() => {
  const today = new Date().toISOString().slice(0, 10)
  return watches.value.filter((watch) => watch.nextReviewDate && watch.nextReviewDate <= today).length
})

async function loadInvesting() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [watchRows, reviewRows] = await Promise.all([
      listInvestmentWatches(abortController.signal),
      listInvestmentReviews(undefined, abortController.signal),
    ])
    watches.value = watchRows
    reviews.value = reviewRows
    selectedWatchId.value ||= watchRows[0]?.id ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载投资研究时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function addWatch() {
  if (!name.value.trim()) return
  busy.value = true
  try {
    const watch = await createInvestmentWatch({
      symbol: symbol.value.trim() || undefined,
      name: name.value.trim(),
      market: market.value.trim() || undefined,
      thesis: thesis.value.trim() || undefined,
      riskNotes: riskNotes.value.trim() || undefined,
      nextReviewDate: nextReviewDate.value || undefined,
    })
    watches.value.unshift(watch)
    selectedWatchId.value = watch.id
    symbol.value = ''
    name.value = ''
    market.value = ''
    thesis.value = ''
    riskNotes.value = ''
    nextReviewDate.value = ''
    appStore.showToast('研究观察已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '观察创建失败')
  } finally {
    busy.value = false
  }
}

async function addReview() {
  if (!selectedWatchId.value || !conclusion.value.trim()) return
  busy.value = true
  try {
    const review = await createInvestmentReview({
      watchId: selectedWatchId.value,
      conclusion: conclusion.value.trim(),
      confidence: confidence.value,
      nextAction: nextAction.value.trim() || undefined,
    })
    reviews.value.unshift(review)
    conclusion.value = ''
    nextAction.value = ''
    appStore.showToast('研究复盘已保存')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '研究复盘保存失败')
  } finally {
    busy.value = false
  }
}

onMounted(loadInvesting)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="投资研究" description="记录观察标的、研究假设、风险证据与定期复盘。">
      <template #actions>
        <AppBadge tone="rose">仅研究记录，不提供交易建议</AppBadge>
        <AppButton variant="icon" aria-label="刷新投资研究" title="刷新投资研究" :disabled="loading" @click="loadInvesting">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="rounded-lg border border-amber-strong/25 bg-amber-soft px-4 py-3 text-sm text-amber-strong">
      <div class="flex items-start gap-2">
        <ShieldAlert :size="17" class="mt-0.5 shrink-0" />
        <p class="leading-6">本模块只帮助保留研究过程、证据和复盘，不连接券商、不执行交易，也不替代独立投资判断。</p>
      </div>
    </section>

    <section class="grid grid-cols-3 border-y border-border py-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">观察项</span>
        <strong class="mt-1 block text-xl">{{ watches.length }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">研究复盘</span>
        <strong class="mt-1 block text-xl">{{ reviews.length }}</strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">待复审</span>
        <strong class="mt-1 block text-xl">{{ dueReviewCount }}</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !watches.length" />
    <PageError v-else-if="error && !watches.length" :message="error.message" :trace-id="error.traceId" @retry="loadInvesting" />
    <template v-else>
      <div class="grid gap-7 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          <div class="flex items-center gap-2 border-b border-border pb-3">
            <ChartNoAxesCombined :size="17" class="text-rose-strong" />
            <h2 class="text-base font-bold">观察清单</h2>
          </div>
          <div v-if="watches.length" class="divide-y divide-border">
            <button
              v-for="watch in watches"
              :key="watch.id"
              class="flex w-full items-start gap-4 px-1 py-4 text-left transition-colors hover:bg-muted/50"
              @click="selectedWatchId = watch.id"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-md bg-rose-soft text-rose-strong">
                <ChartNoAxesCombined :size="17" />
              </span>
              <span class="min-w-0 flex-1">
                <strong class="block truncate text-sm">{{ watch.name }}</strong>
                <small class="mt-1 block truncate text-xs text-muted-foreground">
                  {{ watch.symbol || '无代码' }} · {{ watch.market || '未指定市场' }}
                </small>
                <p class="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{{ watch.thesis || '尚未记录研究假设' }}</p>
              </span>
              <span class="text-right">
                <AppBadge :tone="watch.status === 'RESEARCHING' ? 'amber' : 'blue'">{{ statusLabel(watch.status) }}</AppBadge>
                <small class="mt-1 block text-[11px] text-muted-foreground">{{ watch.nextReviewDate || '未安排复审' }}</small>
              </span>
            </button>
          </div>
          <AppCard v-else class="mt-4 p-5">
            <DomainEmptyState :icon="ChartNoAxesCombined" title="观察清单为空" description="从右侧记录第一个研究对象和假设。" />
          </AppCard>
        </section>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Plus :size="16" />添加研究观察</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addWatch">
            <div class="grid grid-cols-2 gap-2">
              <input v-model="symbol" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="代码" />
              <input v-model="market" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="市场" />
            </div>
            <input v-model="name" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="名称" />
            <textarea v-model="thesis" class="min-h-24 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none" placeholder="核心研究假设" />
            <textarea v-model="riskNotes" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none" placeholder="主要风险和反证" />
            <input v-model="nextReviewDate" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            <AppButton variant="primary" type="submit" :disabled="busy">加入观察</AppButton>
          </form>
        </AppCard>
      </div>

      <div class="grid gap-7 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
        <section>
          <div class="border-b border-border pb-3">
            <h2 class="text-base font-bold">研究复盘</h2>
          </div>
          <div v-if="reviews.length" class="divide-y divide-border">
            <article v-for="review in reviews" :key="review.id" class="py-4">
              <div class="flex items-center justify-between gap-4">
                <strong class="text-sm">{{ watches.find((watch) => watch.id === review.watchId)?.name || '研究观察' }}</strong>
                <span class="text-xs text-muted-foreground">{{ review.reviewDate }}</span>
              </div>
              <p class="mt-2 text-sm leading-6">{{ review.conclusion }}</p>
              <p class="mt-2 text-xs text-muted-foreground">置信度 {{ review.confidence ?? '-' }} · 下一步 {{ review.nextAction || '待定' }}</p>
            </article>
          </div>
          <p v-else class="py-10 text-center text-sm text-muted-foreground">还没有研究复盘。</p>
        </section>

        <AppCard class="p-5">
          <div class="text-sm font-bold">记录本次复盘</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addReview">
            <select v-model="selectedWatchId" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
              <option value="">选择观察项</option>
              <option v-for="watch in watches" :key="watch.id" :value="watch.id">{{ watch.name }}</option>
            </select>
            <textarea v-model="conclusion" class="min-h-28 resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none" placeholder="本次结论与证据变化" />
            <label class="grid gap-1.5">
              <span class="text-xs font-semibold text-muted-foreground">置信度：{{ confidence }}</span>
              <input v-model.number="confidence" type="range" min="0" max="100" step="5" class="accent-primary" />
            </label>
            <input v-model="nextAction" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="下一步验证动作" />
            <AppButton variant="primary" type="submit" :disabled="busy">保存复盘</AppButton>
          </form>
        </AppCard>
      </div>
    </template>
  </div>
</template>
