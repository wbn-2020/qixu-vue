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
- AppShell、左侧导航和顶部栏
- 今日工作台首页
- 番茄专注、任务进度和正向反馈交互
- 项目、知识库、AI、学习、求职、生活、投资、复盘和主题等模块路由占位

正式页面设计参考 `C:\AI\qixu\原型图\index.html`，原型仅作为视觉与交互基线，不作为正式运行依赖。
