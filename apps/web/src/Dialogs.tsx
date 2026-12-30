import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Copy,
  Folder,
  Globe,
  HardDrive,
  Keyboard,
  LockKeyhole,
  Monitor,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ended, saveProject, statuses, type Project } from "./api";
import { filename, Preview } from "./Files";
import { copy, dateLabel, errorText, Modal, TaskIcon } from "./ui";
import { type Overlay, type Thread, useWorkspace } from "./workspace";

function SearchDialog() {
  const { threads, data, modal, open } = useWorkspace();
  const [text, find] = useState("");
  const [index, select] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const q = text.trim().toLowerCase();
  const projects = data.projects.filter(
    (p) => q && p.name.toLowerCase().includes(q),
  );
  const matches = threads.filter((t) =>
    [t.title, ...t.turns.map((e) => e.prompt)]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  const rows = [
    ...projects.map((p) => ({
      id: "project/" + p.id,
      name: p.name,
      icon: <Folder />,
      secondary: "项目",
    })),
    ...matches.map((t) => ({
      id: t.id,
      name: t.title,
      icon: <TaskIcon {...t} />,
      secondary: t.archived ? "已归档" : dateLabel(t.created),
    })),
  ];
  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, text]);
  return (
    <Modal title="搜索任务" close={() => modal(null)} className="search-modal">
      <label className="search-input">
        <Search />
        <input
          data-autofocus
          placeholder="搜索任务或项目"
          aria-label="搜索任务或项目"
          value={text}
          onChange={(e) => {
            find(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !rows.length) return;
            if (e.key === "Enter" && rows[index]) {
              e.preventDefault();
              open(rows[index].id);
            }
            if (["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              select(
                (index + (e.key === "ArrowDown" ? 1 : -1) + rows.length) %
                  rows.length,
              );
            }
          }}
        />
        {text && (
          <button
            className="icon"
            aria-label="清空"
            onClick={() => {
              find("");
              select(0);
            }}
          >
            <X />
          </button>
        )}
      </label>
      <div className="group-title">{q ? "搜索结果" : "最近任务"}</div>
      <div className="dialog-list" ref={list}>
        {rows.map((r, i) => (
          <button
            className={i === index ? "selected" : ""}
            key={r.id}
            onClick={() => open(r.id)}
            onMouseMove={() => select(i)}
          >
            {r.icon}
            <span className="truncate">{r.name}</span>
            <small>{r.secondary}</small>
          </button>
        ))}
      </div>
      {!rows.length && (
        <p className="blank">{q ? "没有匹配的任务或项目" : "暂无任务"}</p>
      )}
    </Modal>
  );
}

