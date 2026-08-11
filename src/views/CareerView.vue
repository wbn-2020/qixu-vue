<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { BriefcaseBusiness, FileUser, Plus, RotateCw, Send } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import {
  createCareerApplication,
  createCareerTarget,
  createResumeVersion,
  listCareerApplications,
  listCareerTargets,
  listResumeVersions,
} from '@/api/career'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { statusLabel } from '@/lib/labels'
import { useAppStore } from '@/stores/app'
import type { CareerApplication, CareerTarget, ResumeVersion } from '@/types/growth'

const appStore = useAppStore()
const targets = ref<CareerTarget[]>([])
const applications = ref<CareerApplication[]>([])
const resumes = ref<ResumeVersion[]>([])
const loading = ref(true)
const error = ref<ApiError>()
const busy = ref(false)
const company = ref('')
const role = ref('')
const targetTitle = ref('')
const priority = ref<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM')
const dueDate = ref('')
const selectedTargetId = ref('')
const applicationRole = ref('')
const resumeName = ref('')
const resumeSummary = ref('')
let abortController: AbortController | undefined

const activePipeline = computed(() =>
  applications.value.filter((item) => !['REJECTED', 'ACCEPTED', 'WITHDRAWN'].includes(item.status)).length,
)

async function loadCareer() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [targetRows, applicationRows, resumeRows] = await Promise.all([
      listCareerTargets(abortController.signal),
      listCareerApplications(abortController.signal),
      listResumeVersions(abortController.signal),
    ])
    targets.value = targetRows
    applications.value = applicationRows
    resumes.value = resumeRows
    selectedTargetId.value ||= targetRows[0]?.id ?? ''
    applicationRole.value ||= targetRows[0]?.role ?? ''
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载求职中心时发生未知错误')
  } finally {
    loading.value = false
  }
}

function syncApplicationRole() {
  applicationRole.value = targets.value.find((target) => target.id === selectedTargetId.value)?.role ?? ''
}

async function addTarget() {
  if (!role.value.trim() || !targetTitle.value.trim()) return
  busy.value = true
  try {
    const target = await createCareerTarget({
      company: company.value.trim() || undefined,
      role: role.value.trim(),
      title: targetTitle.value.trim(),
      priority: priority.value,
      dueDate: dueDate.value || undefined,
    })
    targets.value.unshift(target)
    selectedTargetId.value = target.id
    applicationRole.value = target.role
    company.value = ''
    role.value = ''
    targetTitle.value = ''
    dueDate.value = ''
    appStore.showToast('求职目标已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '求职目标创建失败')
  } finally {
    busy.value = false
  }
}

async function addApplication() {
  const target = targets.value.find((item) => item.id === selectedTargetId.value)
  if (!target || !applicationRole.value.trim()) return
  busy.value = true
  try {
    const application = await createCareerApplication({
      targetId: target.id,
      company: target.company,
      role: applicationRole.value.trim(),
      status: 'SAVED',
    })
    applications.value.unshift(application)
    appStore.showToast('投递记录已加入管线')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '投递记录创建失败')
  } finally {
    busy.value = false
  }
}

async function addResume() {
  if (!resumeName.value.trim()) return
  busy.value = true
  try {
    const resume = await createResumeVersion({
      name: resumeName.value.trim(),
      summary: resumeSummary.value.trim() || undefined,
    })
    resumes.value.unshift(resume)
    resumeName.value = ''
    resumeSummary.value = ''
    appStore.showToast('简历版本已创建')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '简历版本创建失败')
  } finally {
    busy.value = false
  }
}

