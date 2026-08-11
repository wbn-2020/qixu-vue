<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Check, Palette, RotateCw, SlidersHorizontal } from 'lucide-vue-next'

import { ApiError } from '@/api/client'
import { applyTheme, getLayoutSettings, listThemes, updateLayoutSettings } from '@/api/themes'
import DomainEmptyState from '@/components/domain/DomainEmptyState.vue'
import DomainPageHeader from '@/components/domain/DomainPageHeader.vue'
import PageError from '@/components/feedback/PageError.vue'
import PageSkeleton from '@/components/feedback/PageSkeleton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import { useAppStore } from '@/stores/app'
import type { LayoutSettings, ThemePage, ThemeRecord } from '@/types/themes'

const appStore = useAppStore()
const page = ref<ThemePage>()
const layout = ref<LayoutSettings>()
const loading = ref(true)
const busyId = ref<string>()
const savingLayout = ref(false)
const error = ref<ApiError>()
let abortController: AbortController | undefined

async function loadThemes() {
  abortController?.abort()
  abortController = new AbortController()
  loading.value = true
  error.value = undefined
  try {
    const [themePage, layoutSettings] = await Promise.all([
      listThemes(abortController.signal),
      getLayoutSettings(abortController.signal),
    ])
    page.value = themePage
    layout.value = layoutSettings
    appStore.setLayoutPreferences(layoutSettings.density, layoutSettings.sidebarCollapsed)
    const active = themePage.themes.find((theme) => theme.applied)
    if (active) applyThemeTokens(active)
  } catch (caught) {
    if (caught instanceof DOMException && caught.name === 'AbortError') return
    error.value =
      caught instanceof ApiError
        ? caught
        : new ApiError(0, 'QIXU_UNKNOWN_ERROR', '加载主题中心时发生未知错误')
  } finally {
    loading.value = false
  }
}

async function selectTheme(theme: ThemeRecord) {
  if (theme.applied) return
  busyId.value = theme.id
  try {
    const applied = await applyTheme(theme)
    page.value = {
      themes: (page.value?.themes ?? []).map((item) => ({
        ...item,
        applied: item.id === applied.id,
        version: item.id === applied.id ? applied.version : item.version,
      })),
    }
    applyThemeTokens(applied)
    appStore.showToast(`已应用「${applied.name}」`)
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '主题应用失败')
  } finally {
    busyId.value = undefined
  }
}

async function saveLayout() {
  if (!layout.value) return
  savingLayout.value = true
  try {
    layout.value = await updateLayoutSettings(layout.value)
    appStore.setLayoutPreferences(layout.value.density, layout.value.sidebarCollapsed)
    appStore.showToast('布局偏好已保存')
  } catch (caught) {
    appStore.showToast(caught instanceof ApiError ? caught.message : '布局保存失败')
  } finally {
    savingLayout.value = false
  }
}

function applyThemeTokens(theme: ThemeRecord) {
  const root = document.documentElement
  root.style.setProperty('--primary', hexToHsl(theme.config.primary))
  root.style.setProperty('--primary-strong', hexToHsl(theme.config.primary, -10))
  root.style.setProperty('--primary-soft', hexToHsl(theme.config.primary, 48, 18))
  root.style.setProperty('--accent', hexToHsl(theme.config.accent))
  root.style.setProperty('--sidebar', hexToHsl(theme.config.sidebar))
  root.style.setProperty('--background', hexToHsl(theme.config.workspace))
  root.style.setProperty('--card', hexToHsl(theme.config.panel))
  root.style.setProperty('--radius', `${Math.min(8, Math.max(4, theme.config.radius)) / 16}rem`)
}

function hexToHsl(value: string, lightnessOffset = 0, saturationOverride?: number) {
  const normalized = value.replace('#', '')
  const hex = normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized
  const number = Number.parseInt(hex, 16)
  const red = ((number >> 16) & 255) / 255
  const green = ((number >> 8) & 255) / 255
  const blue = (number & 255) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  let hue = 0
  if (delta) {
    if (max === red) hue = ((green - blue) / delta) % 6
    else if (max === green) hue = (blue - red) / delta + 2
    else hue = (red - green) / delta + 4
    hue = Math.round(hue * 60)
    if (hue < 0) hue += 360
  }
  const lightness = (max + min) / 2
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1))
  const finalSaturation = saturationOverride ?? Math.round(saturation * 100)
  const finalLightness = Math.min(98, Math.max(4, Math.round(lightness * 100) + lightnessOffset))
  return `${hue} ${finalSaturation}% ${finalLightness}%`
}

