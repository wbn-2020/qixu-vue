# qixu-vue

栖序个人工作台前端。

## 技术栈

- Vue 3
- TypeScript
- Vite
- Vue Router
- Pinia
- Tailwind CSS
- shadcn-vue 风格设计 token
- Lucide Icons

## 本地运行

环境要求：

- Node.js 20+
- npm 10+
- 后端服务默认运行在 `http://127.0.0.1:8080`

安装依赖并启动：

```powershell
npm install
npm run dev
```

默认地址：

```text
http://127.0.0.1:5173/today
```

开发服务器会将 `/api` 请求代理到后端 `http://localhost:8080`。

## 验证

```powershell
npm run build
```

## 当前范围

- 栖序主题 token 和基础 UI 组件
- 登录、鉴权恢复、AppShell、左侧导航和顶部栏
- 今日工作台、总览数据、收集箱、项目任务、日历、番茄专注、每日复盘和正向反馈
- 知识库问答、资料版本/归档/删除治理、AI Provider 设置与用量
- 学习教练、刷题、求职管线、模拟面试风格与 AI 追问、生活和投资研究
- 自动化中心、站内交付、资讯雷达、检索实验台和运维中心
- 主题、壁纸、布局偏好及响应式页面

正式页面设计参考 `C:\AI\qixu\原型图\index.html`，原型仅作为视觉与交互基线，不作为正式运行依赖。

当前前端生产构建通过；真实后端、浏览器 E2E 和部署环境验收最后统一执行。
