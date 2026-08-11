import { createRouter, createWebHistory } from 'vue-router'

import DailyReviewView from '@/views/DailyReviewView.vue'
import AnalyticsView from '@/views/AnalyticsView.vue'
import FilesView from '@/views/FilesView.vue'
import InboxView from '@/views/InboxView.vue'
import InterviewView from '@/views/InterviewView.vue'
import InvestingView from '@/views/InvestingView.vue'
import KnowledgeView from '@/views/KnowledgeView.vue'
import LearningView from '@/views/LearningView.vue'
import LifeView from '@/views/LifeView.vue'
import PlannerView from '@/views/PlannerView.vue'
import PracticeView from '@/views/PracticeView.vue'
import ProjectsView from '@/views/ProjectsView.vue'
import CareerView from '@/views/CareerView.vue'
import SettingsView from '@/views/SettingsView.vue'
import ThemesView from '@/views/ThemesView.vue'
import TodayDashboardView from '@/views/TodayDashboardView.vue'

const moduleRoutes = [
  { path: '/analytics', name: 'analytics', title: '数据大屏', description: '查看任务、专注、项目与复盘的真实趋势。' },
  { path: '/inbox', name: 'inbox', title: '收集箱', description: '所有刚出现、尚未决定去向的信息，先留在这里。' },
  { path: '/projects', name: 'projects', title: '项目', description: '有目标、有阶段、有结束条件的事情。' },
  { path: '/planner', name: 'planner', title: '日历计划', description: '把重要安排放进时间，而不是只留在脑海里。' },
  { path: '/assistant', name: 'assistant', title: 'AI 助手', description: '基于个人资料进行检索、问答与引用核验。' },
  { path: '/knowledge', name: 'knowledge', title: '个人知识库', description: '资料集合、全文检索与带来源问答。' },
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
]

const moduleComponents = {
  analytics: AnalyticsView,
  inbox: InboxView,
  projects: ProjectsView,
  planner: PlannerView,
  assistant: KnowledgeView,
  knowledge: KnowledgeView,
  learning: LearningView,
  investing: InvestingView,
  life: LifeView,
  career: CareerView,
  practice: PracticeView,
  interviews: InterviewView,
  'daily-review': DailyReviewView,
  themes: ThemesView,
  files: FilesView,
  settings: SettingsView,
} as const

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/today',
    },
    {
      path: '/today',
      name: 'today',
      component: TodayDashboardView,
      meta: { title: '今日' },
    },
    ...moduleRoutes.map((module) => ({
      ...module,
      component: moduleComponents[module.name as keyof typeof moduleComponents],
      meta: { title: module.title, description: module.description },
    })),
  ],
  scrollBehavior: () => ({ top: 0 }),
})

export default router
