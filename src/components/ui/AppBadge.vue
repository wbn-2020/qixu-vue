<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    tone?: 'green' | 'blue' | 'rose' | 'amber' | 'neutral'
  }>(),
  { tone: 'neutral' },
)

const classes = computed(() =>
  cn(
    'inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 text-xs font-semibold',
    props.tone === 'green' && 'bg-primary-soft text-primary-strong',
    props.tone === 'blue' && 'bg-blue-soft text-blue-strong',
    props.tone === 'rose' && 'bg-rose-soft text-rose-strong',
    props.tone === 'amber' && 'bg-amber-soft text-amber-strong',
    props.tone === 'neutral' && 'bg-muted text-muted-foreground',
  ),
)
</script>

<template>
  <span :class="classes"><slot /></span>
</template>
