<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, Folders, Plus, RotateCw, X } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

import { ApiError } from '@/api/client'
import { createProject, listProjects, transitionProject } from '@/api/projects'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppProgress from '@/components/ui/AppProgress.vue'
import { useAppStore } from '@/stores/app'
import type { Project, ProjectPage, ProjectStatus } from '@/types/projects'

const route = useRoute()
const appStore = useAppStore()
const page = ref<ProjectPage>()
const loading = ref(true)
const error = ref<ApiError>()
const createOpen = ref(false)
const createBusy = ref(false)
const busyProjectId = ref<string>()
const name = ref('')
const description = ref('')
const deadline = ref('')
let abortController: AbortController | undefined

const statusOptions: Array<{ value: ProjectStatus; label: string }> = [
  { value: 'PLANNED', label: '规划中' },
  { value: 'ACTIVE', label: '进行中' },
  { value: 'PAUSED', label: '已暂停' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'ARCHIVED', label: '已归档' },
]

function toApiError(caught: unknown, fallback: string) {
  return caught instanceof ApiError ? caught : new ApiError(0, 'QIXU_UNKNOWN_ERROR', fallback)
}

async function loadProjects() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    page.value = await listProjects(
      {
        limit: 50,
      },
      abortController.signal,
    )
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value = toApiError(caught, '加载项目时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function submitProject() {
  const projectName = name.value.trim()
  if (!projectName) {
    appStore.showToast('项目名称不能为空')
    return
  }

  createBusy.value = true
  try {
    await createProject({
      name: projectName,
      description: description.value.trim() || undefined,
      dueDate: deadline.value || undefined,
    })
    name.value = ''
    description.value = ''
    deadline.value = ''
    createOpen.value = false
    appStore.showToast('项目已创建')
    await loadProjects()
  } catch (caught) {
    appStore.showToast(toApiError(caught, '创建项目没有完成').message)
  } finally {
    createBusy.value = false
  }
}

async function changeStatus(project: Project, event: Event) {
  const nextStatus = (event.target as HTMLSelectElement).value as ProjectStatus
  if (nextStatus === project.status) return
  busyProjectId.value = project.id
  try {
    const updated = await transitionProject(project.id, nextStatus, project.version)
    const target = page.value?.projects.find((item) => item.id === project.id)
    if (target) Object.assign(target, updated)
    appStore.showToast('项目状态已更新')
  } catch (caught) {
    appStore.showToast(toApiError(caught, '更新项目没有完成').message)
  } finally {
    busyProjectId.value = undefined
  }
}

function statusLabel(value: ProjectStatus) {
  return statusOptions.find((option) => option.value === value)?.label ?? value
}

function progress(project: Project) {
  return project.totalTaskCount ? Math.round((project.completedTaskCount / project.totalTaskCount) * 100) : 0
}

function formatDeadline(value?: string) {
  if (!value) return '未设置截止日期'
  return `截止 ${new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(new Date(`${value}T12:00:00`))}`
}

onMounted(loadProjects)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="项目" description="把目标、阶段和结束条件放在一起，让任务有清楚的上下文。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新项目" title="刷新项目" :disabled="loading" @click="loadProjects">
          <RotateCw :size="16" />
        </AppButton>
        <AppButton variant="primary" @click="createOpen = !createOpen">
          <component :is="createOpen ? X : Plus" :size="16" />
          {{ createOpen ? '关闭创建' : '新建项目' }}
        </AppButton>
      </template>
    </DomainPageHeader>

    <AppCard v-if="createOpen" class="border-primary/25 bg-primary-soft/45 p-4 sm:p-5">
      <form class="grid gap-3" @submit.prevent="submitProject">
        <h2 class="text-sm font-bold text-ink">新建项目</h2>
        <div class="grid gap-3 md:grid-cols-2">
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">项目名称</span>
            <input v-model="name" required class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="例如：完成季度研究报告" />
          </label>
          <label class="grid gap-1.5">
            <span class="text-xs font-semibold text-muted-foreground">截止日期（可选）</span>
            <input v-model="deadline" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
          </label>
        </div>
        <label class="grid gap-1.5">
          <span class="text-xs font-semibold text-muted-foreground">项目说明（可选）</span>
          <textarea v-model="description" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none" placeholder="写清楚预期结果和范围" />
        </label>
        <div class="flex justify-end">
          <AppButton variant="primary" type="submit" :disabled="createBusy">
            <Plus :size="15" />
            创建项目
          </AppButton>
        </div>
      </form>
    </AppCard>

    <section>
      <div class="flex items-center gap-2 border-b border-border pb-3">
        <Folders :size="17" class="text-primary-strong" />
        <h2 class="text-base font-bold">项目列表</h2>
        <AppBadge v-if="page" tone="green">{{ page.projects.length }} 个</AppBadge>
      </div>

      <PageSkeleton v-if="loading && !page" class="pt-5" />
      <PageError v-else-if="error && !page" :message="error.message" :trace-id="error.traceId" @retry="loadProjects" />
      <div v-else-if="page && page.projects.length" class="grid gap-4 pt-4 md:grid-cols-2 xl:grid-cols-3">
        <AppCard v-for="project in page.projects" :key="project.id" class="flex min-h-52 flex-col p-4">
          <div class="flex items-start gap-3">
            <span class="mt-1 size-2.5 shrink-0 rounded-full" :class="project.status === 'ACTIVE' ? 'bg-primary' : project.status === 'COMPLETED' ? 'bg-blue-strong' : 'bg-border'" />
            <div class="min-w-0 flex-1">
              <h3 class="truncate text-sm font-bold text-ink">{{ project.name }}</h3>
              <p class="mt-1 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">{{ project.description || '暂无项目说明' }}</p>
            </div>
            <AppBadge :tone="project.status === 'ACTIVE' ? 'green' : project.status === 'COMPLETED' ? 'blue' : 'neutral'">
              {{ statusLabel(project.status) }}
            </AppBadge>
          </div>
          <div class="mt-auto border-t border-border pt-4">
            <div class="flex items-center justify-between text-xs text-muted-foreground">
              <span>{{ project.completedTaskCount }} / {{ project.totalTaskCount }} 项任务</span>
              <span>{{ progress(project) }}%</span>
            </div>
            <AppProgress class="mt-2" :value="progress(project)" />
            <div class="mt-3 flex items-center justify-between gap-3">
              <span class="truncate text-[11px] text-muted-foreground">{{ formatDeadline(project.dueDate) }}</span>
              <label class="sr-only" :for="`project-status-${project.id}`">更新 {{ project.name }} 状态</label>
              <select
                :id="`project-status-${project.id}`"
                class="h-8 max-w-28 rounded-md border border-input bg-background px-2 text-xs outline-none"
                :value="project.status"
                :disabled="busyProjectId === project.id"
                @change="changeStatus(project, $event)"
              >
                <option v-for="option in statusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </div>
          </div>
        </AppCard>
      </div>
      <AppCard v-else-if="page" class="mt-4">
        <DomainEmptyState :icon="page.projects.length ? X : Check" title="还没有项目" description="把有明确结果和结束条件的事情建立为项目，后续再拆解任务。" />
      </AppCard>
    </section>
  </div>
</template>
