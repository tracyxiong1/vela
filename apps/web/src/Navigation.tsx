import { useEffect, useState, type ReactNode } from "react";
import {
  Archive,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Ellipsis,
  Folder,
  FolderInput,
  FolderPlus,
  HandHeart,
  LibraryBig,
  ListTodo,
  Menu,
  Monitor,
  PanelLeft,
  PanelRight,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  SquarePen,
  Star,
  Workflow,
  MonitorSmartphone,
  CloudOff,
  ArchiveRestore,
  Combine,
  Keyboard,
} from "lucide-react";
import { IconChristmasTreeFilled } from "@tabler/icons-react";
import { modes } from "./api";
import { Asset, Popup, WindowCode, TaskIcon, Wordmark } from "./ui";
import { pages, useWorkspace, type Thread, type Agent } from "./workspace";

export function TaskActions({
  thread,
  trigger = <Ellipsis />,
  buttonClass = "icon row-menu",
  placement = "bottom-end",
}: {
  thread: Thread;
  trigger?: ReactNode;
  buttonClass?: string;
  placement?: "bottom-end" | "right-start";
}) {
  const { modal, change } = useWorkspace();
  return (
    <Popup
      label="任务菜单"
      placement={placement}
      buttonClass={buttonClass}
      trigger={trigger}
    >
      <button onClick={() => modal({ kind: "share", thread })}>
        <Share2 />
        分享
      </button>
      <button onClick={() => modal({ kind: "rename", thread })}>
        <Pencil />
        重命名
      </button>
      <button onClick={() => change(thread.id, { starred: !thread.starred })}>
        <Star />
        {thread.starred ? "取消收藏" : "添加到收藏夹"}
      </button>
      <a href={"#" + thread.id} target="_blank" rel="noopener">
        <ArrowUpRight />
        在新标签页打开
      </a>
      <button onClick={() => modal({ kind: "move", thread })}>
        <FolderInput />
        移动到项目
        <ChevronRight className="end" />
      </button>
      {thread.projectId && (
        <button onClick={() => change(thread.id, { projectId: null })}>
          <Folder />
          移出项目
        </button>
      )}
      <hr />
      <button onClick={() => change(thread.id, { archived: !thread.archived })}>
        <Archive />
        {thread.archived ? "取消归档" : "归档任务"}
      </button>
    </Popup>
  );
}

function TaskLink({ thread }: { thread: Thread }) {
  const { current, closeNav } = useWorkspace();
  const active = thread.threadId === current?.threadId;
  return (
    <div className={"nav-line task-link" + (active ? " current" : "")}>
      <a
        aria-current={active ? "page" : undefined}
        href={"#" + thread.id}
        title={thread.title}
        onClick={closeNav}
      >
        {thread.status !== "done" && (
          <TaskIcon engine={thread.engine} status={thread.status} />
        )}
        <span className="truncate">{thread.title}</span>
        {thread.starred && <Star className="pinned" fill="currentColor" />}
      </a>
      <TaskActions thread={thread} placement="right-start" />
    </div>
  );
}

function PanelsIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
      aria-hidden
    >
      {[7, 17].flatMap((x) =>
        [7, 17].map((y) => <circle key={x + "-" + y} cx={x} cy={y} r="3.8" />),
      )}
    </svg>
  );
}

