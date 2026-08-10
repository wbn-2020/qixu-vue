import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export interface WorkTask {
  id: number
  title: string
  context: string
  completed: boolean
}

export const useAppStore = defineStore('app', () => {
  const sidebarOpen = ref(false)
  const toastMessage = ref('')
  const focusMode = ref<'focus' | 'break'>('focus')
  const pomodoroRunning = ref(false)
  const pomodoroSeconds = ref(25 * 60)
  const tasks = ref<WorkTask[]>([
    { id: 1, title: '整理个人工作台的目标与模块边界', context: '个人工作台 · 已完成', completed: true },
    { id: 2, title: '调研可参考的开源个人工作台项目', context: '个人工作台 · 已完成', completed: true },
    { id: 3, title: '补全项目、领域与资料之间的关系', context: '个人工作台 · 今天 16:00', completed: false },
    { id: 4, title: '阅读 2 篇 Agent 架构资料并留存笔记', context: '学习 · 今天', completed: false },
    { id: 5, title: '记录本周投资观察与待验证假设', context: '投资 · 晚间复盘', completed: false },
  ])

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

  function showToast(message: string) {
    toastMessage.value = message
    window.setTimeout(() => {
      toastMessage.value = ''
    }, 2200)
  }

  return {
    sidebarOpen,
    toastMessage,
    focusMode,
    pomodoroRunning,
    pomodoroSeconds,
    tasks,
    completedTasks,
    toggleSidebar,
    closeSidebar,
    toggleTask,
    setFocusMode,
    togglePomodoro,
    resetPomodoro,
    showToast,
  }
})