onMounted(loadThemes)
onBeforeUnmount(() => abortController?.abort())
</script>

<template>
  <div class="space-y-7">
    <DomainPageHeader title="主题中心" description="在栖序的固定信息架构上，自定义颜色、密度与侧栏偏好。">
      <template #actions>
        <AppButton variant="icon" aria-label="刷新主题" title="刷新主题" :disabled="loading" @click="loadThemes">
          <RotateCw :size="16" />
        </AppButton>
      </template>
    </DomainPageHeader>

    <PageSkeleton v-if="loading && !page" />
    <PageError v-else-if="error && !page" :message="error.message" :trace-id="error.traceId" @retry="loadThemes" />
    <template v-else-if="page">
      <section>
        <div class="flex items-center gap-2 border-b border-border pb-3">
          <Palette :size="17" class="text-primary-strong" />
          <h2 class="text-base font-bold">主题方案</h2>
          <AppBadge tone="green">{{ page.themes.length }} 套</AppBadge>
        </div>
        <div v-if="page.themes.length" class="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">
          <button
            v-for="theme in page.themes"
            :key="theme.id"
            class="overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary/55 disabled:opacity-60"
            :class="theme.applied ? 'border-primary ring-2 ring-primary/15' : 'border-border'"
            :disabled="busyId === theme.id"
            @click="selectTheme(theme)"
          >
            <div
              class="h-24 p-3"
              :style="{ background: theme.config.workspace }"
            >
              <div class="flex h-full overflow-hidden rounded-md bg-white/85">
                <span class="w-1/4" :style="{ background: theme.config.sidebar }" />
                <span class="flex-1 p-2">
                  <i class="block h-2 w-2/3 rounded-sm" :style="{ background: theme.config.primary }" />
                  <i class="mt-2 block h-2 w-full rounded-sm bg-black/10" />
                  <i class="mt-1 block h-2 w-4/5 rounded-sm bg-black/10" />
                </span>
              </div>
            </div>
            <div class="flex items-center gap-3 border-t border-border px-4 py-3">
              <span class="size-4 rounded-full" :style="{ background: theme.config.primary }" />
              <span class="min-w-0 flex-1">
                <strong class="block truncate text-sm">{{ theme.name }}</strong>
                <small class="mt-0.5 block text-[11px] text-muted-foreground">
                  {{ theme.builtin ? '内置主题' : '自定义主题' }} · {{ theme.config.density }}
                </small>
              </span>
              <Check v-if="theme.applied" :size="17" class="text-primary-strong" />
            </div>
          </button>
        </div>
        <AppCard v-else class="mt-4 p-5">
          <DomainEmptyState :icon="Palette" title="还没有主题" description="主题创建接口已就绪，可以从当前栖序主题复制并调整。" />
        </AppCard>
      </section>

      <AppCard v-if="layout" class="p-5 sm:p-6">
        <div class="flex items-center gap-2 text-sm font-bold">
          <SlidersHorizontal :size="17" class="text-primary-strong" />
          布局偏好
        </div>
        <div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div>
            <span class="text-xs font-semibold text-muted-foreground">内容密度</span>
            <div class="mt-2 inline-flex rounded-md border border-border p-0.5">
              <button
                v-for="density in (['compact', 'comfortable', 'relaxed'] as const)"
                :key="density"
                class="h-8 rounded px-3 text-xs font-bold"
                :class="layout.density === density ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted'"
                @click="layout.density = density"
              >
                {{ density === 'compact' ? '紧凑' : density === 'comfortable' ? '舒适' : '宽松' }}
              </button>
            </div>
          </div>
          <label class="flex items-center justify-between gap-4 rounded-md bg-muted px-4 py-3">
            <span>
              <strong class="block text-sm">默认折叠侧栏</strong>
              <small class="mt-1 block text-xs text-muted-foreground">适合较窄屏幕和专注模式</small>
            </span>
            <input v-model="layout.sidebarCollapsed" type="checkbox" class="size-4 accent-primary" />
          </label>
        </div>
        <AppButton class="mt-5" variant="primary" :disabled="savingLayout" @click="saveLayout">
          保存布局
        </AppButton>
      </AppCard>
    </template>
  </div>
</template>
