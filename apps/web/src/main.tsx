import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Activity,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Clock3,
  Download,
  FileText,
  FolderOpen,
  Globe2,
  LoaderCircle,
  LockKeyhole,
  Menu,
  PanelLeft,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";
import { Horizon, Sketch } from "./Art";
import {
  Detail,
  Index,
  Mode,
  Status,
  modes,
  statuses,
  request,
  post,
  download,
  ended,
  watch,
} from "./api";
import "./style.css";

const examples: {
  mode: Mode;
  title: string;
  subtitle: string;
  prompt: string;
  material?: string;
}[] = [
  {
    mode: "papers",
    title: "调研一个课题",
    subtitle: "检索论文，附上 DOI 来源",
    prompt: "Retrieval augmented generation for large language models",
  },
  {
    mode: "csv",
    title: "分析一份数据",
    subtitle: "统计 CSV 的关键指标",
    prompt: "统计各月的收入与订单量",
    material: "月份,收入,订单量\n1月,42000,280\n2月,49500,330\n3月,58200,388",
  },
  {
    mode: "notes",
    title: "整理会议纪要",
    subtitle: "从原文中提取待办事项",
    prompt: "整理产品周会的行动项",
    material:
      "新版首页已通过评审。\n小林负责周三前完成埋点。\n下周安排五位用户参与访谈。\n小周跟进灰度反馈，周五同步。",
  },
];
const hints = {
  notes: "粘贴会议记录或笔记，提取行动项与原文摘录…",
  csv: "粘贴带表头的 CSV，或附加文件后填写任务标题…",
  papers: "输入要检索的课题，建议使用英文关键词…",
  model: "描述你的目标、要求和期望的交付物…",
};
const labels = {
  notes: "本地规则 · 无需模型",
  csv: "本地统计 · 无需模型",
  papers: "Crossref · 需授权联网",
  model: "DeepSeek V4 Flash · 需授权",
};
const fmt = (t: number) =>
  new Date(t * 1000).toLocaleTimeString("zh-CN", { hour12: false });
const getId = () =>
  /^#[0-9a-f]{32}$/.test(location.hash) ? location.hash.slice(1) : "";
const errorText = (e: unknown) => (e instanceof Error ? e.message : "操作失败");
function Badge({ status }: { status: Status }) {
  return (
    <span className={"badge " + status}>
      <i />
      {statuses[status]}
    </span>
  );
}