function Projects() {
  const { threads, data, modal, project, closeNav } = useWorkspace();
  const [collapsed, fold] = useState<string[]>([]);
  return (
    <section className="nav-section">
      <div className="section-heading">
        <span>项目</span>
        <button
          className="icon"
          aria-label="创建项目"
          onClick={() => modal({ kind: "project" })}
        >
          <Plus />
        </button>
      </div>
      {data.projects.length === 0 && (
        <button className="nav-line" onClick={() => modal({ kind: "project" })}>
          <FolderPlus />
          新项目
        </button>
      )}
      {data.projects.map((item) => {
        const rows = threads.filter(
          (t) => t.projectId === item.id && !t.archived,
        );
        const open = !collapsed.includes(item.id);
        return (
          <div key={item.id}>
            <div
              className={
                "nav-line project-line" +
                (item.id === project?.id ? " current" : "")
              }
            >
              {rows.length ? (
                <button
                  className="folder-toggle"
                  aria-label={open ? "收起项目" : "展开项目"}
                  aria-expanded={open}
                  onClick={() =>
                    fold((old) =>
                      open
                        ? [...old, item.id]
                        : old.filter((id) => id !== item.id),
                    )
                  }
                >
                  <Folder />
                  {open ? <ChevronDown /> : <ChevronRight />}
                </button>
              ) : (
                <Folder />
              )}
              <a
                className="truncate"
                href={"#project/" + item.id}
                onClick={closeNav}
              >
                {item.name}
              </a>
              <button
                className="icon row-menu"
                aria-label="编辑项目"
                onClick={() => modal({ kind: "project", project: item })}
              >
                <Pencil />
              </button>
            </div>
            {open && (
              <div className="nested">
                {rows.slice(0, 5).map((row) => (
                  <TaskLink thread={row} key={row.threadId} />
                ))}
                {rows.length > 5 && (
                  <a
                    className="nav-line muted"
                    href={"#project/" + item.id}
                    onClick={closeNav}
                  >
                    更多任务
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Tasks() {
  const { threads, modal } = useWorkspace();
  const [filter, setFilter] = useState<"all" | "active" | "starred">("all");
  const names = { all: "所有任务", active: "进行中", starred: "已收藏" };
  const rows = threads.filter(
    (row) =>
      !row.archived &&
      (filter === "starred"
        ? row.starred
        : filter === "active"
          ? ["running", "queued", "waiting"].includes(row.status)
          : !row.projectId),
  );
  return (
    <section className="nav-section tasks">
      <div className="section-heading">
        <Popup
          buttonClass="filter-trigger"
          label="筛选任务"
          trigger={
            <>
              {filter === "all" ? "任务" : names[filter]}
              <ChevronDown />
            </>
          }
        >
          {(["all", "active", "starred"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}>
              {names[f]}
              {filter === f && <Check className="end" />}
            </button>
          ))}
        </Popup>
        <button
          className="icon"
          title="搜索任务"
          aria-label="搜索历史"
          onClick={() => modal({ kind: "search" })}
        >
          <Search />
        </button>
      </div>
      {rows.map((row) => (
        <TaskLink key={row.threadId} thread={row} />
      ))}
      {!rows.length && (
        <div className="empty-nav">
          {filter === "all" ? "暂无任务" : "暂无匹配任务"}
        </div>
      )}
    </section>
  );
}

export function Sidebar({
  collapsed,
  drawer,
}: {
  collapsed: boolean;
  drawer: boolean;
}) {
  const {
    screen,
    create,
    toggleNav,
    closeNav,
    modal,
    isMobile,
    data,
    offline,
  } = useWorkspace();
  const [seenVideo, markSeen] = useState(
    () => localStorage.getItem("vela:seenVideo") === "true",
  );
  const video = screen.kind === "home" && screen.gallery === "video";
  useEffect(() => {
    if (video) {
      markSeen(true);
      localStorage.setItem("vela:seenVideo", "true");
    }
  }, [video]);
  const active = (p: string) =>
    (screen.kind === "page" && screen.page === p) ||
    (screen.kind === "home" && screen.gallery === p);
  const link = (key: string, icon: ReactNode, label: string, fresh = false) => (
    <a
      href={"#" + key}
      aria-current={active(key) ? "page" : undefined}
      className={"nav-line" + (active(key) ? " current" : "")}
      title={label}
      onClick={closeNav}
    >
      {icon}
      <span>{label}</span>
      {fresh && <small className="tag">新</small>}
    </a>
  );
  return (
    <>
      {isMobile && drawer && (
        <button className="veil" aria-label="关闭菜单" onClick={closeNav} />
      )}
      <nav
        aria-label="工作区导航"
        className={
          "rail" + (collapsed ? " compact" : "") + (drawer ? " expanded" : "")
        }
        inert={isMobile && !drawer}
      >
        <div className="rail-top">
          {!collapsed && (
            <>
              <button
                className="brand-button"
                aria-label="Vela 首页"
                onClick={() => create()}
              >
                <Wordmark />
              </button>
              <button
                className="icon search-nav"
                aria-label="搜索任务"
                title="搜索任务 (Ctrl K)"
                onClick={() => modal({ kind: "search" })}
              >
                <Search />
              </button>
            </>
          )}
          <button
            className="icon collapse-nav"
            title={collapsed ? "打开侧栏 (Ctrl .)" : "关闭侧栏 (Ctrl .)"}
            aria-label={collapsed ? "展开侧栏" : "收起侧栏"}
            onClick={toggleNav}
          >
            {collapsed && <img src="/sail.svg" alt="" />}
            <PanelLeft />
          </button>
        </div>
        <div className="rail-content">
          <div className="destinations">
            <button
              className="nav-line"
              aria-label="新建任务"
              title="新建任务"
              onClick={() => create()}
            >
              <SquarePen />
              <span>新建任务</span>
            </button>
            {link("library", <LibraryBig />, "资料库")}
            {link(
              "holiday",
              <IconChristmasTreeFilled size={20} className="holiday-tree" />,
              "节日活动",
            )}
            <div className="section-heading">我的 Vela</div>
            {link("plugins", <PanelsIcon />, pages.plugins)}
            {link("automations", <Workflow />, pages.automations)}
            {link("computers", <Monitor />, pages.computers)}
            <div className="section-heading">探索</div>
            {link("website", <WindowCode />, "网站")}
            {link("slides", <Asset name="slides" />, "幻灯片")}
            {link("video", <Asset name="video" />, "视频", !seenVideo)}
          </div>
          {collapsed ? (
            <div className="compact-links">
              <Popup
                buttonClass="nav-line"
                label="项目"
                trigger={<Folder />}
                placement="right-start"
              >
                {data.projects.map((p) => (
                  <a href={"#project/" + p.id} key={p.id}>
                    <Folder />
                    <span className="truncate">{p.name}</span>
                  </a>
                ))}
                <button onClick={() => modal({ kind: "project" })}>
                  <FolderPlus />
                  新项目
                </button>
              </Popup>
              <button
                className="nav-line"
                aria-label="搜索任务"
                title="搜索任务"
                onClick={() => modal({ kind: "search" })}
              >
                <ListTodo />
              </button>
            </div>
          ) : (
            <>
              <Projects />
              <Tasks />
            </>
          )}
        </div>
        <div className="rail-foot">
          {!collapsed && (
            <button
              className="discover"
              onClick={() => modal({ kind: "help" })}
            >
              <HandHeart />
              <span>
                了解 Vela<small>查看工作区使用指南</small>
              </span>
              <ChevronRight className="end" />
            </button>
          )}
          <div className="profile">
            <Popup
              label="个人工作区"
              placement="top-start"
              buttonClass="profile-info"
              className="profile-popup"
              trigger={
                <>
                  <span className="avatar">V</span>
                  <span className="truncate">个人工作区</span>
                </>
              }
            >
              <button onClick={() => modal({ kind: "account" })}>
                <Monitor />
                工作区设置
              </button>
              <a href="#creations" onClick={closeNav}>
                <Combine />
                创作
              </a>
              <a href="#favorites" onClick={closeNav}>
                <Star />
                收藏夹
              </a>
              <a href="#archive" onClick={closeNav}>
                <Archive />
                已归档
              </a>
              <hr />
              <button onClick={() => modal({ kind: "keys" })}>
                <Keyboard />
                快捷键
              </button>
              <button onClick={() => modal({ kind: "help" })}>
                <CircleHelp />
                使用指南
              </button>
            </Popup>
            {!collapsed && (
              <>
                <button
                  className="icon"
                  aria-label="设备和连接"
                  onClick={() => modal({ kind: "connections" })}
                >
                  <MonitorSmartphone />
                </button>
                <button
                  className="icon"
                  aria-label="通知"
                  onClick={() => modal({ kind: "activity" })}
                >
                  <Bell />
                  {(offline ||
                    data.tasks.some((t) => t.status === "waiting")) && <i />}
                </button>
              </>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}

export const modeNames: Record<Agent, string> = {
  auto: "Vela Lite",
  ...modes,
  model: "DeepSeek V4 Flash",
};
const descriptions: Record<Agent, string> = {
  auto: "适合日常任务，自动选择执行方式。",
  notes: "从文本中提取要点和行动项",
  csv: "计算 CSV 数据的平均值与合计",
  papers: "检索 Crossref 文献和 DOI",
  model: "使用 DeepSeek Harness 执行多步任务",
};
export function ModePicker() {
  const { mode, data, choose } = useWorkspace();
  return (
    <Popup
      buttonClass="mode-trigger"
      label="选择任务模式"
      className="mode-popup"
      trigger={
        <>
          <span className="truncate">{modeNames[mode]}</span>
          <ChevronDown />
        </>
      }
    >
      {(["model", "auto", "notes", "csv", "papers"] as Agent[]).map((agent) => {
        const disabled = agent === "model" && !data.model;
        return (
          <button key={agent} disabled={disabled} onClick={() => choose(agent)}>
            <span>
              <strong>{modeNames[agent]}</strong>
              <small>
                {disabled
                  ? "请先在服务端设置 DEEPSEEK_API_KEY"
                  : descriptions[agent]}
              </small>
            </span>
            {agent === mode && <Check className="end" />}
          </button>
        );
      })}
    </Popup>
  );
}

export function Header({
  toggleFiles,
  filesOpen,
}: {
  toggleFiles?: () => void;
  filesOpen?: boolean;
}) {
  const {
    current,
    project,
    isMobile,
    toggleNav,
    open,
    modal,
    offline,
    data,
    threads,
  } = useWorkspace();
  return (
    <header className="bar">
      {isMobile && (
        <button className="icon" aria-label="打开菜单" onClick={toggleNav}>
          <Menu />
        </button>
      )}
      {project && current && (
        <>
          <a
            className="icon project-return"
            href={"#project/" + project.id}
            aria-label="返回项目"
          >
            <Folder />
          </a>
          <span className="slash">/</span>
        </>
      )}
      <ModePicker />
      <div className="bar-actions">
        {offline && (
          <span className="offline" role="status">
            <CloudOff />
            正在重连
          </span>
        )}
        {current ? (
          <>
            <button
              className="share"
              onClick={() => modal({ kind: "share", thread: current })}
            >
              <Share2 />
              <span>分享</span>
            </button>
            <TaskActions thread={current} buttonClass="icon" />
            <button
              className="icon"
              aria-label="任务文件"
              aria-expanded={filesOpen}
              onClick={toggleFiles}
            >
              <PanelRight />
            </button>
          </>
        ) : (
          <>
            <button
              className="head-item plan-control"
              aria-label="工作区设置"
              onClick={() => modal({ kind: "account" })}
            >
              <span>{data.private ? "密钥保护" : "个人空间"}</span>
              <b>设置</b>
            </button>
            <button
              className="head-item restore"
              onClick={() => open("archive")}
            >
              <ArchiveRestore />
              恢复任务
              <ChevronDown />
            </button>
            <button
              className="head-item counter"
              onClick={() => modal({ kind: "activity" })}
              aria-label="任务通知"
              title="所有任务"
            >
              <Sparkles />
              <span>{threads.length}</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
