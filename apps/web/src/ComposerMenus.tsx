import { useEffect, useRef, useState, useId, type KeyboardEvent } from "react";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Cable,
  Check,
  ChevronRight,
  Cloud,
  FileText,
  Folder,
  HardDrive,
  LibraryBig,
  ListTodo,
  Monitor,
  Paperclip,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Telescope,
  Workflow,
  X,
} from "lucide-react";
import { modes, request, type Entry, type Detail } from "./api";
import { filename } from "./Files";
import { examples, FormatIcon } from "./Inspiration";
import { Popup, Asset, errorText, toolIcons } from "./ui";
import { useWorkspace, type Seed } from "./workspace";

export function Environment({
  selected,
  select,
}: {
  selected?: string;
  select: (id?: string) => void;
}) {
  const { data, modal, open, mode } = useWorkspace();
  const project = data.projects.find((p) => p.id === selected);
  const local = !data.private;
  return (
    <div className="environment">
      <Popup
        label="执行环境"
        placement="top-start"
        className="environment-menu"
        buttonClass="environment-button"
        trigger={
          <>
            <Cloud />
            {local ? "本地" : "服务端"}
          </>
        }
      >
        <button onClick={() => open("computers")}>
          <Monitor />
          管理电脑
        </button>
        <button onClick={() => modal({ kind: "connections" })}>
          <Cable />
          设备和连接
        </button>
        <hr />
        <div className="menu-help">
          <small>任务执行</small>
          <b>在 Vela 工作区运行</b>
          <p>
            关闭页面后，任务仍会在后台执行。
            {mode === "papers" || mode === "model" ? "外部请求需要确认。" : ""}
          </p>
          <button className="solid" onClick={() => modal({ kind: "help" })}>
            查看使用指南
          </button>
        </div>
        <hr />
        <button onClick={() => modal({ kind: "account" })}>
          <HardDrive />
          {local ? "本地工作区" : "远程工作区"}
          <Check className="end" />
        </button>
      </Popup>
      <Popup
        label="选择项目"
        placement="top-start"
        className="project-menu"
        buttonClass="environment-button"
        trigger={
          <>
            <Archive />
            <span className="truncate">{project?.name || "选择项目"}</span>
          </>
        }
      >
        {data.projects.length === 0 ? (
          <div className="no-projects">还没有项目</div>
        ) : (
          data.projects.map((p) => (
            <button key={p.id} onClick={() => select(p.id)}>
              <Folder />
              <span className="truncate">{p.name}</span>
              {p.id === selected && <Check className="end" />}
            </button>
          ))
        )}
        {selected && (
          <button onClick={() => select()}>
            <X />
            清除项目
          </button>
        )}
        <hr />
        <button onClick={() => modal({ kind: "project", onCreated: select })}>
          <Plus />
          新项目
        </button>
      </Popup>
    </div>
  );
}

export function Connections({
  search,
  allow,
}: {
  search: boolean;
  allow: (enabled: boolean) => void;
}) {
  const { mode, choose, data, modal } = useWorkspace();
  const [query, find] = useState("");
  const entries = (
    [
      ["auto", "自动选择", "识别输入类型"],
      ["notes", modes.notes, "本地"],
      ["csv", modes.csv, "本地"],
      ["papers", "Crossref", "文献检索"],
      ["model", "DeepSeek Harness", data.model ? "需审批" : "未配置"],
    ] as const
  ).filter((row) => row.join(" ").toLowerCase().includes(query.toLowerCase()));
  return (
    <Popup
      buttonClass="round attach-btn"
      className="connector-menu"
      label="连接器"
      title="连接器"
      placement="top-start"
      trigger={<Cable />}
      open={() => find("")}
    >
      <button onClick={() => modal({ kind: "connections" })}>
        <Plus />
        管理连接器
        <ChevronRight className="end" />
      </button>
      <hr />
      {entries.map(([key, name, desc]) => {
        const Icon = key === "auto" ? Workflow : toolIcons[key];
        return (
          <button
            key={key}
            onClick={() =>
              key === "model" && !data.model
                ? modal({ kind: "connections" })
                : choose(key)
            }
          >
            <Icon />
            {name}
            <small className="end">{desc}</small>
            {key === mode && <Check />}
          </button>
        );
      })}
      {!entries.length && <p className="blank">没有匹配的连接器</p>}
      {(mode === "model" || (mode === "auto" && data.model)) && (
        <button onClick={() => allow(!search)}>
          <BookOpen />
          允许模型检索文献{search && <Check className="end" />}
        </button>
      )}
      <label className="menu-search">
        <Search />
        <input
          placeholder="搜索连接器"
          aria-label="搜索连接器"
          value={query}
          onChange={(e) => find(e.target.value)}
        />
      </label>
    </Popup>
  );
}

