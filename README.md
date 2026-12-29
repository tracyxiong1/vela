# Vela

Vela 是一个可自托管的中文 Agent 工作台。把任务交给服务器，关掉页面后任务继续执行。用同一工作区从手机或电脑打开任务链接，可以看执行计划、审批联网请求、追踪工具记录、预览和下载 Markdown。

## 先跑一个任务

需要 Python 3.11、Node.js 22.12+ 和 Linux 或 macOS。以下命令从空目录开始，不需要模型密钥。

```sh
git clone https://github.com/tracyxiong1/vela.git
cd vela
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
(cd web && npm ci && npm run build)
python -m uvicorn vela.app:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

打开 [工作台](http://127.0.0.1:8000)。选择「分析一份数据」，展开示例附件查看三个月的收入，点击向上箭头提交。完成后可在报告中核对平均收入 **49,900.00**，再下载原文件。

要试联网任务，选「调研一个课题」，编辑关键词，提交后点击「允许并执行」。记下任务 URL 并关闭标签页。稍后重新打开同一链接，检查报告里的 DOI 链接。外部服务不可用时任务会显示失败原因，系统不会填入示例结果。

| 模式 | 做什么 | 数据去向 |
| --- | --- | --- |
| 文本整理 | 按规则切句、去重，摘录含行动词的原文 | 仅当前服务器 |
| 数据分析 | 对带表头的 CSV 计算缺失数、最值、均值和合计 | 仅当前服务器 |
| 文献检索 | 用 Crossref 公开元数据整理最多 8 篇文献，附 DOI。只阅读元数据 | 审批后将检索词发送至 Crossref |
| DeepSeek Agent | 模型制定计划，选择工具并写出最终交付物 | 审批后发送任务与附件给模型服务。勾选文献检索还允许把模型生成的关键词发给 Crossref |

示例卡只填充可编辑的输入。前两种模式使用确定性算法，附件存在时输入框作为标题。附件限一个 UTF-8 文本文件，最多 5 万字符。文献模式只接收最多 240 字的检索词。所有模式都生成真实文件。

## 启用模型

在已激活的虚拟环境内安装可选依赖。

```sh
python -m pip install -r requirements-model.txt
```

通过部署环境的密钥管理功能设置服务端环境变量 `DEEPSEEK_API_KEY`，重启服务。工作台将显示可用的 DeepSeek Agent。密钥不要放进前端、Git 或任务输入。可用 `DEEPSEEK_BASE_URL` 选择可信的兼容端点，当前 SDK 走流式 Messages 接口。模型调用可能产生费用。

Vela 使用 [DeepSeek Harness Python SDK](https://github.com/deepseek-ai/deepseek-harness/tree/master/python/sdk) 和同版本的运行时，通过标准输入输出上的 JSON-RPC 调用 `deepseek-v4-flash`。每个任务创建独立的 Harness home 和会话。`vela/restricted.yml` 关闭了 `sdk-minimal` 的持久 Shell 和文件工具。模型只能提议一个 Vela 工具或跳过工具，服务端核对权限，再把工具结果送回同一会话。要接其他引擎，可替换 `vela/engine.py` 中的 `model()`，保持进度事件和最终 Markdown 接口不变。

## 云端部署

使用 Docker Compose。通过部署平台设置至少 24 位随机 ASCII 字符的 `VELA_KEY`，例如用 `openssl rand -hex 32` 在本机生成。它是整个工作区的访问密钥，与模型密钥分开管理。Compose 默认安装 Harness，未设置模型密钥时模型入口禁用。

```sh
docker compose up -d --build
docker compose logs -f vela
```

端口仅映射到服务器的回环地址。个人使用可从客户端运行 `ssh -N -L 8000:127.0.0.1:8000 user@server`，然后打开本机工作台并输入工作区密钥。多设备访问请在前面配置 HTTPS 反向代理，关闭 SSE 缓冲，保留 Authorization 和 X-Vela 请求头，并设置请求限速及大小限制。勿向公网开放无密钥服务。浏览器把访问密钥放在当前标签页的 sessionStorage，退出工作区会清除。

容器以非 root 用户运行，命名卷 `workspace` 持久化 /data。裸机默认数据目录为 ./data，可用 `VELA_DATA` 修改。数据库中包含明文输入、附件、事件和报告，需限制目录访问并自行设置备份和保留周期。默认保留全部历史。无密钥的裸机模式仅适合受信任的单用户本机。

## 执行与恢复

- FastAPI 启动后台队列，SQLite WAL 保存状态和事件。一个数据目录只允许一个服务进程，按创建顺序串行处理，最多 32 个未结束任务。请勿增加 Uvicorn workers。
- 每个任务运行在独立子进程和临时目录中。每次执行上限 4 分钟，中止时结束进程组，已发出的外部请求可能仍会被服务商计费。临时目录与环境变量白名单只提供进程级隔离。当前版本面向可信个人工作区，未实现多租户沙箱、任意网页操作或通用代码执行。
- 关闭浏览器不影响队列。服务重启后，排队任务继续，待审批任务保留，运行中断的任务标为失败，以免自动重复调用。可编辑重提。正常完成后任务目录被回收。
- 同一个工作区的设备可以查看所有任务、授权和中止。报告可能包含未经核实的模型内容或外部链接，请自行核对。

## API

以 `/api/tasks` 为前缀。启用密钥时每次请求带 `Authorization: Bearer <VELA_KEY>`。POST 使用 JSON 和 `X-Vela: 1`，浏览器通过带鉴权的 fetch 消费 SSE。

| 方法与路径 | 返回值 |
| --- | --- |
| GET /api/tasks | 列表和模型可用性 |
| POST /api/tasks | 提交任务，返回 id |
| GET /api/tasks/{id} | 状态、全部事件和报告 |
| GET /api/tasks/{id}/events?after=0 | 按序补读后持续推送。重连时传最后收到的 seq |
| POST /api/tasks/{id}/approve | 仅待审批任务可进入队列 |
| POST /api/tasks/{id}/cancel | 取消未结束任务 |
| GET /api/tasks/{id}/download | 下载 Markdown |

本机无密钥模式下可直接提交请求。

```sh
curl -fsS http://127.0.0.1:8000/api/tasks \
  -H 'Content-Type: application/json' -H 'X-Vela: 1' \
  -d '{"engine":"notes","prompt":"周五前完成初稿。下周安排评审。"}'
```

## 验证

```sh
python -m pip install -r requirements-dev.txt
ruff check vela tests
ruff format --check vela tests
python -m pytest -q
(cd web && npm ci && npm run build)
```

模型集成测试启动真实 SDK 和 dsh 子进程，使用本地流式响应夹具，不调用付费模型。浏览器测试优先使用已安装的 google-chrome，缺少时先运行 `python -m playwright install chromium`。在单独终端启动干净、无密钥的测试实例。

```sh
VELA_DATA=work/test-data python -m uvicorn vela.app:app --port 18761 --no-proxy-headers
```

运行 `python tests/browser.py` 验证桌面与手机尺寸下的提交、重载、取消、报告和下载。使用 `VELA_LIVE=1 python tests/browser.py` 额外访问 Crossref，并在关闭原页面后通过独立浏览器上下文检查 DOI。截图保存在忽略提交的 work/ 目录。
