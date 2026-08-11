<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { FileArchive, FileText, HardDrive, RotateCw, Upload } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { listFiles, uploadFile } from '@/api/files'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { FilePage } from '@/types/files'

const appStore = useAppStore()
const page = ref<FilePage>()
const loading = ref(true)
const uploading = ref(false)
const error = ref<ApiError>()
const fileInput = ref<HTMLInputElement>()
let abortController: AbortController | undefined

const totalBytes = computed(() => page.value?.files.reduce((sum, file) => sum + file.sizeBytes, 0) ?? 0)

async function loadFiles() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    page.value = await listFiles({ limit: 50 }, abortController.signal)
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载文件时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function handleFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploading.value = true
  try {
    await uploadFile(file)
    appStore.showToast('文件已保存到本地存储')
    await loadFiles()
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '文件上传失败')
  } finally {
    uploading.value = false
    input.value = ''
  }
}

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

onMounted(loadFiles)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="文件" description="本地存储项目附件、简历、主题壁纸与知识库来源。">
      <template #actions>
        <input ref="fileInput" class="sr-only" type="file" @change="handleFile" />
        <AppButton :disabled="uploading" @click="fileInput?.click()">
          <Upload :size="16" />
          {{ uploading ? '上传中' : '上传文件' }}
        </AppButton>
        <AppButton variant="icon" aria-label="刷新文件" title="刷新文件" :disabled="loading" @click="loadFiles">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-2 border-y border-border py-3 sm:grid-cols-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">文件数量</span>
        <strong class="mt-1 block text-xl">{{ page?.files.length ?? 0 }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">已用空间</span>
        <strong class="mt-1 block text-xl">{{ formatBytes(totalBytes) }}</strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">存储方式</span>
        <strong class="mt-1 flex items-center gap-1.5 text-sm"><HardDrive :size="15" />本地文件系统</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !page" />
    <PageError v-else-if="error && !page" :message="error.message" :trace-id="error.traceId" @retry="loadFiles" />
    <AppCard v-else-if="page?.files.length" class="overflow-hidden">
      <div class="divide-y divide-border">
        <article v-for="file in page.files" :key="file.id" class="flex items-center gap-4 p-4 sm:px-5">
          <div class="grid size-10 shrink-0 place-items-center rounded-md bg-blue-soft text-blue-strong">
            <FileText :size="19" />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="truncate text-sm font-bold text-ink">{{ file.originalName }}</h2>
            <p class="mt-1 truncate text-xs text-muted-foreground">
              {{ file.extension || file.contentType || '未知格式' }} · {{ formatBytes(file.sizeBytes) }} · {{ file.storageProvider }}
            </p>
          </div>
          <div class="hidden text-right sm:block">
            <AppBadge :tone="file.status === 'ACTIVE' ? 'green' : file.status === 'FAILED' ? 'rose' : 'amber'">
              {{ statusLabel(file.status) }}
            </AppBadge>
            <p class="mt-1 text-[11px] text-muted-foreground">{{ file.usage }}</p>
          </div>
        </article>
      </div>
    </AppCard>
    <AppCard v-else-if="page" class="p-5">
      <DomainEmptyState :icon="FileArchive" title="还没有文件" description="上传项目资料、简历或主题壁纸，后续可关联到对应模块。" />
    </AppCard>
  </div>
</template>
