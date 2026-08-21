# 基础测试报告

## 已完成的自动化检查

- 前端生产构建：`npm run build`
- 前端游戏逻辑测试：`npm test`（井字棋胜负/平局、贪吃蛇增长、连连看匹配）
- 后端参数校验测试：`pytest`
- FastAPI 导入检查：`from app.main import app`
- Docker Compose 配置语法检查：`docker compose config --quiet`

## 手工验收清单

1. 使用 Docker Compose 启动 MySQL 与 Redis。
2. 启动 FastAPI 服务，再启动 Vite 前端服务。
3. 打开游戏大厅，设置昵称后分别进入三款游戏。
4. 验证游戏结束后显示结果，并确认 `POST /game-sessions/{public_id}/finish` 请求成功。
5. 刷新对应游戏的排行榜接口与个人游戏历史接口，确认数据已写入。
6. 停止 Redis 后验证成绩仍可保存至 MySQL；重新启动 Redis 后验证下一次排行榜查询可重建缓存。
