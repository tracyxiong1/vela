import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import type { Event, Job, Status, Submission, Task } from "@vela/shared";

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
      this.event(id, "plan", plans[job.engine].join(" → "));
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
    return row ? ({ ...row, search: Boolean(row.search) } as Task) : undefined;
  }

  listing() {
    return this.db
      .prepare(
        "SELECT id,substr(prompt,1,90) AS prompt,engine,status,created FROM tasks ORDER BY created DESC,rowid DESC",
      )
      .all() as Job[];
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