function ProjectDialog({
  project,
  onCreated,
}: {
  project?: Project;
  onCreated?: (id: string) => void;
}) {
  const { refresh, modal, open } = useWorkspace();
  const [error, set] = useState("");
  const [saving, save] = useState(false);
  const [name, write] = useState(project?.name || "");
  const [instructions, edit] = useState(project?.instructions || "");
  const close = () => modal(null);
  return (
    <Modal
      title={project ? "项目设置" : "创建项目"}
      className="project-dialog"
      close={close}
      icon={<Archive />}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || saving) return;
          try {
            save(true);
            const { id } = await saveProject({
              id: project?.id || "",
              name,
              instructions,
            });
            await refresh();
            if (project) close();
            else if (onCreated) {
              close();
              onCreated(id);
            } else open("project/" + id);
          } catch (e) {
            set(errorText(e));
          } finally {
            save(false);
          }
        }}
      >
        <label className="form-field">
          项目名称
          <input
            className="field"
            data-autofocus
            value={name}
            onChange={(e) => write(e.target.value)}
            maxLength={80}
            required
            placeholder="为您的项目命名"
          />
        </label>
        <label className="form-field">
          项目指令
          <textarea
            className="field"
            rows={instructions.length > 50 ? 4 : 1}
            maxLength={2500}
            value={instructions}
            onChange={(e) => edit(e.target.value)}
            placeholder="输入项目背景与要求（可选）"
          />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-foot">
          <button type="button" className="outline" onClick={close}>
            取消
          </button>
          <button className="solid" disabled={saving || !name.trim()}>
            {project ? "保存" : "创建"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Share({ thread }: { thread: Thread }) {
  const { modal } = useWorkspace();
  const url = location.origin + location.pathname + "#" + thread.id;
  const [label, set] = useState("复制链接");
  return (
    <Modal title="分享任务" close={() => modal(null)}>
      <p className="note">
        只有能访问此工作区的人才能查看任务和文件。本机地址仅在当前设备有效。
      </p>
      <input
        className="field"
        readOnly
        value={url}
        onClick={(e) => e.currentTarget.select()}
        aria-label="任务链接"
      />
      <div className="modal-foot">
        <button
          className="solid"
          onClick={() =>
            copy(url)
              .then(() => set("已复制"))
              .catch(() => set("请手动复制上方链接"))
          }
        >
          <Copy />
          {label}
        </button>
      </div>
    </Modal>
  );
}

export function Dialogs({ overlay: o }: { overlay: Overlay }) {
  const { modal, threads, change, data, offline, open } = useWorkspace();
  const close = () => modal(null);
  const [name, edit] = useState(
    o.kind === "rename" ? o.thread.title.slice(0, 180) : "",
  );
  if (o.kind === "search") return <SearchDialog />;
  if (o.kind === "project")
    return <ProjectDialog project={o.project} onCreated={o.onCreated} />;
  if (o.kind === "share") return <Share thread={o.thread} />;
  if (o.kind === "rename")
    return (
      <Modal title="重命名任务" close={close}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void change(o.thread.id, { name });
          }}
        >
          <input
            data-autofocus
            className="field"
            aria-label="任务名称"
            onFocus={(e) => e.currentTarget.select()}
            value={name}
            required
            maxLength={180}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="modal-foot">
            <button type="button" className="outline" onClick={close}>
              取消
            </button>
            <button disabled={!name.trim()} className="solid">
              保存
            </button>
          </div>
        </form>
      </Modal>
    );
  if (o.kind === "move")
    return (
      <Modal title="移动到项目" close={close}>
        <div className="dialog-list">
          {data.projects.map((p) => (
            <button
              key={p.id}
              onClick={() => change(o.thread.id, { projectId: p.id })}
            >
              <Folder />
              <span className="truncate">{p.name}</span>
              {o.thread.projectId === p.id && <Check className="end" />}
            </button>
          ))}
          {o.thread.projectId && (
            <button onClick={() => change(o.thread.id, { projectId: null })}>
              移出项目
            </button>
          )}
          <button
            onClick={() =>
              modal({
                kind: "project",
                onCreated: (projectId) =>
                  void change(o.thread.id, { projectId }),
              })
            }
          >
            <Plus />
            新建项目
          </button>
        </div>
      </Modal>
    );
  if (o.kind === "preview") {
    const job = data.tasks.find((t) => t.id === o.id);
    return (
      <Modal
        title={job ? filename(job, o.file) : "预览"}
        close={close}
        className="preview"
      >
        <Preview id={o.id} file={o.file} />
      </Modal>
    );
  }
  if (o.kind === "file")
    return (
      <Modal title={o.name} close={close} className="preview">
        <div className="preview-content">
          <pre>{o.value}</pre>
        </div>
      </Modal>
    );
  if (o.kind === "activity")
    return (
      <Modal title="通知" close={close}>
        <div className="dialog-list">
          {threads.slice(0, 20).map((t) => (
            <button key={t.id} onClick={() => open(t.id)}>
              <TaskIcon {...t} />
              <span className="truncate">{t.title}</span>
              <small>{statuses[t.status]}</small>
            </button>
          ))}
        </div>
        {!threads.length && <p className="blank">暂无通知</p>}
      </Modal>
    );
  if (o.kind === "keys")
    return (
      <Modal title="快捷键" close={close}>
        {[
          "新建任务",
          "搜索任务",
          "切换侧栏",
          "发送消息",
          "换行",
          "关闭窗口",
        ].map((label, i) => (
          <div key={label} className="info-row">
            {label}
            <kbd>
              {
                [
                  "Ctrl / ⌘ ⇧ O",
                  "Ctrl / ⌘ K",
                  "Ctrl / ⌘ \\",
                  "Enter",
                  "Shift Enter",
                  "Esc",
                ][i]
              }
            </kbd>
          </div>
        ))}
      </Modal>
    );
  if (o.kind === "help")
    return (
      <Modal title="使用指南" close={close}>
        <div className="guide">
          <h3>开始一项任务</h3>
          <p>
            选择左上角的任务模式，或点加号中的「使用技能」试用示例。输入 /
            选择工具，点击加号或拖入一个 TXT、Markdown 或 CSV 文件。电脑上按
            Enter 发送，Shift + Enter 换行。手机上点击箭头发送。
          </p>
          <h3>本地工作区</h3>
          <p>
            文本整理从原文摘录行动项，数据分析统计 CSV
            的数值列。创作模板把素材编排成 Markdown
            大纲或方案。幻灯片支持预览和下载可编辑的
            PowerPoint，视频模板交付分镜脚本。附件最多 5 万字符。
          </p>
          <h3>文献检索和 DeepSeek</h3>
          <p>
            文献检索使用 Crossref
            的公开元数据。模型任务可携带项目指令和上轮报告。每次向外部服务发送内容前，Vela
            都会请你确认。
          </p>
          <h3>继续任务</h3>
          <p>
            离开页面后，任务会在服务端继续。重新打开任务可以查看执行记录、下载文件或继续发送消息。请核对报告中的重要内容。
          </p>
        </div>
        <div className="modal-foot">
          <button className="outline" onClick={() => modal({ kind: "keys" })}>
            <Keyboard />
            快捷键
          </button>
          <button className="solid" onClick={close}>
            知道了
          </button>
        </div>
      </Modal>
    );
  if (o.kind === "account")
    return (
      <Modal title="工作区设置" close={close}>
        <div className="identity">
          <span className="avatar">V</span>个人工作区
        </div>
        <div className="info-row">
          <LockKeyhole />
          访问方式<small>{data.private ? "密钥保护" : "本机访问"}</small>
        </div>
        <div className="dialog-list">
          <button onClick={() => modal({ kind: "connections" })}>
            <Monitor />
            设备和连接
            <ChevronRight className="end" />
          </button>
          <button onClick={() => modal({ kind: "keys" })}>
            <Keyboard />
            快捷键
            <ChevronRight className="end" />
          </button>
          <button onClick={() => modal({ kind: "help" })}>
            <CircleHelp />
            使用指南
            <ChevronRight className="end" />
          </button>
          {data.private && (
            <button
              onClick={() => {
                sessionStorage.removeItem("vela-key");
                location.reload();
              }}
            >
              <LockKeyhole />
              退出工作区
            </button>
          )}
        </div>
      </Modal>
    );
  return (
    <Modal title="设备和连接" close={close}>
      <div className="info-row">
        <HardDrive />
        Vela 工作区
        <small className={offline ? "warn" : "success"}>
          {offline ? "正在重连" : "服务在线"}
        </small>
      </div>
      <div className="info-row">
        <Monitor />
        后台任务
        <small>{threads.filter((t) => !ended(t.status)).length} 项未完成</small>
      </div>
      <div className="info-row">
        <Globe />
        Crossref<small>授权后检索</small>
      </div>
      <div className="info-row">
        <Sparkles />
        DeepSeek Harness<small>{data.model ? "已配置" : "未配置"}</small>
      </div>
      {!data.model && (
        <p className="note">
          要启用 DeepSeek，请在服务端配置 DEEPSEEK_API_KEY 后重启服务。
        </p>
      )}
      <div className="modal-foot">
        <button className="outline" onClick={() => open("computers")}>
          查看电脑
          <ArrowUpRight />
        </button>
      </div>
    </Modal>
  );
}
