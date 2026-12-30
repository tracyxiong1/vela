import { serve } from "@hono/node-server";
import { once } from "node:events";
import { resolve } from "node:path";
import { createApp } from "./app.ts";
import { Store } from "./store.ts";
import { Queue } from "./queue.ts";

export async function listen({
  port = Number(process.env.PORT || 8000),
  hostname = process.env.HOST || "127.0.0.1",
  root = resolve(process.env.VELA_DATA || "data"),
  key = process.env.VELA_KEY || "",
  timeout = 240000,
} = {}) {
  if (key && (!/^[ -~]{24,}$/.test(key) || key.trim() !== key))
    throw Error("VELA_KEY 至少需要 24 位可打印 ASCII 字符，首尾不能留空格");
  if (!key && !["127.0.0.1", "::1", "localhost"].includes(hostname))
    throw Error("远程访问需要 VELA_KEY");
  const store = new Store(root);
  const queue = new Queue(store, root, timeout);
  const shutdown = new AbortController();
  const app = createApp(
    store,
    queue,
    key,
    Boolean(process.env.DEEPSEEK_API_KEY),
    shutdown.signal,
  );
  try {
    const server = serve({
      fetch: app.fetch,
      port,
      hostname,
      overrideGlobalObjects: false,
    });
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("未获取到监听地址");
    queue.start();
    return {
      url: `http://${hostname === "::1" ? "[::1]" : hostname}:${address.port}`,
      async close() {
        shutdown.abort();
        const closed = new Promise<void>((resolve) =>
          server.close(() => resolve()),
        );
        await queue.close();
        await closed;
        store.close();
      },
    };
  } catch (error) {
    store.close();
    throw error;
  }
}
