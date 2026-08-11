<template>
  <div class="animate-pulse space-y-6" aria-label="正在加载">
    <div class="h-7 w-56 rounded-md bg-muted" />
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="index in 4" :key="index" class="h-20 rounded-lg bg-muted" />
    </div>
    <div class="h-52 rounded-lg bg-muted" />
    <div class="grid gap-6 lg:grid-cols-2">
      <div class="h-64 rounded-lg bg-muted" />
      <div class="h-64 rounded-lg bg-muted" />
    </div>
  </div>
</template>
