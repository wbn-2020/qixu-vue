import {
  createRouter,
  createWebHistory,
  type LocationQueryValue,
} from 'vue-router'

import { useAuthStore } from '@/stores/auth'

const DEFAULT_AUTHENTICATED_ROUTE = '/today'

export function authenticatedRedirect(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
) {
  const redirect = Array.isArray(value) ? value[0] : value
  if (!redirect || !redirect.startsWith('/') || redirect.startsWith('//')) {
    return DEFAULT_AUTHENTICATED_ROUTE
  }

  const path = redirect.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/'
  return path === '/login' ? DEFAULT_AUTHENTICATED_ROUTE : redirect
}

const moduleRoutes = [
  { path: '/analytics', name: 'analytics', title: '数据大屏', description: '查看任务、专注、项目与复盘的真实趋势。' },
  { path: '/inbox', name: 'inbox', title: '收集箱', description: '所有刚出现、尚未决定去向的信息，先留在这里。' },
  { path: '/projects', name: 'projects', title: '项目', description: '有目标、有阶段、有结束条件的事情。' },
  { path: '/planner', name: 'planner', title: '日历计划', description: '把重要安排放进时间，而不是只留在脑海里。' },
  { path: '/assistant', name: 'assistant', title: 'AI 助手', description: '基于个人资料进行检索、问答与引用核验。' },
  { path: '/knowledge', name: 'knowledge', title: '个人知识库', description: '资料集合、全文检索与带来源问答。' },
  { path: '/retrieval', name: 'retrieval', title: '检索与索引', description: '管理检索索引、Provider 能力与离线质量评测。' },
  { path: '/news', name: 'news', title: '资讯雷达', description: '汇总受控 RSS、Atom 与 GitHub 只读来源，保留值得跟进的信号。' },
  { path: '/automations', name: 'automations', title: '自动化', description: '管理低风险工作流与可追踪的运行记录。' },
  { path: '/operations', name: 'operations', title: '系统运维', description: '查看后台任务、发布、备份与运行健康状态。' },
  { path: '/learning', name: 'learning', title: '学习', description: '学习主题、会话与阶段性掌握度。' },
  { path: '/investing', name: 'investing', title: '投资研究', description: '只记录研究假设、证据和复盘。' },
  { path: '/life', name: 'life', title: '生活', description: '习惯、健康、家庭事务和日常记录。' },
  { path: '/career', name: 'career', title: '求职中心', description: '岗位目标、投递管线和简历版本。' },
  { path: '/practice', name: 'practice', title: '刷题训练', description: '题库、作答与错题复盘。' },
  { path: '/interviews', name: 'interviews', title: '模拟面试', description: '选择面试官风格并记录评分反馈。' },
  { path: '/daily-review', name: 'daily-review', title: '每日复盘', description: '记录产出、卡点、精力和明日重点。' },
  { path: '/themes', name: 'themes', title: '主题中心', description: '保留可扩展的品牌、颜色和密度配置入口。' },
  { path: '/files', name: 'files', title: '文件', description: '管理本地附件及其业务关联。' },
  { path: '/settings', name: 'settings', title: '设置', description: '管理工作台偏好、连接与个人空间。' },
  { path: '/settings/ai', name: 'settings-ai', title: 'AI 配置', description: '选择后端已登记的第三方模型。' },
]

const moduleComponents = {
  analytics: () => import('@/views/AnalyticsView.vue'),
  inbox: () => import('@/views/InboxView.vue'),
  projects: () => import('@/views/ProjectsView.vue'),
  planner: () => import('@/views/PlannerView.vue'),
  assistant: () => import('@/views/KnowledgeView.vue'),
  knowledge: () => import('@/views/KnowledgeView.vue'),
  retrieval: () => import('@/views/RetrievalView.vue'),
  news: () => import('@/views/InsightsView.vue'),
  automations: () => import('@/views/AutomationsView.vue'),
  operations: () => import('@/views/OperationsView.vue'),
  learning: () => import('@/views/LearningView.vue'),
  investing: () => import('@/views/InvestingView.vue'),
  life: () => import('@/views/LifeView.vue'),
  career: () => import('@/views/CareerView.vue'),
  practice: () => import('@/views/PracticeView.vue'),
  interviews: () => import('@/views/InterviewView.vue'),
  'daily-review': () => import('@/views/DailyReviewView.vue'),
  themes: () => import('@/views/ThemesView.vue'),
  files: () => import('@/views/FilesView.vue'),
  settings: () => import('@/views/SettingsView.vue'),
  'settings-ai': () => import('@/views/AiSettingsView.vue'),
} as const

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { title: '登录' },
    },
    {
      path: '/',
      redirect: DEFAULT_AUTHENTICATED_ROUTE,
    },
    {
      path: '/today',
      name: 'today',
      component: () => import('@/views/TodayDashboardView.vue'),
      meta: { title: '今日' },
    },
    ...moduleRoutes.map((module) => ({
      ...module,
      component: moduleComponents[module.name as keyof typeof moduleComponents],
      meta: { title: module.title, description: module.description },
    })),
    {
      path: '/:pathMatch(.*)*',
      redirect: DEFAULT_AUTHENTICATED_ROUTE,
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  await authStore.initialize()

  if (to.name === 'login') {
    return authStore.isAuthenticated
      ? authenticatedRedirect(to.query.redirect)
      : true
  }

  if (!authStore.isAuthenticated) {
    return {
      name: 'login',
      query: { redirect: to.fullPath },
    }
  }

  return true
})

export default router
