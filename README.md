# Multi-Agent Observability（TaskX 改造版）

> Fork 自 [disler/claude-code-hooks-multi-agent-observability](https://github.com/disler/claude-code-hooks-multi-agent-observability)，在此基础上做了多来源采集与产品化 UI 改造。

这是一个面向多 Agent 场景的可观测面板：统一展示 **Claude Hook 事件**、**Codex 本地会话事件**，并支持 **Paseo 会话识别与标题映射**。

---

## 核心能力

- **多来源接入**
  - Claude：通过 `.claude/hooks/send_event.py` 主动上报 `POST /events`
  - Codex：服务端内置 ingestor，自动轮询 `~/.codex/sessions/**/rollout-*.jsonl`
  - Paseo：自动识别 `source_app=paseo`，并读取 `~/.paseo/agents/**/*.json` 标题
- **三种视图**
  - 控制台：工作区 → 会话 → 任务卡（按 run）
  - 时间线：高密度事件流 + 筛选 + 脉冲图
  - 像素看板：活跃会话（15m）状态展示
- **任务导向展示**
  - 任务状态：运行中 / 已完成 / 用户停止
  - 未读红点：只在“任务从进行中进入非运行状态”时计数
  - 任务卡双色：用户输入（蓝）/ 模型回复（绿），各最多三行
- **会话标题增强**
  - Codex：从 `~/.codex/session_index.jsonl` 读取 `thread_name`
  - Paseo：从 `~/.paseo/agents/**/*.json` 读取 `title`

---

## 架构

```text
Claude Hooks / Codex Rollout Logs
        │
        ▼
Bun Server (apps/server)
  ├─ HTTP: /events
  ├─ WS:   /stream
  ├─ DB:   SQLite(events.db)
  └─ Codex Ingestor + Session Title Enrichment
        │
        ▼
Vue Client (apps/client)
  ├─ 控制台视图
  ├─ 时间线视图
  └─ 像素看板
```

---

## 快速启动

### 1) 安装依赖

```bash
cd apps/server && bun install
cd ../client && bun install
cd ../..
```

### 2) 一键启动

```bash
./scripts/start-system.sh
```

启动后访问：

- Client: `http://localhost:5173`
- Server: `http://localhost:4000`
- WebSocket: `ws://localhost:4000/stream`

停止：

```bash
./scripts/reset-system.sh
```

---

## 数据接入方式

### A. Claude Hook（主动上报）

将仓库内 `.claude/` 拷贝到你的项目根目录，并在 `.claude/settings.json` 配置 hook 命令，把事件发到本服务 `POST /events`。

关键脚本：

- `.claude/hooks/send_event.py`
- `.claude/hooks/pre_tool_use.py`
- `.claude/hooks/post_tool_use.py`
- `.claude/hooks/user_prompt_submit.py`
- `.claude/hooks/stop.py`

### B. Codex（服务端内置采集）

无需额外 bridge，服务端默认自动采集：

- 日志来源：`~/.codex/sessions/**/rollout-*.jsonl`
- 标题来源：`~/.codex/session_index.jsonl`

可选环境变量：

```bash
CODEX_SESSIONS_DIR=/path/to/.codex/sessions
CODEX_SESSION_INDEX=/path/to/session_index.jsonl
CODEX_BRIDGE_TAIL_LINES=300
CODEX_BRIDGE_POLL_INTERVAL=1
```

### C. Paseo（来源识别 + 标题映射）

- 当 Codex rollout 中 `session_meta.payload.originator` 为 `paseo` 时，事件会被标注为 `source_app=paseo`
- Paseo 标题读取目录：`~/.paseo/agents/**/*.json`

可选环境变量：

```bash
PASEO_AGENTS_DIR=/path/to/.paseo/agents
```

> 兼容脚本 `scripts/codex-bridge.py` 仍保留，仅用于调试/兼容；默认不随 `start-system.sh` 启动。  
> 如需启用：`ENABLE_CODEX_BRIDGE=1 ./scripts/start-system.sh`

---

## 主要脚本

- `./scripts/start-system.sh`：启动 server + client
- `./scripts/reset-system.sh`：停止进程、可选清理数据库
- `./scripts/test-system.sh`：基础联通性测试
- `./scripts/backfill-codex-workspace.py`：历史数据补工作区信息
- `./scripts/codex-bridge.py`：旧版外部 bridge

---

## 开发命令

```bash
# server
cd apps/server
bun run dev
bun run typecheck

# client
cd apps/client
bun run dev
bun run build
```

---

## 常见问题

### 1) 为什么看不到 Codex 事件？

- 确认 `~/.codex/sessions` 下存在 `rollout-*.jsonl`
- 确认 server 已启动（`apps/server`）

### 2) 为什么会话标题不对？

- Codex 标题来自 `~/.codex/session_index.jsonl`
- Paseo 标题来自 `~/.paseo/agents/**/*.json`
- 标题缓存有短 TTL（几秒），稍等会自动刷新

### 3) “归档线程”数据还在吗？

- 归档不是删除，通常仍会保留本地索引与归档文件（例如 `~/.codex/archived_sessions`）

---

## 目录结构（核心）

```text
apps/
  server/
    src/index.ts
    src/codexIngestor.ts
    src/sessionThreadNames.ts
    src/db.ts
  client/
    src/App.vue
    src/components/PixelBoard.vue
    src/components/SettingsPanel.vue
    src/components/StatusOverview.vue
.claude/
scripts/
```

---

## 致谢

- 原始项目：`disler/claude-code-hooks-multi-agent-observability`
- 本仓库聚焦于：多来源接入、任务化控制台、可观测体验优化
