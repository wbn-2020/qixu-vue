import { createRouter, createWebHistory } from 'vue-router'

import TodayView from '@/views/TodayView.vue'
import ModulePlaceholderView from '@/views/ModulePlaceholderView.vue'

const moduleRoutes = [
  { path: '/analytics', name: 'analytics', title: '数据大屏', description: '把工作、学习、知识与生活状态放在同一张趋势图上观察。' },
  { path: '/inbox', name: 'inbox', title: '收集箱', description: '所有刚出现、尚未决定去向的信息，先留在这里。' },
  { path: '/projects', name: 'projects', title: '项目', description: '有目标、有阶段、有结束条件的事情。' },
  { path: '/planner', name: 'planner', title: '日历计划', description: '把重要安排放进时间，而不是只留在脑海里。' },
  { path: '/ai', name: 'ai', title: 'AI 助手', description: '结合项目、日历与知识库提供上下文辅助。' },
  { path: '/knowledge', name: 'knowledge', title: '知识库 RAG', description: '导入资料、建立索引并进行带来源的问答。' },
  { path: '/library', name: 'library', title: '资料库', description: '不只存文件，也记录它为什么重要。' },
  { path: '/insights', name: 'insights', title: '资讯雷达', description: '从外部信息流中留下真正影响判断的信号。' },
  { path: '/learning', name: 'learning', title: '学习', description: '主题、资料、笔记与阶段性产出。' },
  { path: '/investing', name: 'investing', title: '投资', description: '记录研究依据、待验证假设与复盘。' },
  { path: '/life', name: 'life', title: '生活', description: '习惯、健康、家庭事务和日常记录。' },
  { path: '/career', name: 'career', title: '求职中心', description: '岗位、简历版本、投递进度和跟进事项。' },
  { path: '/practice', name: 'practice', title: '刷题训练', description: '题库计划、错题回顾和知识点掌握度。' },
  { path: '/interview', name: 'interview', title: '模拟面试', description: '选择面试官风格，进行项目和技术追问。' },
  { path: '/daily-review', name: 'daily-review', title: '每日复盘', description: '记录产出、卡点、精力和明日重点。' },
  { path: '/automation', name: 'automation', title: '自动化', description: '让收集、整理、提醒和周报形成稳定流程。' },
  { path: '/themes', name: 'themes', title: '主题中心', description: '保留可扩展的品牌、颜色和密度配置入口。' },
  { path: '/review', name: 'review', title: '复盘', description: '从完成了什么，回到下一步做什么。' },
  { path: '/settings', name: 'settings', title: '设置', description: '管理工作台偏好、连接与个人空间。' },
]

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
      component: TodayView,
      meta: { title: '今日' },
    },
    ...moduleRoutes.map((module) => ({
      ...module,
      component: ModulePlaceholderView,
      meta: { title: module.title, description: module.description },
    })),
  ],
  scrollBehavior: () => ({ top: 0 }),
})

export default router
