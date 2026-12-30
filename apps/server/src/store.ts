import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import {
  outputs,
  type Entry,
  type Event,
  type Organization,
  type Project,
  type Status,
  type Submission,
  type Task,
  type Preset,
} from "@vela/shared";

const plans = {
  papers: ["检索 Crossref 文献", "核对 DOI 并排序", "生成文献速览"],
  notes: ["切分原文", "提取行动项", "整理 Markdown"],
  csv: ["解析 CSV", "统计数值字段", "生成数据报告"],
  model: ["分析任务并制定计划", "执行计划", "交付 Markdown"],
};

export class Store {
  private readonly db: DatabaseSync;
  private readonly lock: DatabaseSync;

  constructor(root: string) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    // Hold an OS-backed SQLite lock for the lifetime of this queue, independent of WAL readers.
    this.lock = new DatabaseSync(join(root, "queue.lock.sqlite3"));
    try {
      this.lock.exec("BEGIN EXCLUSIVE");
    } catch {
      this.lock.close();
      throw Error("该数据目录已有服务在运行，请更换 VELA_DATA");
    }
    try {
      this.db = new DatabaseSync(join(root, "vela.sqlite3"));
      this.db.exec(`
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS tasks(
          id TEXT PRIMARY KEY, prompt TEXT, material TEXT, engine TEXT,
          search INTEGER, status TEXT, created REAL, report TEXT);
        CREATE TABLE IF NOT EXISTS events(
          seq INTEGER PRIMARY KEY, task TEXT, kind TEXT, text TEXT, at REAL);
        CREATE INDEX IF NOT EXISTS history ON events(task,seq);
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, instructions TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS threads (
          id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', starred INTEGER NOT NULL DEFAULT 0,
          archived INTEGER NOT NULL DEFAULT 0, projectId TEXT REFERENCES projects(id) ON DELETE SET NULL);
        CREATE TABLE IF NOT EXISTS replies (
          task TEXT PRIMARY KEY REFERENCES tasks(id), threadId TEXT NOT NULL,
          parentId TEXT NOT NULL UNIQUE REFERENCES tasks(id));
        CREATE INDEX IF NOT EXISTS thread_history ON replies(threadId);
        CREATE TABLE IF NOT EXISTS task_presets (
          task TEXT PRIMARY KEY REFERENCES tasks(id), settings TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS task_context (
          task TEXT PRIMARY KEY REFERENCES tasks(id), content TEXT NOT NULL);
      `);
      for (const row of this.db
        .prepare("SELECT id FROM tasks WHERE status='running'")
        .all())
        this.change(
          String(row.id),
          "failed",
          "服务在执行时重启，为避免重复调用，请确认后重新提交。",
        );
    } catch (error) {
      this.lock.close();
      throw error;
    }
  }

  close() {
    this.db.close();
    this.lock.close();
  }

  private transaction(action: () => void) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      action();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  create(job: Submission) {
    const id = randomUUID().replaceAll("-", "");
    const status =
      job.engine === "papers" || job.engine === "model" ? "waiting" : "queued";
    this.transaction(() => {
      this.db
        .prepare(
          "INSERT INTO tasks (id,prompt,material,engine,search,status,created,report) VALUES(?,?,?,?,?,?,?,NULL)",
        )
        .run(
          id,
          job.prompt,
          job.material,
          job.engine,
          Number(job.search),
          status,
          Date.now() / 1000,
        );
      if (job.parentId) {
        const threadId = this.threadId(job.parentId);
        this.db
          .prepare("INSERT INTO replies(task,threadId,parentId) VALUES(?,?,?)")
          .run(id, threadId, job.parentId);
        this.db
          .prepare("UPDATE threads SET archived=0 WHERE id=?")
          .run(threadId);
      } else if (job.projectId) {
        this.db
          .prepare("INSERT INTO threads(id,projectId) VALUES(?,?)")
          .run(id, job.projectId);
      }
      if (job.preset)
        this.db
          .prepare("INSERT INTO task_presets(task,settings) VALUES(?,?)")
          .run(id, JSON.stringify(job.preset));
      // Freeze exactly what will be sent before requesting approval.
      if (job.engine === "model" && job.includeContext) {
        const context = this.contextFor(job);
        if (context)
          this.db
            .prepare("INSERT INTO task_context VALUES(?,?)")
            .run(id, context);
      }
      this.event(
        id,
        "plan",
        job.preset && job.engine === "notes"
          ? "整理素材 → 编排结构 → 生成" + outputs[job.preset.format]
          : plans[job.engine].join(" → "),
      );
      this.event(
        id,
        status,
        status === "waiting" ? "等待授权" : "已加入后台队列",
      );
    });
    return id;
  }

  event(task: string, kind: string, text: string) {
    this.db
      .prepare("INSERT INTO events(task,kind,text,at) VALUES(?,?,?,?)")
      .run(task, kind, text, Date.now() / 1000);
  }

  change(
    task: string,
    status: Status,
    message: string,
    report: string | null = null,
  ) {
    this.transaction(() => {
      this.db
        .prepare("UPDATE tasks SET status=?,report=? WHERE id=?")
        .run(status, report, task);
      this.event(task, status, message);
    });
  }

  get(id: string) {
    const row = this.db.prepare("SELECT * FROM tasks WHERE id=?").get(id);
    if (!row) return;
    const preset = this.db
      .prepare("SELECT settings FROM task_presets WHERE task=?")
      .get(id)?.settings;
    const context =
      row.engine === "model" &&
      this.db.prepare("SELECT content FROM task_context WHERE task=?").get(id)
        ?.content;
    return {
      ...row,
      search: Boolean(row.search),
      ...(preset && { preset: formatPreset(preset) }),
      ...(context ? { context } : {}),
    } as Task;
  }

  private contextFor(job: Submission) {
    const thread = job.parentId ? this.threadId(job.parentId) : undefined;
    const projectId = thread
      ? this.db.prepare("SELECT projectId FROM threads WHERE id=?").get(thread)
          ?.projectId
      : job.projectId;
    const instructions = projectId
      ? this.db
          .prepare("SELECT instructions FROM projects WHERE id=?")
          .get(projectId)?.instructions
      : undefined;
    const items = instructions ? ["项目指令\n" + instructions] : [];
    if (job.parentId) {
      const previous = this.get(job.parentId);
      if (previous?.report)
        items.push(
          "上一轮任务\n" +
            previous.prompt.slice(0, 2000) +
            "\n上一轮报告（最多 12000 字符）\n" +
            previous.report.slice(0, 12000),
        );
    }
    return items.join("\n\n");
  }

  threadId(id: string) {
    return String(
      this.db.prepare("SELECT threadId FROM replies WHERE task=?").get(id)
        ?.threadId ?? id,
    );
  }

  hasReply(id: string) {
    return Boolean(
      this.db.prepare("SELECT 1 FROM replies WHERE parentId=?").get(id),
    );
  }

  status(id: string) {
    return this.db.prepare("SELECT status FROM tasks WHERE id=?").get(id)
      ?.status as Status | undefined;
  }

  unfinishedCount() {
    return Number(
      this.db
        .prepare(
          "SELECT count(*) AS n FROM tasks WHERE status IN ('queued','running','waiting')",
        )
        .get()!.n,
    );
  }

  hasProject(id: string) {
    return Boolean(
      this.db.prepare("SELECT 1 FROM projects WHERE id=?").get(id),
    );
  }

  projects() {
    return this.db
      .prepare("SELECT * FROM projects ORDER BY rowid DESC")
      .all() as Project[];
  }

  createProject(name: string, instructions: string) {
    const id = randomUUID().replaceAll("-", "");
    this.db
      .prepare("INSERT INTO projects VALUES (?,?,?)")
      .run(id, name, instructions);
    return id;
  }

  editProject(id: string, name: string, instructions: string) {
    return this.db
      .prepare("UPDATE projects SET name=?,instructions=? WHERE id=?")
      .run(name, instructions, id).changes;
  }

  organize(task: string, patch: Partial<Organization>) {
    const thread = this.threadId(task);
    this.transaction(() => {
      this.db
        .prepare("INSERT OR IGNORE INTO threads(id) VALUES(?)")
        .run(thread);
      for (const field of [
        "name",
        "starred",
        "archived",
        "projectId",
      ] as const) {
        const value = patch[field];
        if (value === undefined) continue;
        this.db
          .prepare("UPDATE threads SET " + field + "=? WHERE id=?")
          .run(typeof value === "boolean" ? Number(value) : value, thread);
      }
    });
  }

  listing(): Entry[] {
    return this.db
      .prepare(
        `
      SELECT t.id,substr(t.prompt,1,90) AS prompt,t.engine,t.status,t.created,
             coalesce(r.threadId,t.id) AS threadId,r.parentId,
             coalesce(h.name,'') AS name,h.starred,h.archived,h.projectId,
             octet_length(t.material)>0 AS hasMaterial,t.report IS NOT NULL AS hasReport,p.settings
      FROM tasks t LEFT JOIN replies r ON r.task=t.id
      LEFT JOIN threads h ON h.id=coalesce(r.threadId,t.id)
      LEFT JOIN task_presets p ON p.task=t.id
      ORDER BY t.created DESC,t.rowid DESC
    `,
      )
      .all()
      .map(
        ({ settings, ...row }) =>
          ({
            ...row,
            ...(settings ? { preset: formatPreset(settings) } : {}),
            starred: Boolean(row.starred),
            archived: Boolean(row.archived),
            hasMaterial: Boolean(row.hasMaterial),
            hasReport: Boolean(row.hasReport),
          }) as Entry,
      );
  }

  next() {
    const row = this.db
      .prepare(
        "SELECT id FROM tasks WHERE status='queued' ORDER BY created,rowid LIMIT 1",
      )
      .get();
    return row && this.get(String(row.id));
  }

  events(id: string, after = 0) {
    return this.db
      .prepare(
        "SELECT seq,kind,text,at FROM events WHERE task=? AND seq>? ORDER BY seq",
      )
      .all(id, after) as Event[];
  }
}

function formatPreset(value: unknown): Preset {
  return JSON.parse(String(value));
}
