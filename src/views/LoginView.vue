<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, LockKeyhole, Sparkles, UserRound } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import AppButton from '@/components/ui/AppButton.vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const username = ref('')
const password = ref('')
const submitting = ref(false)
const error = ref('')

async function submit() {
  if (!username.value.trim() || !password.value) {
    error.value = '请输入用户名和密码'
    return
  }
  submitting.value = true
  error.value = ''
  try {
    await authStore.login(username.value, password.value)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : '登录失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="login-screen">
    <section class="login-panel" aria-labelledby="login-title">
      <div class="login-mark">
        <Sparkles :size="18" />
        栖序
      </div>
      <div class="mt-8">
        <p class="text-sm font-semibold text-primary">个人工作台</p>
        <h1 id="login-title" class="mt-2 text-3xl font-bold tracking-tight text-ink">把纷乱的事，放回顺序里</h1>
        <p class="mt-3 max-w-[34ch] text-sm leading-6 text-muted-foreground">
          项目、学习、求职、生活与知识资料，回到同一个清晰的工作空间。
        </p>
      </div>
      <form class="mt-8 space-y-4" @submit.prevent="submit">
        <label class="login-field">
          <UserRound :size="16" />
          <input v-model="username" autocomplete="username" placeholder="用户名" />
        </label>
        <label class="login-field">
          <LockKeyhole :size="16" />
          <input v-model="password" type="password" autocomplete="current-password" placeholder="密码" />
        </label>
        <p v-if="error" class="text-sm font-medium text-rose-600" role="alert">{{ error }}</p>
        <AppButton class="w-full" variant="primary" type="submit" :disabled="submitting">
          {{ submitting ? '正在进入...' : '进入栖序' }}
          <ArrowRight :size="16" />
        </AppButton>
      </form>
    </section>
    <aside class="login-aside" aria-label="栖序工作空间">
      <div class="login-orbit orbit-one" />
      <div class="login-orbit orbit-two" />
      <div class="relative z-10 max-w-[34rem]">
        <p class="text-sm font-semibold text-white/70">ONE PERSONAL WORKSPACE</p>
        <p class="mt-5 text-5xl font-bold leading-[1.05] tracking-tight text-white">
          今天先处理<br />
          最重要的一件事。
        </p>
        <div class="mt-10 flex flex-wrap gap-2 text-sm text-white/80">
          <span class="login-chip">任务与项目</span>
          <span class="login-chip">知识与 AI</span>
          <span class="login-chip">学习与求职</span>
          <span class="login-chip">复盘与成长</span>
        </div>
      </div>
    </aside>
  </main>
</template>
