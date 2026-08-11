import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export interface WorkTask {
  id: number
  title: string
  context: string
  completed: boolean
}

export type LayoutDensity = 'compact' | 'comfortable' | 'relaxed'

export const useAppStore = defineStore('app', () => {
  const sidebarOpen = ref(false)
  const toastMessage = ref('')
  let toastTimer: number | undefined
  const focusMode = ref<'focus' | 'break'>('focus')
  const pomodoroRunning = ref(false)
  const pomodoroSeconds = ref(25 * 60)
  const layoutDensity = ref<LayoutDensity>('comfortable')
  const sidebarCollapsed = ref(false)
  // Legacy TodayView compatibility only. The routed dashboard loads business data from the API.
  const tasks = ref<WorkTask[]>([])

  const completedTasks = computed(() => tasks.value.filter((task) => task.completed).length)

  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function closeSidebar() {
    sidebarOpen.value = false
  }

  function toggleTask(id: number) {
    const task = tasks.value.find((item) => item.id === id)
    if (task) {
      task.completed = !task.completed
      showToast(task.completed ? '任务已完成' : '任务已移回待办')
    }
  }

  function setFocusMode(mode: 'focus' | 'break') {
    focusMode.value = mode
    pomodoroSeconds.value = mode === 'focus' ? 25 * 60 : 5 * 60
    pomodoroRunning.value = false
  }

  function togglePomodoro() {
    pomodoroRunning.value = !pomodoroRunning.value
    showToast(pomodoroRunning.value ? '专注计时已开始' : '专注计时已暂停')
  }

  function resetPomodoro() {
    pomodoroSeconds.value = focusMode.value === 'focus' ? 25 * 60 : 5 * 60
    pomodoroRunning.value = false
    showToast('番茄钟已重置')
  }

  function setLayoutPreferences(density: LayoutDensity, collapsed: boolean) {
    layoutDensity.value = density
    sidebarCollapsed.value = collapsed
  }

  function toggleSidebarCollapsed() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function showToast(message: string) {
    if (toastTimer) {
      window.clearTimeout(toastTimer)
    }
    toastMessage.value = message
    toastTimer = window.setTimeout(() => {
      toastMessage.value = ''
      toastTimer = undefined
    }, 2200)
  }

  return {
    sidebarOpen,
    toastMessage,
    focusMode,
    pomodoroRunning,
    pomodoroSeconds,
    layoutDensity,
    sidebarCollapsed,
    tasks,
    completedTasks,
    toggleSidebar,
    closeSidebar,
    toggleTask,
    setFocusMode,
    togglePomodoro,
    resetPomodoro,
    setLayoutPreferences,
    toggleSidebarCollapsed,
    showToast,
  }
})
