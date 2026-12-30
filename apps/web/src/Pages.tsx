import { useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Folder,
  Globe,
  Monitor,
  Pencil,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import {
  ended,
  modes,
  request,
  statuses,
  type Detail,
  type Project,
} from "./api";
import { TaskActions } from "./Navigation";
import { Composer } from "./Composer";
import { Files } from "./Files";
import { examples, FormatIcon, formats } from "./Inspiration";
import { dateLabel, errorText, TaskIcon, toolIcons } from "./ui";
import {
  pages,
  seedFrom,
  useWorkspace,
  type PageName,
  type Thread,
} from "./workspace";

export function TaskList({
  rows,
  empty = "暂无任务",
  status = false,
  reuse = false,
}: {
  rows: Thread[];
  empty?: string;
  status?: boolean;
  reuse?: boolean;
}) {
  const { create, notify } = useWorkspace();
  async function again(row: Thread) {
    try {
      const job: Detail = await (await request("/" + row.id)).json();
      create(seedFrom(job));
    } catch (e) {
      notify(errorText(e));
    }
  }
  if (!rows.length) return <p className="blank">{empty}</p>;
  return (
    <div className="task-list">
      {rows.map((row) => (
        <div className="task-line" key={row.id}>
          <a href={"#" + row.id}>
            <TaskIcon {...row} />
            <span className="truncate">{row.title}</span>
            <small>
              {status ? statuses[row.status] : dateLabel(row.created)}
            </small>
          </a>
          {reuse ? (
            <button className="outline" onClick={() => again(row)}>
              复用
            </button>
          ) : (
            <TaskActions thread={row} />
          )}
        </div>
      ))}
    </div>
  );
}
export function ProjectView({ project }: { project: Project }) {
  const { data, threads, modal } = useWorkspace();
  const rows = threads.filter((t) => !t.archived && t.projectId === project.id);
  const edit = () => modal({ kind: "project", project });
  const files = data.tasks.filter(
    (t) => !t.archived && t.projectId === project.id,
  );
  return (
    <div className="page project-view">
      <div className="project-main">
        <div className="project-scroll">
          <div className="project-head">
            <span className="project-icon">
              <Folder />
            </span>
            <div>
              <h1>{project.name}</h1>
              <small>个人工作区 · {rows.length} 个任务</small>
            </div>
            <button aria-label="项目设置" className="icon" onClick={edit}>
              <Pencil />
            </button>
          </div>
          <div className="group-title">最近</div>
          <TaskList rows={rows} empty="在下方发起第一个任务" />
        </div>
        <Composer position="project" />
      </div>
      <aside className="project-info">
        <section>
          <button onClick={edit}>
            项目指令
            <ChevronRight />
          </button>
          <p>{project.instructions || "添加项目背景和要求"}</p>
        </section>
        <section>
          <button onClick={() => modal({ kind: "connections" })}>
            连接器
            <ChevronRight />
          </button>
          <div className="connectors">
            <Globe />
            Crossref
            {data.model && (
              <>
                <Sparkles />
                DeepSeek
              </>
            )}
          </div>
        </section>
        <section>
          <h3>文件与来源</h3>
          <Files items={files} compact />
        </section>
      </aside>
    </div>
  );
}
function Agents() {
  const { create, data, modal } = useWorkspace();
  return (
    <>
      <div className="group-title">任务模板</div>
      <div className="templates">
        {examples.map((e) => {
          const Icon = toolIcons[e.engine];
          return (
            <button key={e.engine} onClick={() => create(e)}>
              <Icon />
              <strong>{e.title}</strong>
              <small>{e.subtitle}</small>
            </button>
          );
        })}
        <button
          onClick={() =>
            data.model
              ? create({ engine: "model" })
              : modal({ kind: "connections" })
          }
        >
          <Sparkles />
          <strong>DeepSeek Agent</strong>
          <small>
            {data.model ? "制定计划、选择工具并撰写报告" : "查看配置方式"}
          </small>
        </button>
      </div>
      <div className="group-title">创作</div>
      <div className="templates">
        {(Object.keys(formats) as (keyof typeof formats)[]).map((format) => (
          <button key={format} onClick={() => create({ preset: { format } })}>
            <FormatIcon format={format} />
            <strong>{formats[format].name}</strong>
            <small>{formats[format].placeholder}</small>
          </button>
        ))}
      </div>
    </>
  );
}

export function Page({ page }: { page: PageName }) {
  const { data, threads, offline, create, modal } = useWorkspace();
  const [text, find] = useState("");
  const query = text.trim().toLowerCase();
  const rows = threads.filter((row) =>
    (row.title + " " + row.prompt).toLowerCase().includes(query),
  );
  const items = data.tasks.filter(
    (t) =>
      !t.archived && (t.prompt + " " + t.name).toLowerCase().includes(query),
  );
  const search = !["agents", "plugins", "computers"].includes(page);
  return (
    <div className="page-scroll">
      <div className="page">
        <div className="page-head">
          <h1>{pages[page]}</h1>
          {search ? (
            <label className="page-search">
              <Search />
              <input
                aria-label="搜索"
                placeholder="搜索"
                value={text}
                onChange={(e) => find(e.target.value)}
              />
            </label>
          ) : (
            <button className="outline" onClick={() => create()}>
              <Plus />
              新建任务
            </button>
          )}
        </div>
        {page === "favorites" || page === "archive" ? (
          <TaskList
            rows={rows.filter((r) =>
              page === "favorites" ? r.starred && !r.archived : r.archived,
            )}
            empty={page === "archive" ? "暂无已归档任务" : "暂无收藏任务"}
          />
        ) : page === "agents" ? (
          <Agents />
        ) : page === "computers" ? (
          <>
            <button
              className="device"
              onClick={() => modal({ kind: "connections" })}
            >
              <Monitor />
              Vela 工作区<small>{offline ? "正在重连" : "服务在线"}</small>
              <ChevronRight />
            </button>
            <h2>运行中的任务</h2>
            <TaskList
              status
              rows={rows.filter((t) => !ended(t.status))}
              empty="没有正在运行的任务"
            />
            <h2>最近完成</h2>
            <TaskList
              status
              rows={rows
                .filter((t) => ended(t.status) && !t.archived)
                .slice(0, 12)}
            />
          </>
        ) : page === "plugins" ? (
          <>
            <div className="group-title">已支持的工具</div>
            {(["notes", "csv", "papers", "model"] as const).map((mode) => {
              const Icon = toolIcons[mode];
              const disabled = mode === "model" && !data.model;
              return (
                <button
                  className="device"
                  key={mode}
                  onClick={() =>
                    disabled
                      ? modal({ kind: "connections" })
                      : create({ engine: mode })
                  }
                >
                  <Icon />
                  {modes[mode]}
                  <small>
                    {disabled
                      ? "查看配置"
                      : mode === "papers"
                        ? "Crossref"
                        : mode === "model"
                          ? "DeepSeek Harness"
                          : "本地"}
                  </small>
                  <ArrowUpRight />
                </button>
              );
            })}
          </>
        ) : page === "automations" ? (
          <>
            <h2>复用任务流程</h2>
            <p className="note">
              打开上次的任务和材料，修改后再次执行。联网请求需要重新审批。
            </p>
            <TaskList
              reuse
              rows={rows.filter((t) => ended(t.status) && !t.archived)}
              empty="已完成的任务会出现在这里"
            />
          </>
        ) : (
          <Files items={items} reports={page === "creations"} />
        )}
      </div>
    </div>
  );
}
