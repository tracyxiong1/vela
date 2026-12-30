import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { serveStatic } from "@hono/node-server/serve-static";
import type { HttpBindings } from "@hono/node-server";
import {
  ended,
  outputs,
  slideThemes,
  slideLengths,
  aspectRatios,
  shotDurations,
  genres,
  type Detail,
  type Index,
  type Submission,
} from "@vela/shared";
import { z } from "zod";
import type { Store } from "./store.ts";
import type { Queue } from "./queue.ts";

const uid = z.string().regex(/^[0-9a-f]{32}$/);
const project = z.strictObject({
  name: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(2500).default(""),
});
const organize = z.strictObject({
  name: z.string().trim().min(1).max(180).optional(),
  starred: z.boolean().optional(),
  archived: z.boolean().optional(),
  projectId: uid.nullable().optional(),
});
const submission = z.strictObject({
  engine: z.enum(["notes", "csv", "papers", "model"]),
  prompt: z.string().trim().min(1).max(8000),
  material: z.string().trim().max(50000).default(""),
  search: z.boolean().default(false),
  projectId: uid.optional(),
  parentId: uid.optional(),
  includeContext: z.boolean().optional(),
  preset: z
    .strictObject({
      format: z.enum(Object.keys(outputs) as Array<keyof typeof outputs>),
      theme: z.enum(slideThemes).optional(),
      length: z.enum(slideLengths).optional(),
      ratio: z.enum(aspectRatios).optional(),
      seconds: z.literal(shotDurations).optional(),
      genre: z.enum(genres).optional(),
    })
    .optional(),
});
const web = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function createApp(
  store: Store,
  queue: Queue,
  key: string,
  model: boolean,
  shutdown: AbortSignal,
) {
  const app = new Hono<{ Bindings: HttpBindings }>();
  const expected = Buffer.from("Bearer " + key);
  app.use("*", async (c, next) => {
    if (
      !key &&
      (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(
        c.req.header("host") ?? "",
      ) ||
        !loopback.has(c.env.incoming.socket.remoteAddress ?? ""))
    )
      return c.text("Set VELA_KEY for remote access", 403);
    if (c.req.method === "POST") {
      if (c.req.header("x-vela") !== "1")
        return c.json({ detail: "缺少请求标记" }, 403);
      if (
        c.req.header("transfer-encoding") ||
        Number(c.req.header("content-length")) > 400000
      )
        return c.json({ detail: "请求过大" }, 413);
    }
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    );
    if (c.req.path.startsWith("/api/")) c.header("Cache-Control", "no-store");
  });

  app.use("/api/*", async (c, next) => {
    if (key) {
      const actual = Buffer.from(c.req.header("authorization") ?? "");
      if (
        expected.length !== actual.length ||
        !timingSafeEqual(expected, actual)
      )
        return c.json({ detail: "请输入工作区访问密钥" }, 401);
    }
    await next();
  });

  app.post("/api/projects/:id?", async (c) => {
    const parsed = project.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json({ detail: "请检查项目名称和指令长度" }, 422);
    const { name, instructions } = parsed.data;
    const id = c.req.param("id");
    if (!id)
      return c.json({ id: store.createProject(name, instructions) }, 201);
    if (!store.editProject(id, name, instructions))
      return c.json({ detail: "项目不存在" }, 404);
    return c.json({ id });
  });
  const tasks = app.basePath("/api/tasks");
  tasks.get("/", (c) =>
    c.json({
      tasks: store.listing(),
      projects: store.projects(),
      model,
      private: Boolean(key),
    } satisfies Index),
  );

  tasks.post("/", async (c) => {
    const parsed = submission.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json({ detail: "请检查任务模式、内容和附件长度" }, 422);
    const job: Submission = parsed.data;
    if (job.preset) {
      const { format, length, theme, ratio, seconds, genre } = job.preset;
      if (
        (job.engine !== "notes" && job.engine !== "model") ||
        ((length || theme) && format !== "slides") ||
        ((ratio || seconds || genre) && format !== "video")
      )
        return c.json({ detail: "请检查创作类型和任务模式" }, 422);
    }
    if (job.parentId) {
      const parent = store.status(job.parentId);
      if (!parent) return c.json({ detail: "原任务不存在" }, 404);
      if (job.projectId || !ended(parent) || store.hasReply(job.parentId))
        return c.json({ detail: "请在最新的任务完成后继续" }, 409);
    }
    if (job.projectId && !store.hasProject(job.projectId))
      return c.json({ detail: "项目不存在" }, 404);
    if (job.search && job.engine !== "model")
      return c.json({ detail: "仅模型任务支持额外检索" }, 422);
    if (job.includeContext && job.engine !== "model")
      return c.json({ detail: "只有模型任务可以附带上下文" }, 422);
    if (job.engine === "model" && !model)
      return c.json({ detail: "服务端未启用 DeepSeek Harness" }, 409);
    if (job.engine === "papers" && (job.material || job.prompt.length > 240))
      return c.json({ detail: "文献检索只接受 240 字以内的关键词" }, 422);
    if (store.unfinishedCount() >= 32)
      return c.json({ detail: "队列已满，请先处理已有任务" }, 429);
    const id = store.create(job);
    queue.start();
    return c.json({ id }, 201);
  });

  tasks.get("/:id", (c) => {
    const job = store.get(c.req.param("id"));
    if (!job) return c.json({ detail: "任务不存在" }, 404);
    return c.json({
      ...job,
      search: job.search ? 1 : 0,
      events: store.events(job.id),
    } satisfies Detail);
  });

  tasks.get("/:id/events", (c) => {
    const id = c.req.param("id");
    if (!store.status(id)) return c.json({ detail: "任务不存在" }, 404);
    let after = Number(c.req.query("after") ?? 0);
    if (!Number.isSafeInteger(after) || after < 0)
      return c.json({ detail: "无效事件序号" }, 422);
    c.header("X-Accel-Buffering", "no");
    return streamSSE(c, async (stream) => {
      let ticks = 0;
      await stream.write(": connected\n\n");
      while (!stream.aborted && !shutdown.aborted) {
        const rows = store.events(id, after);
        const terminal = ended(store.status(id)!);
        for (const row of rows) {
          await stream.writeSSE({
            id: String(row.seq),
            data: JSON.stringify(row),
          });
          after = row.seq;
        }
        if (terminal) return;
        if (++ticks % 40 === 0) await stream.write(": keep-alive\n\n");
        await stream.sleep(300);
      }
    });
  });

  tasks.post("/:id/organize", async (c) => {
    const id = c.req.param("id");
    if (!store.status(id)) return c.json({ detail: "任务不存在" }, 404);
    const parsed = organize.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ detail: "检查任务名称或项目" }, 422);
    const { projectId } = parsed.data;
    if (projectId && !store.hasProject(projectId))
      return c.json({ detail: "项目不存在" }, 404);
    store.organize(id, parsed.data);
    return c.json({ id });
  });

  tasks.post("/:id/:action", (c) => {
    const { id, action } = c.req.param();
    const job = store.get(id);
    if (!job) return c.json({ detail: "任务不存在" }, 404);
    if (action !== "approve" && action !== "cancel")
      return c.json({ detail: "无效操作" }, 422);
    if (ended(job.status) || (action === "approve" && job.status !== "waiting"))
      return c.json({ detail: "任务状态已改变，请刷新" }, 409);
    if (action === "approve") {
      store.change(id, "queued", "已授权，等待执行");
      queue.start();
      return c.json({ status: "queued" });
    }
    queue.cancel(id);
    return c.json({ status: "cancelled" });
  });

  tasks.get("/:id/download", (c) => {
    const job = store.get(c.req.param("id"));
    if (!job?.report) return c.json({ detail: "尚无交付物" }, 404);
    return c.body(job.report, 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="vela-' + job.id.slice(0, 8) + '.md"',
    });
  });
  if (existsSync(web)) app.get("*", serveStatic({ root: web }));
  return app;
}
