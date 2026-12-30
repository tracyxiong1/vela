import { fork, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Task } from "@vela/shared";
import type { Message } from "./engine/worker.ts";
import type { Store } from "./store.ts";

function environment(job: Task, cwd: string) {
  const env: NodeJS.ProcessEnv = {
    HOME: cwd,
    TMPDIR: cwd,
    PATH: process.env.PATH,
    LANG: "C.UTF-8",
  };
  if (job.engine === "model") {
    env.DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
    env.DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || undefined;
  }
  if (job.engine === "papers" || (job.engine === "model" && job.search)) {
    env.NODE_USE_ENV_PROXY = "1";
    for (const name of [
      "HTTPS_PROXY",
      "https_proxy",
      "NO_PROXY",
      "no_proxy",
      "SSL_CERT_FILE",
      "NODE_EXTRA_CA_CERTS",
    ])
      env[name] = process.env[name];
  }
  return env;
}

// Workers have a private process group so cancellation also stops the nested dsh runtime.
function terminate(child: ChildProcess) {
  if (!child.pid) return;
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
  }
}

export class Queue {
  private readonly store: Store;
  private readonly root: string;
  private readonly timeout: number;
  private active?: {
    id: string;
    child: ChildProcess;
    finished: Promise<void>;
    stopped: boolean;
  };
  private closing = false;

  constructor(store: Store, root: string, timeout = 240_000) {
    this.store = store;
    this.root = root;
    this.timeout = timeout;
  }

  start() {
    if (this.closing || this.active) return;
    const job = this.store.next();
    if (!job) return;
    const { id } = job;
    this.store.change(id, "running", "已启动独立工作区");
    let cwd: string | undefined;
    let child: ChildProcess;
    try {
      cwd = mkdtempSync(join(this.root, id + "-"));
      child = fork(new URL("./engine/worker.ts", import.meta.url), [], {
        cwd,
        detached: true,
        execArgv: [],
        env: environment(job, cwd),
        stdio: ["ignore", "ignore", "ignore", "ipc"],
      });
    } catch {
      if (cwd) rmSync(cwd, { recursive: true, force: true });
      this.store.change(id, "failed", "工作进程启动失败");
      setImmediate(() => this.start());
      return;
    }
    const directory = cwd;
    const { promise, resolve } = Promise.withResolvers<void>();
    const current = { id, child, finished: promise, stopped: false };
    this.active = current;
    const timer = setTimeout(() => {
      if (current.stopped) return;
      current.stopped = true;
      this.store.change(id, "failed", "执行超过 4 分钟，已终止。");
      terminate(child);
    }, this.timeout);
    let result: Message | undefined;
    child.on("message", (msg: Message) => {
      if (current.stopped) return;
      if (msg.kind === "tool" || msg.kind === "plan")
        this.store.event(id, msg.kind, msg.text);
      else result = msg;
    });
    child.on("error", () => {
      terminate(child);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      try {
        if (code !== 0) terminate(child);
        rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
        if (!current.stopped) {
          if (code === 0 && result?.kind === "result")
            this.store.change(id, "done", "已保存交付物", result.text);
          else
            this.store.change(
              id,
              "failed",
              result?.kind === "error" ? result.text : "工作进程异常结束",
            );
        }
      } finally {
        this.active = undefined;
        resolve();
        this.start();
      }
    });
    child.send(job);
  }

  cancel(id: string) {
    this.store.change(id, "cancelled", "已中止任务");
    if (this.active?.id === id) {
      this.active.stopped = true;
      terminate(this.active.child);
    }
  }

  async close() {
    this.closing = true;
    if (this.active) {
      this.active.stopped = true;
      terminate(this.active.child);
      await this.active.finished;
    }
  }
}