export type Pickers = {
  apply: (value: Seed) => void;
  upload: () => void;
  setFile: (file: { name: string; value: string }) => void;
};
type Panel = "skills" | "library" | "recent" | "main";
export function AttachmentMenu({
  apply,
  upload,
  setFile,
  hasFile,
}: { hasFile: boolean } & Pickers) {
  const { data, notify, open } = useWorkspace();
  const [panel, browse] = useState<Panel>("main");
  const [query, find] = useState("");
  const entries = data.tasks.filter(
    (t) =>
      !t.archived &&
      (t.hasReport || t.hasMaterial) &&
      (t.name + " " + t.prompt).toLowerCase().includes(query.toLowerCase()),
  );
  async function attach(job: Entry, type: "report" | "material") {
    try {
      const detail: Detail = await (await request("/" + job.id)).json();
      const value = detail[type];
      if (!value || value.length > 50000)
        return notify("此文件为空或超过 5 万字符。");
      setFile({ name: filename(job, type), value });
    } catch (e) {
      notify(errorText(e));
    }
  }
  return (
    <Popup
      buttonClass="round attach-btn"
      className={"attach-menu " + panel}
      label="添加"
      title="添加文件和工具"
      placement="top-start"
      trigger={<Asset name="attach" />}
      open={() => {
        browse("main");
        find("");
      }}
    >
      {panel === "main" ? (
        <>
          <button data-stay onClick={() => browse("skills")}>
            <Puzzle />
            使用技能
            <ChevronRight className="end" />
          </button>
          <button data-stay onClick={() => browse("recent")}>
            <ListTodo />
            最近的任务
            <ChevronRight className="end" />
          </button>
          <button data-stay onClick={() => browse("library")}>
            <LibraryBig />
            资料库
            <ChevronRight className="end" />
          </button>
          <button onClick={() => open("explore")}>
            <Sparkles />
            探索模板
            <ChevronRight className="end" />
          </button>
          <hr />
          <button onClick={upload} aria-label="附加文件">
            <Paperclip />
            {hasFile ? "替换本地文件" : "本地文件"}
          </button>
        </>
      ) : (
        <>
          <button
            data-stay
            onClick={() => {
              browse("main");
              find("");
            }}
          >
            <ArrowLeft />
            {panel === "skills"
              ? "使用技能"
              : panel === "recent"
                ? "最近的任务"
                : "资料库"}
          </button>
          <hr />
          {panel === "skills" ? (
            examples.map((example) => {
              const Icon = toolIcons[example.engine];
              return (
                <button key={example.title} onClick={() => apply(example)}>
                  <Icon />
                  {example.title}
                </button>
              );
            })
          ) : (
            <>
              <label className="menu-search">
                <Search />
                <input
                  placeholder="搜索任务"
                  value={query}
                  onChange={(e) => find(e.target.value)}
                />
              </label>
              {!entries.length && <small className="blank">暂无文件</small>}
              {entries
                .slice(0, panel === "recent" ? 8 : entries.length)
                .map((t) => (
                  <div className="picker-files" key={t.id}>
                    <small className="truncate">{t.name || t.prompt}</small>
                    {t.hasReport && (
                      <button onClick={() => attach(t, "report")}>
                        <FileText />
                        {filename(t, "report")}
                      </button>
                    )}
                    {t.hasMaterial && (
                      <button onClick={() => attach(t, "material")}>
                        <Paperclip />
                        {filename(t, "material")}
                      </button>
                    )}
                  </div>
                ))}
            </>
          )}
        </>
      )}
    </Popup>
  );
}