onMounted(loadCareer)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="求职中心" description="集中管理岗位目标、投递管线、简历版本和下一步跟进。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新求职数据" title="刷新求职数据" :disabled="loading" @click="loadCareer">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <section class="grid grid-cols-3 border-y border-border py-3">
      <div class="border-r border-border px-3 first:pl-0 sm:px-5">
        <span class="text-xs text-muted-foreground">目标岗位</span>
        <strong class="mt-1 block text-xl">{{ targets.length }}</strong>
      </div>
      <div class="border-r border-border px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">管线进行中</span>
        <strong class="mt-1 block text-xl">{{ activePipeline }}</strong>
      </div>
      <div class="px-3 sm:px-5">
        <span class="text-xs text-muted-foreground">简历版本</span>
        <strong class="mt-1 block text-xl">{{ resumes.length }}</strong>
      </div>
    </section>

    <PageSkeleton v-if="loading && !targets.length" />
    <PageError v-else-if="error && !targets.length" :message="error.message" :trace-id="error.traceId" @retry="loadCareer" />
    <template v-else>
      <div class="grid gap-7 xl:grid-cols-[minmax(0,1.1fr)_minmax(330px,.9fr)]">
        <section>
          <div class="flex items-center gap-2 border-b border-border pb-3">
            <BriefcaseBusiness :size="17" class="text-primary-strong" />
            <h2 class="text-base font-bold">岗位目标</h2>
          </div>
          <div v-if="targets.length" class="divide-y divide-border">
            <article v-for="target in targets" :key="target.id" class="py-4">
              <div class="flex items-start gap-4">
                <div class="min-w-0 flex-1">
                  <h3 class="truncate text-sm font-bold">{{ target.title }}</h3>
                  <p class="mt-1 text-xs text-muted-foreground">
                    {{ target.company || '待确认公司' }} · {{ target.role }}
                  </p>
                </div>
                <div class="text-right">
                  <AppBadge :tone="target.priority === 'URGENT' ? 'rose' : target.priority === 'HIGH' ? 'amber' : 'green'">
                    {{ statusLabel(target.priority) }}
                  </AppBadge>
                  <p class="mt-1 text-[11px] text-muted-foreground">{{ statusLabel(target.status) }}</p>
                </div>
              </div>
            </article>
          </div>
          <AppCard v-else class="mt-4 p-5">
            <DomainEmptyState :icon="BriefcaseBusiness" title="还没有岗位目标" description="先创建目标，再添加投递和面试记录。" />
          </AppCard>
        </section>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><Plus :size="16" />新建岗位目标</div>
          <form class="mt-4 grid gap-3" @submit.prevent="addTarget">
            <input v-model="targetTitle" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="目标名称，例如：Java 后端二面准备" />
            <div class="grid grid-cols-2 gap-2">
              <input v-model="company" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="公司" />
              <input v-model="role" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="岗位" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <select v-model="priority" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none">
                <option value="LOW">低优先级</option>
                <option value="MEDIUM">中优先级</option>
                <option value="HIGH">高优先级</option>
                <option value="URGENT">紧急</option>
              </select>
              <input v-model="dueDate" type="date" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" />
            </div>
            <AppButton variant="primary" type="submit" :disabled="busy">创建目标</AppButton>
          </form>
        </AppCard>
      </div>

      <div class="grid gap-7 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
        <section>
          <div class="flex items-center gap-2 border-b border-border pb-3">
            <Send :size="17" class="text-blue-strong" />
            <h2 class="text-base font-bold">投递管线</h2>
          </div>
          <div v-if="applications.length" class="divide-y divide-border">
            <article v-for="application in applications" :key="application.id" class="flex items-center gap-4 py-4">
              <span class="size-2.5 rounded-full bg-blue-strong" />
              <div class="min-w-0 flex-1">
                <strong class="block truncate text-sm">{{ application.company || '待确认公司' }} · {{ application.role }}</strong>
                <small class="mt-1 block text-xs text-muted-foreground">
                  下一步：{{ application.nextActionAt ? new Date(application.nextActionAt).toLocaleString('zh-CN') : '尚未安排' }}
                </small>
              </div>
              <AppBadge tone="blue">{{ statusLabel(application.status) }}</AppBadge>
            </article>
          </div>
          <p v-else class="py-10 text-center text-sm text-muted-foreground">还没有投递记录。</p>
          <form class="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row" @submit.prevent="addApplication">
            <select v-model="selectedTargetId" class="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none" @change="syncApplicationRole">
              <option value="">选择目标</option>
              <option v-for="target in targets" :key="target.id" :value="target.id">{{ target.title }}</option>
            </select>
            <input v-model="applicationRole" class="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="投递岗位" />
            <AppButton variant="primary" type="submit" :disabled="busy">加入管线</AppButton>
          </form>
        </section>

        <AppCard class="p-5">
          <div class="flex items-center gap-2 text-sm font-bold"><FileUser :size="16" />简历版本</div>
          <div v-if="resumes.length" class="mt-4 divide-y divide-border">
            <div v-for="resume in resumes" :key="resume.id" class="py-3">
              <strong class="block truncate text-sm">{{ resume.name }}</strong>
              <small class="mt-1 block text-xs text-muted-foreground">{{ statusLabel(resume.status) }}</small>
            </div>
          </div>
          <form class="mt-4 grid gap-3 border-t border-border pt-4" @submit.prevent="addResume">
            <input v-model="resumeName" class="h-9 rounded-md border border-input bg-background px-3 text-sm outline-none" placeholder="版本名称" />
            <textarea v-model="resumeSummary" class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none" placeholder="适用岗位和修改重点" />
            <AppButton type="submit" :disabled="busy">创建版本</AppButton>
          </form>
        </AppCard>
      </div>
    </template>
  </div>
</template>
