<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Boxes, Construction } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'

import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const title = computed(() => String(route.meta.title ?? '模块'))
const description = computed(() => String(route.meta.description ?? '可扩展模块入口。'))
</script>

<template>
  <div>
    <div class="mb-8 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
      <div>
        <div class="mb-3 flex items-center gap-2"><AppBadge tone="green"><Boxes :size="13" />可扩展模块</AppBadge></div>
        <h1 class="text-3xl font-bold tracking-tight text-ink">{{ title }}</h1>
        <p class="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{{ description }}</p>
      </div>
      <AppButton variant="primary" @click="appStore.showToast(`${title}功能正在接入中`)"><Construction :size="16" />保留入口</AppButton>
    </div>
    <AppCard class="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
      <div class="grid size-14 place-items-center rounded-xl bg-primary-soft text-primary-strong"><Boxes :size="25" /></div>
      <h2 class="mt-5 text-lg font-bold">模块骨架已就绪</h2>
      <p class="mt-2 max-w-md text-sm leading-6 text-muted-foreground">这里保留了路由、导航和主题 token，后续可以直接接入后端 API 与业务组件。</p>
      <AppButton class="mt-6" @click="router.push('/today')">返回今日工作台 <ArrowRight :size="15" /></AppButton>
    </AppCard>
  </div>
</template>