function Composer({
  model,
  submit,
  seed,
}: {
  model: boolean;
  submit: (id: string) => void;
  seed?: Detail;
}) {
  const [mode, change] = useState<Mode>(
    seed?.engine || (model ? "model" : "notes"),
  );
  const [prompt, write] = useState(seed?.prompt || "");
  const [material, attach] = useState(seed?.material || "");
  const [filename, name] = useState("已附材料");
  const [search, allow] = useState(!!seed?.search);
  const [error, report] = useState("");
  const [sending, busy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  function example(i: number) {
    const e = examples[i];
    change(e.mode);
    write(e.prompt);
    attach(e.material || "");
    name(i === 1 ? "月度数据.csv" : "产品周会.txt");
    report("");
    input.current?.focus();
  }
  async function send() {
    if (sending || !prompt.trim()) return;
    busy(true);
    report("");
    try {
      const job = await post("", {
        engine: mode,
        prompt,
        material,
        search: mode === "model" && search,
      });
      submit(job.id);
    } catch (e) {
      report(errorText(e));
    } finally {
      busy(false);
    }
  }
  async function file(f?: File) {
    if (!f) return;
    if (f.size > 200000 || !/[.](txt|md|csv)$/i.test(f.name))
      return report("请选择不超过 20 万字节的 TXT、MD 或 CSV。");
    const body = await f.text();
    if (body.length > 50000 || !body.trim())
      return report("附件需有内容，且不超过 5 万字符。");
    attach(body);
    name(f.name);
    report("");
    if (mode !== "model")
      change(f.name.toLowerCase().endsWith(".csv") ? "csv" : "notes");
    if (!prompt) write(f.name);
  }
  return (
    <div className="home">
      <div className="hero">
        <Horizon />
        <div className="intro">
          <h1>今天，想完成什么？</h1>
          <p>交给 Vela，随时回来查看进度和成果。</p>
        </div>
      </div>
      <section className="composer">
        <textarea
          ref={input}
          aria-label="任务内容"
          placeholder={hints[mode]}
          value={prompt}
          maxLength={8000}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") send();
          }}
        />
        {material && (
          <details className="attachment">
            <summary>
              <Paperclip />
              {filename}
              <button aria-label="移除附件" onClick={() => attach("")}>
                <X />
              </button>
            </summary>
            <pre>{material}</pre>
          </details>
        )}
        <div className="tools">
          <input
            type="file"
            hidden
            accept=".csv,.txt,.md"
            ref={upload}
            onChange={(e) => {
              file(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            className="icon clip"
            aria-label="附加文件"
            title="附加 TXT、Markdown 或 CSV 文件"
            disabled={mode === "papers"}
            onClick={() => upload.current?.click()}
          >
            <Paperclip />
          </button>
          <label className="mode">
            <select
              aria-label="任务模式"
              value={mode}
              onChange={(e) => {
                const next = e.target.value as Mode;
                change(next);
                report("");
              }}
            >
              {(Object.keys(modes) as Mode[]).map((m) => (
                <option
                  key={m}
                  disabled={
                    (m === "model" && !model) || (m === "papers" && !!material)
                  }
                  value={m}
                >
                  {modes[m]}
                  {m === "model" && !model ? "（未配置）" : ""}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          {mode === "model" && (
            <label className="check">
              <input
                type="checkbox"
                checked={search}
                onChange={(e) => allow(e.target.checked)}
              />
              文献检索
            </label>
          )}
          <button
            className="send"
            disabled={!prompt.trim() || sending}
            onClick={send}
            aria-label="提交任务"
            title="提交任务 (⌘ / Ctrl + Enter)"
          >
            {sending ? (
              <LoaderCircle className="spin" />
            ) : (
              <ArrowUp size={22} />
            )}
          </button>
        </div>
      </section>
      <div className="hint">
        <ShieldCheck />
        {labels[mode]}
        <span>⌘ / Ctrl + Enter 提交</span>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="subhead">
        <h3>从示例开始</h3>
        <small>可编辑后再提交</small>
      </div>
      <div className="examples">
        {examples.map((e, i) => (
          <button key={i} onClick={() => example(i)}>
            <div className={"art art" + i}>
              <Sketch index={i} />
              <ArrowUpRight />
            </div>
            <div className="caption">
              <strong>{e.title}</strong>
              <span>{e.subtitle}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TaskView({
  id,
  reuse,
  refresh,
}: {
  id: string;
  reuse: (j: Detail) => void;
  refresh: () => void;
}) {
  const [job, set] = useState<Detail>();
  const [offline, disconnected] = useState(false);
  const [error, report] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    watch(
      id,
      controller.signal,
      (j) => {
        set(j);
        if (ended(j.status)) refresh();
      },
      disconnected,
    );
    return () => controller.abort();
  }, [id]);
  async function act(action: string) {
    setPending(true);
    report("");
    try {
      await post("/" + id + "/" + action);
      refresh();
    } catch (e) {
      report(errorText(e));
    } finally {
      setPending(false);
    }
  }
  if (!job)
    return (
      <div className="empty">
        {offline ? "未能载入任务，正在重连…" : "正在打开任务…"}
      </div>
    );
  const plan = job.events.filter((e) => e.kind === "plan").at(-1);
  const waiting = job.status === "waiting";
  return (
    <div className="task">
      <div className="eyebrow">
        <Badge status={job.status} /> {modes[job.engine]} ·{" "}
        {new Date(job.created * 1000).toLocaleString("zh-CN")}
      </div>
      <h2>{job.prompt}</h2>
      {job.material && (
        <details className="source">
          <summary>查看输入材料</summary>
          <pre>{job.material}</pre>
        </details>
      )}
      {offline && (
        <p className="warn">连接已断开，正在重新连接。任务仍在服务端执行。</p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="columns">
        <aside className="timeline">
          <h3>
            <Activity />
            执行计划
          </h3>
          <ol>
            {plan?.text.split(" → ").map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <h3>
            <Clock3 />
            执行记录
          </h3>
          <div aria-live="polite">
            {job.events
              .filter((e) => e.kind !== "plan")
              .map((e) => (
                <div className={"event " + e.kind} key={e.seq}>
                  <time>{fmt(e.at)}</time>
                  {e.text}
                </div>
              ))}
          </div>
          {!ended(job.status) && (
            <button
              className="secondary stop"
              disabled={pending}
              onClick={() => act("cancel")}
            >
              <Square />
              中止任务
            </button>
          )}
          {ended(job.status) && (
            <button className="secondary" onClick={() => reuse(job)}>
              编辑并重新提交
            </button>
          )}
        </aside>
        <section className="paper">
          {waiting ? (
            <div className="decision">
              <ShieldCheck />
              <h2>允许这次外部请求？</h2>
              <p>
                {job.engine === "model"
                  ? "任务和附件将发给配置的 DeepSeek 服务，可能产生费用。" +
                    (job.search
                      ? "模型还可将生成的查询词发送至 Crossref。"
                      : "")
                  : "将上方关键词发给 Crossref，检索公开论文的标题、作者和 DOI。"}
              </p>
              <button
                className="primary"
                disabled={pending}
                onClick={() => act("approve")}
              >
                <Check />
                允许并执行
              </button>
            </div>
          ) : job.report ? (
            <>
              <div className="paperhead">
                <FileText />
                交付物
                <button
                  className="secondary"
                  onClick={() =>
                    download(id).catch((e) => report(errorText(e)))
                  }
                >
                  <Download />
                  下载 Markdown
                </button>
              </div>
              <article>
                <Markdown
                  remarkPlugins={[remarkGfm]}
                  skipHtml
                  components={{
                    img: () => null,
                    a: ({ href, children }) =>
                      href?.startsWith("https://") ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {children}
                        </a>
                      ) : (
                        <>{children}</>
                      ),
                  }}
                >
                  {job.report}
                </Markdown>
              </article>
            </>
          ) : (
            <div className="decision">
              {ended(job.status) ? (
                <FolderOpen />
              ) : (
                <LoaderCircle className="spin" />
              )}
              <h2>
                {ended(job.status) ? statuses[job.status] : "正在后台处理"}
              </h2>
              <p>
                {ended(job.status)
                  ? job.events.at(-1)?.text
                  : "你可以关闭此页面，稍后从最近任务中查看结果。"}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function App() {
  const [data, set] = useState<Index>();
  const [id, select] = useState(getId());
  const [locked, lock] = useState(false);
  const [offline, disconnected] = useState(false);
  const [filter, find] = useState("");
  const [seed, edit] = useState<Detail>();
  const [draft, reset] = useState(0);
  const [drawer, toggle] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
  async function refresh() {
    try {
      set(await (await request()).json());
      lock(false);
      disconnected(false);
    } catch {
      disconnected(true);
    }
  }
  useEffect(() => {
    const navigate = () => {
      select(getId());
      toggle(false);
      window.scrollTo(0, 0);
    };
    const logout = () => {
      lock(true);
      set(undefined);
    };
    window.addEventListener("hashchange", navigate);
    window.addEventListener("locked", logout);
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 4500);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("locked", logout);
    };
  }, []);
  function create(job?: Detail) {
    edit(job);
    reset((d) => d + 1);
    location.hash = "";
    toggle(false);
  }
  if (locked)
    return (
      <form
        className="login"
        onSubmit={(e) => {
          e.preventDefault();
          sessionStorage.setItem(
            "vela-key",
            String(new FormData(e.currentTarget).get("key")),
          );
          refresh();
        }}
      >
        <img src="/sail.svg" width="48" />
        <h2>进入 Vela 工作区</h2>
        <input
          required
          type="password"
          name="key"
          placeholder="工作区访问密钥"
        />
        <button className="primary">连接工作区</button>
        {sessionStorage.getItem("vela-key") && (
          <p className="error">请检查访问密钥</p>
        )}
      </form>
    );
  const jobs =
    data?.tasks.filter((j) =>
      j.prompt.toLowerCase().includes(filter.toLowerCase()),
    ) || [];
  return (
    <div className={drawer ? "app open" : "app"}>
      <button
        className="veil"
        aria-label="关闭菜单"
        onClick={() => toggle(false)}
      />
      <nav>
        <div className="logo">
          <img src="/sail.svg" alt="" />
          Vela
          <button
            className="icon"
            aria-label="切换侧栏"
            onClick={() => toggle(!drawer)}
          >
            <PanelLeft />
          </button>
        </div>
        <button className="primary new" onClick={() => create()}>
          <Plus />
          新建任务
        </button>
        <label className="search">
          <Search />
          <input
            aria-label="搜索任务"
            placeholder="搜索任务"
            value={filter}
            onChange={(e) => find(e.target.value)}
          />
        </label>
        <div className="recent">最近任务</div>
        <div className="history">
          {jobs.map((j) => (
            <a
              key={j.id}
              href={"#" + j.id}
              className={id === j.id ? "active" : ""}
              onClick={() => toggle(false)}
            >
              {j.status === "done" ? (
                <CircleCheck />
              ) : (
                <i className={j.status} />
              )}
              <span>{j.prompt}</span>
            </a>
          ))}
          {!jobs.length && (
            <div className="blank">
              {filter ? "没有匹配的任务" : "新任务会显示在这里"}
            </div>
          )}
        </div>
        <button className="help" onClick={() => help.current?.showModal()}>
          <CircleHelp />
          使用指南
        </button>
        <div className="account">
          <div className="avatar">V</div>
          <div>
            个人工作区<small>{data?.private ? "密钥保护" : "本机访问"}</small>
          </div>
          {data?.private && (
            <button
              className="icon"
              aria-label="退出工作区"
              onClick={() => {
                sessionStorage.removeItem("vela-key");
                location.reload();
              }}
            >
              <LockKeyhole />
            </button>
          )}
        </div>
      </nav>
      <main>
        <header>
          <button
            className="icon"
            aria-label="打开菜单"
            onClick={() => toggle(!drawer)}
          >
            <Menu />
          </button>
          <span>工作台</span>
          <b>/</b>
          {id ? "任务详情" : "新建任务"}
          <div className="connection">
            <i className={offline ? "failed" : data ? "done" : "waiting"} />
            {offline ? "正在重连" : data ? "服务在线" : "连接中"}
          </div>
        </header>
        {data ? (
          id ? (
            <TaskView key={id} id={id} reuse={create} refresh={refresh} />
          ) : (
            <Composer
              key={draft}
              model={data.model}
              seed={seed}
              submit={(task) => {
                location.hash = task;
                edit(undefined);
                refresh();
              }}
            />
          )
        ) : (
          <div className="empty">
            {offline ? "无法连接服务，正在重试…" : "连接工作区…"}
          </div>
        )}
      </main>
      <dialog ref={help}>
        <button
          className="icon close"
          aria-label="关闭"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2>使用指南</h2>
        <h3>
          <FileText />
          文本与数据
        </h3>
        <p>
          文本整理按规则摘录行动项，数据分析统计 CSV
          数值列。可直接粘贴原文，或上传 TXT、MD、CSV
          并填写标题。这两种模式不调用模型。
        </p>
        <h3>
          <Globe2 />
          文献检索
        </h3>
        <p>
          授权后发送检索词到 Crossref，按被引次数整理结果。文献速览基于元数据。
        </p>
        <h3>
          <BookOpen />
          DeepSeek Agent
        </h3>
        <p>
          {data?.model
            ? "已启用模型。每个任务需单独授权。"
            : "未启用。服务端需安装 Harness SDK 并配置 DEEPSEEK_API_KEY。"}{" "}
          所有任务由服务端执行，关闭页面也能继续。
        </p>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
