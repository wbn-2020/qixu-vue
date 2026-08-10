<script setup lang="ts">
defineProps<{
  value: number
  tone?: 'primary' | 'blue' | 'rose'
}>()
</script>

<template>
  <div class="h-1.5 overflow-hidden rounded-full bg-border/80">
    <span
      class="block h-full rounded-full transition-all"
      :class="{
        'bg-primary-strong': tone === 'primary' || !tone,
        'bg-blue-strong': tone === 'blue',
        'bg-rose-strong': tone === 'rose',
      }"
      :style="{ width: `${Math.min(100, Math.max(0, value))}%` }"
    />
  </div>
</template>
