import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { serveStatic } from "@hono/node-server/serve-static";
import type { HttpBindings } from "@hono/node-server";
import { ended, type Detail, type Index, type Submission } from "@vela/shared";
import { z } from "zod";
import type { Store } from "./store.ts";
import type { Queue } from "./queue.ts";

const submission = z.strictObject({
  engine: z.enum(["notes", "csv", "papers", "model"]),
  prompt: z.string().trim().min(1).max(8000),
  material: z.string().trim().max(50000).default(""),
  search: z.boolean().default(false),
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

  const tasks = app.basePath("/api/tasks");
  tasks.get("/", (c) =>
    c.json({
      tasks: store.listing(),
      model,
      private: Boolean(key),
    } satisfies Index),
  );

  tasks.post("/", async (c) => {
    const parsed = submission.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success)
      return c.json({ detail: "请检查任务模式、内容和附件长度" }, 422);
    const job: Submission = parsed.data;
    if (job.search && job.engine !== "model")
      return c.json({ detail: "仅模型任务支持额外检索" }, 422);
    if (job.engine === "model" && !model)
      return c.json({ detail: "服务端未启用 DeepSeek Harness" }, 409);
    if (job.engine === "papers" && (job.material || job.prompt.length > 240))
      return c.json({ detail: "文献检索只接受 240 字以内的关键词" }, 422);
    if (store.listing().filter((row) => !ended(row.status)).length >= 32)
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
    if (!store.get(id)) return c.json({ detail: "任务不存在" }, 404);
    let after = Number(c.req.query("after") ?? 0);
    if (!Number.isSafeInteger(after) || after < 0)
      return c.json({ detail: "无效事件序号" }, 422);
    c.header("X-Accel-Buffering", "no");
    return streamSSE(c, async (stream) => {
      let ticks = 0;
      await stream.write(": connected\n\n");
      while (!stream.aborted && !shutdown.aborted) {
        const rows = store.events(id, after);
        const terminal = ended(store.get(id)!.status);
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