export function useSlash({
  apply,
  upload,
  write,
  home,
}: { write: (value: string) => void; home: boolean } & Omit<
  Pickers,
  "setFile"
>) {
  const { open, modal, choose } = useWorkspace();
  const [query, filter] = useState<string>();
  const [active, select] = useState(0);
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const entries = [
    { label: "技能", icon: <Puzzle />, run: () => open("agents") },
    { label: "本地文件", icon: <Paperclip />, run: upload },
    { label: "资料库", icon: <LibraryBig />, run: () => open("library") },
    {
      label: "最近的任务",
      icon: <ListTodo />,
      run: () => modal({ kind: "search" }),
    },
    {
      label: "其他来源",
      icon: <Cable />,
      run: () => modal({ kind: "connections" }),
    },
    ...(home
      ? [
          {
            label: "制作幻灯片",
            icon: <FormatIcon format="slides" />,
            run: () => open("slides"),
          },
          {
            label: "创建网站",
            icon: <FormatIcon format="website" />,
            run: () => open("website"),
          },
          {
            label: "制作游戏",
            icon: <FormatIcon format="game" />,
            run: () => open("game"),
          },
          {
            label: "制作视频",
            icon: <FormatIcon format="video" />,
            run: () => open("video"),
          },
          {
            label: "设计",
            icon: <FormatIcon format="design" />,
            run: () => open("design"),
          },
        ]
      : []),
    { label: "研究一个主题", icon: <Telescope />, run: () => choose("papers") },
    ...examples.map((example) => {
      const Icon = toolIcons[example.engine];
      return {
        label: example.title,
        icon: <Icon />,
        run: () => apply(example),
      };
    }),
  ].filter((e) => !query || e.label.includes(query));
  function update(value: string) {
    filter(
      value.startsWith("/") && !value.includes("\n")
        ? value.slice(1)
        : undefined,
    );
    select(0);
  }
  function run(index: number) {
    const choice = entries[index];
    if (!choice) return;
    filter(undefined);
    write("");
    choice.run();
  }
  const visible = query !== undefined;
  useEffect(() => {
    if (!visible) return;
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) filter(undefined);
    };
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [visible]);
  useEffect(() => {
    menu.current
      ?.querySelector(".selected")
      ?.scrollIntoView({ block: "nearest" });
  }, [active, query]);
  function key(event: KeyboardEvent) {
    if (!visible) return false;
    const k = event.key;
    if (k === "Escape") {
      filter(undefined);
    } else if (k === "Enter" && entries.length && !event.shiftKey) run(active);
    else if ((k === "ArrowDown" || k === "ArrowUp") && entries.length)
      select(
        (i) =>
          (i + entries.length + (k === "ArrowDown" ? 1 : -1)) % entries.length,
      );
    else return false;
    event.stopPropagation();
    event.preventDefault();
    return true;
  }
  return {
    key,
    update,
    id,
    active,
    visible: visible && entries.length > 0,
    panel: visible && entries.length > 0 && (
      <div
        id={id}
        className="slash-actions popup"
        role="listbox"
        aria-label="快捷操作"
        ref={menu}
      >
        {entries.map((item, i) => (
          <button
            id={id + "-" + i}
            key={item.label}
            role="option"
            aria-selected={active === i}
            className={active === i ? "selected" : ""}
            onMouseMove={() => select(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(i)}
          >
            {item.icon}
            {item.label}
            {i < 5 && i !== 1 && !query && <ChevronRight className="end" />}
          </button>
        ))}
      </div>
    ),
  };
}
