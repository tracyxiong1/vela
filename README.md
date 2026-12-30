# Vela

Vela 是一个可自托管的中文 Agent 工作台。把任务交给服务器，关掉页面后任务继续执行。用同一工作区从手机或电脑打开任务链接，可以看执行计划、审批联网请求、追踪工具记录、预览和下载 Markdown。

## 先跑一个任务

在 Linux 或 macOS 上使用 pnpm 10.34.5。安装依赖时，pnpm 会根据根目录的 `devEngines.runtime` 为项目准备 Node.js 24.24.0。首次运行无需模型密钥。

```sh
git clone https://github.com/tracyxiong1/vela.git
cd vela
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

打开[工作台](http://127.0.0.1:8000)，在输入框键入 `/分析` 并按回车选中「分析一份数据」。也可点加号，选择「使用技能」中的示例。点「月度数据.csv」预览三个月的收入，关闭预览，点向上箭头提交。这个示例在本机计算。完成后可在报告中核对平均收入 **49,900.00**，再下载 Markdown。

要试联网任务，点「研究一个主题」，选一张样例卡，编辑关键词，提交后点击「允许并执行」。记下任务 URL 并关闭标签页。稍后重新打开同一链接，检查报告里的 DOI 链接。外部服务不可用时任务会显示失败原因，系统不会填入示例结果。

| 模式 | 做什么 | 数据去向 |
| --- | --- | --- |
| 文本整理 | 按规则切句、去重，摘录含行动词的原文 | 仅当前服务器 |
| 数据分析 | 对带表头的 CSV 计算缺失数、最值、均值和合计 | 仅当前服务器 |
| 文献检索 | 用 Crossref 公开元数据整理最多 8 篇文献，附 DOI。只阅读元数据 | 审批后将检索词发送至 Crossref |
| DeepSeek Agent | 模型制定计划，选择工具并写出最终交付物 | 审批后发送任务、附件和已选上下文给模型服务。启用文献检索还允许把模型生成的关键词发给 Crossref |

示例卡只填充可编辑的输入。文本和数据模式在本地运行，上传附件后输入框用作标题。支持点击、拖放或粘贴一个 TXT、MD、CSV 文件，文件为 UTF-8 编码，最多 20 万字节且不超过 5 万字符。文献模式只接收最多 240 字的检索词。选择「自动」时，CSV 附件优先走数据分析，其他输入在已配置模型的工作区请求模型审批，未配置时走文本整理。要确保仅本机运行，请手动选择文本整理或数据分析。

## 使用工作台

- **编辑任务**　输入 `/` 打开快捷操作。电脑端按 Enter 发送、Shift + Enter 换行。手机端按回车换行，点击箭头发送。语音输入需另行点「开始听写」，语音识别由浏览器提供，可能向其服务商发送音频。
- **管理任务**　按 Ctrl / ⌘ + K 搜索项目和历史任务，按 Ctrl / ⌘ + . 切换侧栏。任务菜单支持重命名、收藏、移动和归档。归档保留内容，可以在「恢复任务」中重新打开。分享链接只在能访问同一个工作区的设备上有效。
- **项目与对话**　从侧栏创建项目，或在输入区新建并选中项目。任务完成后可以继续发消息，原有链接仍可定位对应轮次。本地工具每次只处理本轮材料。模型任务可关闭「上下文」，也可在审批页检查项目指令、上一轮任务前 2000 字和报告前 12000 字。审批内容在提交时固定，修改项目不会更改已在等待的请求。
- **交付文件**　点击文件卡片预览内容，在任务右上角查看所有轮次的文件。在「资料库」中可以重新使用已完成的报告和输入材料。「自动化」页用于手动复用工作流程，联网任务仍需逐次审批。
- **幻灯片**　选择主题、页数和材料，本地模式按原文顺序组织可编辑的大纲。点击任务中的「演示文稿.pptx」，用左右方向键翻页，点击「下载 .pptx」。浏览器按选定配色导出 PowerPoint 草稿，较长内容在备注和 Markdown 中保留。缩略图表示主题方向，导出使用 Vela 自身版式。
- **其他创作模板**　网站、移动应用和游戏生成设计方案。视频支持选择画幅、风格和时长并导出分镜。音频生成脚本。当前版本未接入真实视频渲染、网站托管或第三方云盘。Vela 独立运行，未接入 Manus 账号或计费服务。

界面参考与字体、图片来源见[素材说明](ASSETS.md)。本次界面检查见[设计验收](design-qa.md)。

## 本地开发

前端位于 `apps/web`，使用 React 和 Vite。后端位于 `apps/server`，使用 Hono 和 Node.js 内置 SQLite。两端共用 `packages/shared` 中的任务类型和状态。Node.js 直接执行 TypeScript 源码，`pnpm build` 检查类型并构建前端，`pnpm start` 由同一个端口提供工作台和 API。

安装依赖后，在仓库根目录运行 `pnpm dev`。打开 [开发工作台](http://127.0.0.1:5173)，Vite 自动将 API 请求转发到本机后端。后端默认监听 `127.0.0.1:8000`，可用 `HOST` 和 `PORT` 调整。如果已有服务在运行，使用独立数据目录和端口启动开发环境。

```sh
VELA_DATA=work/dev-data PORT=8001 pnpm dev
```

升级旧版工作区时，先停止旧服务并备份整个数据目录。新服务沿用 `vela.sqlite3` 中的 `tasks`、`events`、任务链接和历史事件，启动时添加项目、对话、创作参数和上下文表。新旧版本使用不同的进程锁，请勿让它们同时访问同一个工作区。

## 启用模型

项目已包含 SDK 和运行时。通过部署环境的密钥管理功能设置服务端环境变量 `DEEPSEEK_API_KEY`，重启服务。工作台将显示可用的 DeepSeek Agent。密钥不要放进前端、Git 或任务输入。可用 `DEEPSEEK_BASE_URL` 选择可信的兼容端点，当前 SDK 走流式 Messages 接口。模型调用可能产生费用。

Vela 使用 [DeepSeek Harness TypeScript SDK](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages/sdk/client) 和同版本的运行时，通过标准输入输出上的 JSON-RPC 调用 `deepseek-v4-flash`。每个任务创建独立的 Harness home 和会话。`apps/server/restricted.yml` 关闭了 `sdk-minimal` 的持久 Shell 和文件工具。模型只能提议一个 Vela 工具或跳过工具，服务端核对权限，再把工具结果送回同一会话。要接其他引擎，可替换 `apps/server/src/engine/harness.ts` 中的 `model()`，保持进度事件和最终 Markdown 接口不变。

## 云端部署

使用 Docker Compose。通过部署平台设置至少 24 位随机 ASCII 字符的 `VELA_KEY`，例如用 `openssl rand -hex 32` 在本机生成。它是整个工作区的访问密钥，与模型密钥分开管理。Compose 默认安装 Harness，未设置模型密钥时模型入口禁用。

```sh
docker compose up -d --build
docker compose logs -f vela
```

端口仅映射到服务器的回环地址。个人使用可从客户端运行 `ssh -N -L 8000:127.0.0.1:8000 user@server`，然后打开本机工作台并输入工作区密钥。多设备访问请在前面配置 HTTPS 反向代理，关闭 SSE 缓冲，保留 Authorization 和 X-Vela 请求头，并设置请求限速及大小限制。勿向公网开放无密钥服务。浏览器把访问密钥放在当前标签页的 sessionStorage，退出工作区会清除。

容器以非 root 用户运行，命名卷 `workspace` 持久化 /data。裸机默认数据目录为 ./data，可用 `VELA_DATA` 修改。数据库中包含明文输入、附件、项目指令、对话上下文、事件和报告，需限制目录访问并自行设置备份和保留周期。默认保留全部历史。无密钥的裸机模式仅适合受信任的单用户本机。

## 执行与恢复

- Node.js 服务启动后台队列，SQLite WAL 保存状态和事件。一个数据目录只允许一个服务进程，按创建顺序串行处理，最多 32 个未结束任务。
- 每个任务运行在独立子进程和临时目录中。每次执行上限 4 分钟，中止时结束进程组，已发出的外部请求可能仍会被服务商计费。临时目录与环境变量白名单只提供进程级隔离。当前版本面向可信个人工作区，未实现多租户沙箱、任意网页操作或通用代码执行。
- 关闭浏览器不影响队列。服务重启后，排队任务继续，待审批任务保留，运行中断的任务标为失败，以免自动重复调用。可编辑重提。正常完成后任务目录被回收。
- 同一个工作区的设备可以查看所有任务、授权和中止。报告可能包含未经核实的模型内容或外部链接，请自行核对。

## API

启用密钥时每次请求带 `Authorization: Bearer <VELA_KEY>`。POST 使用 JSON 和 `X-Vela: 1`，浏览器通过带鉴权的 fetch 消费 SSE。

| 方法与路径 | 返回值 |
| --- | --- |
| GET /api/tasks | 任务记录、所属会话、项目、模型可用性和访问方式 |
| POST /api/tasks | 提交任务，返回 id。可提供 projectId 或为已结束的最近一轮指定 parentId |
| POST /api/projects | 使用 name 和可选 instructions 创建项目 |
| POST /api/projects/{id} | 更新项目名和指令 |
| POST /api/tasks/{id}/organize | 更新整个会话的 name、starred、archived 或 projectId，传 null 移出项目 |
| GET /api/tasks/{id} | 状态、全部事件和报告 |
| GET /api/tasks/{id}/events?after=0 | 按序补读后持续推送。重连时传最后收到的 seq |
| POST /api/tasks/{id}/approve | 仅待审批任务可进入队列 |
| POST /api/tasks/{id}/cancel | 取消未结束任务 |
| GET /api/tasks/{id}/download | 下载 Markdown |

本机无密钥模式下可直接提交请求。创作参数 `preset` 与对话选项 `includeContext` 的类型见 [packages/shared/index.ts](packages/shared/index.ts)。

```sh
curl -fsS http://127.0.0.1:8000/api/tasks \
  -H 'Content-Type: application/json' -H 'X-Vela: 1' \
  -d '{"engine":"notes","prompt":"周五前完成初稿。下周安排评审。"}'
```

## 验证

```sh
pnpm build
pnpm test
pnpm test:browser
```

Vitest 启动独立的 HTTP 服务，覆盖旧库读取、项目、追问、审批快照、创作参数、取消、超时、重启恢复、鉴权、SSE 重连和下载。模型测试运行真实 SDK 和 dsh 子进程，使用本地模拟的流式响应，不调用付费模型。

Playwright 默认启动临时工作区，验证桌面与手机尺寸下的任务流程、模板参数、草稿保留、文件预览和 PowerPoint 下载。默认在外部请求审批页中止任务。若没有安装 Chrome，先运行 `pnpm exec playwright install chromium`。如需使用现有测试实例，设置 `VELA_URL`，测试会在该实例中创建任务。

运行 `VELA_LIVE=1 pnpm test:browser` 会把示例检索词发送给 Crossref，关闭原页面后在新的浏览器上下文检查 DOI 链接。截图保存在忽略提交的 `work/` 目录。
