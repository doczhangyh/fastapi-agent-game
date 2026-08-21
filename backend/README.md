# Animal Arcade FastAPI 后端

该服务负责持久化用户、游戏会话与成绩。MySQL 是最终可信的数据源；Redis 只缓存活跃游戏会话和排行榜结果，因此 Redis 不可用时不会阻止已完成成绩写入 MySQL。

## 环境要求

- Python 3.11+
- MySQL 8.0+
- Redis 7+

## 安装与启动

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows PowerShell
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

macOS/Linux 请使用 `source .venv/bin/activate` 激活虚拟环境。然后在项目根目录启动依赖服务：

```bash
docker compose up -d mysql redis
```

Docker 中的 MySQL 容器仅在首次创建数据卷时执行 `../sql/001_schema.sql`、`002_indexes.sql` 与 `003_seed_games.sql`。如需主动重置本地数据，请先停止容器、删除指定数据卷，再重新启动。

交互式 OpenAPI 文档地址：`http://localhost:8000/docs`。

## 环境变量

| 变量 | 是否必填 | 示例 | 说明 |
| --- | --- | --- | --- |
| `DATABASE_URL` | 是 | `mysql+pymysql://arcade:password@localhost:3306/animal_arcade?charset=utf8mb4` | MySQL 连接字符串 |
| `REDIS_URL` | 是 | `redis://localhost:6379/0` | Redis 连接字符串 |
| `CORS_ORIGINS` | 是 | `http://localhost:5173` | 允许访问的前端地址，多个地址使用英文逗号分隔 |
| `APP_NAME` | 否 | `Animal Arcade API` | OpenAPI 服务名称 |
| `ENVIRONMENT` | 否 | `development` | 运行环境标识 |
| `LOG_LEVEL` | 否 | `INFO` | 标准日志级别 |

不要提交真实的 `.env` 文件；应以 `.env.example` 作为公开配置模板。

## 统一返回格式

所有成功的业务接口均使用以下统一结构：

```json
{ "code": 0, "message": "success", "data": {} }
```

## 接口说明

| 方法 | 路径 | 请求体 / 查询参数 | 功能 |
| --- | --- | --- | --- |
| `POST` | `/api/v1/users/guest` | `{ "nickname": "岛民小葵" }` | 按昵称创建或复用游客用户 |
| `POST` | `/api/v1/game-sessions` | `{ "user_id": 1, "game_code": "snake" }` | 创建一个活跃游戏会话 |
| `GET` | `/api/v1/game-sessions/{public_id}` | — | 查询游戏会话状态 |
| `POST` | `/api/v1/game-sessions/{public_id}/finish` | 分数、结果、时长、附加信息 | 在一个事务内结束会话并保存成绩 |
| `GET` | `/api/v1/leaderboards/{game_code}` | `?limit=20` | 查询缓存排行榜 |
| `GET` | `/api/v1/users/{user_id}/game-history` | `?limit=20&offset=0` | 分页查询个人游戏历史 |
| `GET` | `/api/v1/health` | — | 检查 MySQL 与 Redis 连通性 |

允许的 `game_code` 为 `tic_tac_toe`、`snake`、`link_link`。`result` 必须是 `win`、`loss`、`draw`、`finished`、`timeout` 之一。

### 调用示例：完成一局贪吃蛇

```bash
# 1. 创建玩家
curl -X POST http://localhost:8000/api/v1/users/guest \
  -H "Content-Type: application/json" \
  -d '{"nickname":"岛民小葵"}'

# 2. 使用返回的 data.id 创建会话
curl -X POST http://localhost:8000/api/v1/game-sessions \
  -H "Content-Type: application/json" \
  -d '{"user_id":1,"game_code":"snake"}'

# 3. 使用返回的 public_id 结束游戏
curl -X POST http://localhost:8000/api/v1/game-sessions/<public_id>/finish \
  -H "Content-Type: application/json" \
  -d '{"score":420,"result":"finished","duration_seconds":58,"details":{"foods":42}}'
```

成功结束游戏时，响应示例如下：

```json
{
  "code": 0,
  "message": "success",
  "data": { "public_id": "1f11ef8f-4fe5-4bdd-aa9e-7737d74d7fa2", "status": "finished", "score": 420 }
}
```

## 错误码

| 错误码 | HTTP 状态 | 含义 |
| --- | --- | --- |
| `1000` | 400 类 | 通用请求错误 |
| `1001` | 422 | 请求参数或请求体校验失败 |
| `1003` | 409 | 会话已结束或发生重复提交 |
| `1004` | 404 | 用户、游戏或会话不存在 |
| `2000` | 500 | 未预期的服务端错误，详情请查看服务日志 |
| `2001` | 503 | 健康检查发现 MySQL 依赖不可用 |

## 稳定性与缓存机制

- Pydantic 会在访问数据库前校验请求长度、枚举值、分数范围和时长范围。
- 每个请求都会记录方法、路径、响应状态和耗时。
- `finish` 接口在一个 MySQL 事务中更新会话状态并插入成绩。
- 活跃会话在 Redis 中保存 30 分钟。
- 排行榜缓存 5 分钟；成绩成功写入 MySQL 后，只使对应游戏的排行榜缓存失效。
- Redis 出现故障时，接口会回退到 MySQL 构建排行榜并记录日志。

## 测试

```bash
pytest
```

如需进行完整联调，请先启动 MySQL 与 Redis，再按上面的 curl 流程调用接口，最后检查 `GET /api/v1/leaderboards/snake` 的返回结果。
