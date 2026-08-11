<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    icon?: Component
    title: string
    description: string
  }>(),
  {
    icon: undefined,
  },
)
</script>

<template>
  <div class="flex min-h-52 flex-col items-center justify-center px-6 py-10 text-center">
    <span class="grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground">
      <component :is="icon" v-if="icon" :size="20" />
      <span v-else class="size-2 rounded-full bg-border" />
    </span>
    <h2 class="mt-4 text-sm font-bold text-ink">{{ title }}</h2>
    <p class="mt-2 max-w-md text-xs leading-5 text-muted-foreground">{{ description }}</p>
    <div v-if="$slots.action" class="mt-5">
      <slot name="action" />
    </div>
  </div>
</template>
