<script setup lang="ts">
import { AlertTriangle, RotateCw } from 'lucide-vue-next'

import AppButton from '@/components/ui/AppButton.vue'

withDefaults(defineProps<{
  message: string
  traceId?: string
  title?: string
  retryLabel?: string
}>(), {
  title: '暂时无法加载当前页面',
  retryLabel: '重新加载',
})

defineEmits<{
  retry: []
}>()
</script>

<template>
  <section class="mx-auto flex min-h-[420px] max-w-xl flex-col items-center justify-center text-center">
    <span class="grid size-11 place-items-center rounded-lg bg-rose-soft text-rose-strong">
      <AlertTriangle :size="21" />
    </span>
    <h1 class="mt-4 text-lg font-bold">{{ title }}</h1>
    <p class="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{{ message }}</p>
    <p v-if="traceId" class="mt-2 font-mono text-xs text-muted-foreground">Trace {{ traceId }}</p>
    <AppButton class="mt-5" @click="$emit('retry')">
      <RotateCw :size="15" />
      {{ retryLabel }}
    </AppButton>
  </section>
</template>
