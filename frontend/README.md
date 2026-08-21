# 前端项目

## 启动方式

```bash
npm install
npm run dev
```

当 FastAPI 服务不在默认地址时，将 `.env.example` 复制为 `.env` 后修改 `VITE_API_BASE_URL`。

项目唯一使用的 UI 组件库为 `animal-island-ui`。React 与 CSS 仅用于状态管理、响应式布局和游戏棋盘渲染，未引入第二个 UI 组件库。
