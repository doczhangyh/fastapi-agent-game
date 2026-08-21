# Animal Arcade 小游戏网站

Animal Arcade 是一个全栈课程作业示例，包含井字棋、贪吃蛇和连连看三款浏览器小游戏。前端使用 React 与 Animal Island UI，后端使用 FastAPI，MySQL 负责持久化数据，Redis 用于游戏会话和排行榜缓存。

## 快速启动

1. 在项目根目录执行 `docker compose up -d mysql redis`，启动 MySQL 与 Redis。
2. 按照 [前端说明](frontend/README.md) 启动 React 应用。
3. 按照 [后端说明](backend/README.md) 配置并启动 FastAPI 服务。

数据库脚本位于 `sql/`，详细的需求、数据库与测试文档位于 `docs/`。

Animal Island UI 的署名和非商业许可证说明见 [第三方声明](docs/THIRD_PARTY_NOTICES.md)。
