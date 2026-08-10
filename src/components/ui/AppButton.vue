<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'icon'
    size?: 'default' | 'sm'
    type?: 'button' | 'submit' | 'reset'
  }>(),
  {
    variant: 'secondary',
    size: 'default',
    type: 'button',
  },
)

const classes = computed(() =>
  cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-md border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
    props.size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm',
    props.variant === 'primary' && 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
    props.variant === 'secondary' && 'border-border bg-background text-foreground hover:bg-muted',
    props.variant === 'ghost' && 'border-transparent bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
    props.variant === 'icon' && 'h-9 w-9 border-border bg-background p-0 text-foreground hover:bg-muted',
  ),
)
</script>

<template>
  <button :type="type" :class="classes">
    <slot />
  </button>
</template>
