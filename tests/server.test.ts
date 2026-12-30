import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { listen } from "../apps/server/src/server.ts";
import { Store } from "../apps/server/src/store.ts";
import { ended, type Detail, type Status } from "../packages/shared/index.ts";
import { provider } from "./provider.ts";

let root: string;
let server: Awaited<ReturnType<typeof listen>>;
let fixture: Awaited<ReturnType<typeof provider>> | undefined;
let headers: Record<string, string>;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "vela-test-"));
  headers = { "Content-Type": "application/json", "X-Vela": "1" };
  for (const key of ["VELA_KEY", "DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL"])
    vi.stubEnv(key, undefined);
  server = await listen({ root, port: 0, hostname: "127.0.0.1" });
});
afterEach(async () => {
  await server.close();
  fixture?.close();
  fixture = undefined;
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

async function restart(options: { key?: string; timeout?: number } = {}) {
  await server.close();
  server = await listen({ root, port: 0, hostname: "127.0.0.1", ...options });
}

async function withModel(...answers: (string | null)[]) {
  fixture = await provider(...answers);
  vi.stubEnv("DEEPSEEK_API_KEY", "fixture");
  vi.stubEnv("DEEPSEEK_BASE_URL", fixture.url);
  await restart();
  return fixture;
}

function api(path = "", body?: unknown) {
  return fetch(
    server.url + "/api/tasks" + path,
    body === undefined
      ? { headers }
      : { headers, method: "POST", body: JSON.stringify(body) },
  );
}
async function submit(
  engine = "notes",
  prompt = "下周需要开会。",
  material = "",
) {
  const response = await api("", { engine, prompt, material });
  expect(response.status).toBe(201);
  return "/" + (await response.json()).id;
}
async function detail(path: string): Promise<Detail> {
  return (await api(path)).json();
}
async function wait(path: string, status: Status = "done") {
  return vi.waitFor(
    async () => {
      const job = await detail(path);
      if (!ended(job.status)) throw Error("pending");
      expect(job.status, JSON.stringify(job.events)).toBe(status);
      return job;
    },
    { timeout: 18000, interval: 75 },
  );
}

test("CSV, SSE cursor, download and persisted history", async () => {
  const path = await submit("csv", "统计", '城市,订单\n"苏,州",12\n杭州,16');
  const job = await wait(path);
  expect(job.report).toContain("14.00");
  expect(job.search).toBe(0);
  const replay = await (
    await api(path + "/events?after=" + job.events.at(-2)!.seq)
  ).text();
  expect(replay.match(/data: /g)).toHaveLength(1);
  expect(replay).toContain("done");
  expect((await api(path + "/events?after=-1")).status).toBe(422);
  expect(await (await api(path + "/download")).text()).toEqual(job.report);
  expect((await api(path + "/cancel", {})).status).toBe(409);
  await restart();
  expect(await detail(path)).toEqual(job);
});

test("pending approval survives restart and cannot run after cancellation", async () => {
  const path = await submit("papers", "human computer interaction");
  await restart();
  expect((await detail(path)).status).toBe("waiting");
  expect((await api(path + "/download")).status).toBe(404);
  expect((await api(path + "/cancel", {})).ok).toBe(true);
  expect((await api(path + "/approve", {})).status).toBe(409);
});

test("API boundaries", async () => {
  const key = "x".repeat(32);
  await restart({ key });
  expect((await api()).status).toBe(401);
  headers.Authorization = "Bearer " + key;
  expect((await api()).ok).toBe(true);
  expect((await api("", { engine: "model", prompt: "go" })).status).toBe(409);
  for (const invalid of [
    { prompt: " " },
    { prompt: "ok", extra: true },
    { prompt: "abc", search: true },
    { engine: "papers", prompt: "a".repeat(241) },
  ])
    expect((await api("", { engine: "notes", ...invalid })).status).toBe(422);
  expect((await api("/fake/download")).status).toBe(404);
  expect((await api("", { prompt: "x".repeat(400000) })).status).toBe(413);
  delete headers["X-Vela"];
  expect((await api("", {})).status).toBe(403);
});

test("rejects a non-local host without a workspace key", async () => {
  const status = await new Promise<number | undefined>((resolve, reject) => {
    request(
      server.url + "/api/tasks",
      { headers: { Host: "example.com" } },
      (r) => {
        r.resume();
        resolve(r.statusCode);
      },
    )
      .on("error", reject)
      .end();
  });
  expect(status).toBe(403);
  await expect(listen({ root, port: 0, hostname: "0.0.0.0" })).rejects.toThrow(
    "VELA_KEY",
  );
});

test("exclusive queue, interrupted task recovery and queued task continuation", async () => {
  expect(() => new Store(root)).toThrow("VELA_DATA");
  await server.close();
  const store = new Store(root);
  const input = {
    engine: "notes" as const,
    prompt: "hello",
    material: "",
    search: false,
  };
  const interrupted = store.create(input);
  store.change(interrupted, "running", "started");
  const queued = store.create(input);
  store.close();
  server = await listen({ root, port: 0, hostname: "127.0.0.1" });
  expect((await detail("/" + interrupted)).status).toBe("failed");
  await wait("/" + queued);
});

test("continues after invalid data", async () => {
  const bad = await submit("csv", "no columns");
  const good = await submit();
  await wait(bad, "failed");
  expect((await wait(good)).report).toContain("开会");
});

test("approvals, real dsh, shared session, no native tools, workspace cleanup", async () => {
  const mock = await withModel(
    '{"plan":["整理","复核"],"tool":"outline"}',
    "# 会议安排",
  );
  const path = await submit("model", "安排会议");
  expect((await detail(path)).status).toBe("waiting");
  expect(mock.calls).toHaveLength(0);
  expect((await api(path + "/approve", {})).ok).toBe(true);
  expect((await api(path + "/approve", {})).status).toBe(409);
  const job = await wait(path);
  expect(job.report).toContain("会议安排");
  expect(mock.calls).toHaveLength(2);
  expect(mock.calls.every((c) => !c.tools?.length)).toBe(true);
  expect(JSON.stringify(mock.calls[1].messages)).toContain("行动项候选");
  expect(job.events.some((e) => e.text.includes("行动词"))).toBe(true);
  expect(readdirSync(root).some((name) => name.startsWith(job.id))).toBe(false);
});

test("forbidden tool ends model task without search", async () => {
  const mock = await withModel(
    '{"plan":["检索"],"tool":"papers","query":"example"}',
  );
  const path = await submit("model", "test");
  await api(path + "/approve", {});
  const job = await wait(path, "failed");
  expect(mock.calls).toHaveLength(1);
  expect(job.events.some((e) => e.text.includes("Crossref"))).toBe(false);
});

test("cancelling a running task ends the model request and starts the next task", async () => {
  const mock = await withModel(null);
  const path = await submit("model", "test");
  await api(path + "/approve", {});
  await vi.waitFor(() => expect(mock.calls).toHaveLength(1), {
    timeout: 15000,
  });
  const next = await submit();
  expect((await detail(next)).status).toBe("queued");
  expect((await api(path + "/cancel", {})).ok).toBe(true);
  await wait(path, "cancelled");
  await wait(next);
  expect((await api(path + "/download")).status).toBe(404);
  await vi.waitFor(() => expect(mock.disconnected()).toBe(true));
});

test("execution timeout and unfinished task limit", async () => {
  await restart({ timeout: 1 });
  const job = await wait(await submit(), "failed");
  expect(job.events.at(-1)?.text).toContain("已终止");
  for (let i = 0; i < 32; i++) await submit("papers");
  expect((await api("", { engine: "notes", prompt: "test" })).status).toBe(429);
});

test("projects and follow-ups keep the original task URL, metadata and approval boundaries", async () => {
  const project = { name: "产品周会", instructions: "按日期列出行动项" };
  const response = await fetch(server.url + "/api/projects", {
    method: "POST",
    headers,
    body: JSON.stringify(project),
  });
  expect(response.status).toBe(201);
  const { id: projectId } = await response.json();
  const base = { engine: "notes", prompt: "需要跟进" };
  expect((await api("", { ...base, projectId: "a".repeat(32) })).status).toBe(
    404,
  );
  const { id } = await (await api("", { ...base, projectId })).json();
  await wait("/" + id);
  const next = { parentId: id, engine: "papers", prompt: "city design" };
  const { id: reply } = await (await api("", next)).json();
  expect((await detail("/" + reply)).status).toBe("waiting");
  expect((await api("", next)).status).toBe(409);
  expect((await api("", { ...base, parentId: reply })).status).toBe(409);
  expect(
    (await api("/" + id + "/organize", { name: "跟进", starred: true })).ok,
  ).toBe(true);
  expect((await api("/" + id + "/organize", { status: "done" })).status).toBe(
    422,
  );
  await restart();
  const index = await (await api()).json();
  expect(index.projects).toEqual([{ ...project, id: projectId }]);
  expect(index.tasks[0]).toMatchObject({
    id: reply,
    parentId: id,
    threadId: id,
    starred: true,
    name: "跟进",
    projectId,
  });
  expect(index.tasks[1]).toMatchObject({ id, starred: true, projectId });
  expect(
    (await api("/" + reply + "/organize", { projectId: null, archived: true }))
      .ok,
  ).toBe(true);
  expect((await (await api()).json()).tasks[1]).toMatchObject({
    archived: true,
    projectId: null,
  });
  expect((await detail("/" + id)).report).toContain("跟进");
});

test("creative presets generate local Markdown and preserve page limits across restarts", async () => {
  const preset = { format: "slides", length: "4–6" };
  const task = {
    engine: "notes",
    prompt: "销售回顾",
    preset,
    material: Array.from({ length: 9 }, (_, i) => "月度材料 " + (i + 1)).join(
      "\n",
    ),
  };
  for (const override of [
    { engine: "papers" },
    { engine: "csv" },
    { preset: { ...preset, format: "design" } },
    { preset: { format: "unknown" } },
    { includeContext: true },
  ]) {
    expect((await api("", { ...task, ...override })).status).toBe(422);
  }
  const { id } = await (await api("", task)).json();
  const job = await wait("/" + id);
  expect(job.report?.match(/^## /gm)).toHaveLength(6);
  expect(job.report?.match(/月度材料/g)).toHaveLength(9);
  expect(job.report).toContain("幻灯片大纲");
  await restart();
  expect((await detail("/" + id)).preset).toEqual(preset);
  expect((await (await api()).json()).tasks[0]).toMatchObject({
    preset,
    hasReport: true,
    hasMaterial: true,
  });
});

test("a model follow-up waits for approval with an immutable, optional context preview", async () => {
  const mock = await withModel(
    '{"plan":["准备内容"],"tool":"none"}',
    "# 视频分镜",
  );
  const project = { name: "设计", instructions: "沿用品牌配色" };
  const projects = server.url + "/api/projects";
  const { id: projectId } = await (
    await fetch(projects, {
      method: "POST",
      headers,
      body: JSON.stringify(project),
    })
  ).json();
  const { id: parentId } = await (
    await api("", {
      projectId,
      engine: "notes",
      prompt: "产品发布会，周五起草首版。",
    })
  ).json();
  const initial = await wait("/" + parentId);
  const next = {
    engine: "model",
    prompt: "做个短片",
    preset: { format: "video" },
  };
  const { id } = await (
    await api("", { ...next, parentId, includeContext: true })
  ).json();
  const { status, context } = await detail("/" + id);
  expect(status).toBe("waiting");
  expect(context).toContain(initial.report);
  expect(context).toContain(project.instructions);
  expect(
    (
      await fetch(projects + "/" + projectId, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...project, instructions: "修改后的要求" }),
      })
    ).ok,
  ).toBe(true);
  const { id: withoutContext } = await (
    await api("", { ...next, projectId })
  ).json();
  expect((await detail("/" + withoutContext)).context).toBeUndefined();
  await restart();
  expect((await detail("/" + id)).context).toBe(context);
  expect(mock.calls).toHaveLength(0);
  expect((await api("/" + id + "/approve", {})).ok).toBe(true);
  await wait("/" + id);
  expect(mock.calls).toHaveLength(2);
  const input = JSON.stringify(mock.calls[0].messages);
  expect(input).toContain("视频分镜");
  expect(input).toContain("沿用品牌配色");
  expect(input).toContain("周五起草首版");
  expect(input).not.toContain("修改后的要求");
  expect((await detail("/" + withoutContext)).status).toBe("waiting");
});

test("opens the original two-table workspace without rewriting tasks or replaying completed jobs", async () => {
  await server.close();
  const legacy = join(root, "legacy");
  mkdirSync(legacy);
  const db = new DatabaseSync(join(legacy, "vela.sqlite3"));
  const id = "b".repeat(32);
  db.exec(`CREATE TABLE tasks(id TEXT PRIMARY KEY,prompt TEXT,material TEXT,engine TEXT,search INTEGER,status TEXT,created REAL,report TEXT);
   CREATE TABLE events(seq INTEGER PRIMARY KEY,task TEXT,kind TEXT,text TEXT,at REAL);`);
  db.prepare("INSERT INTO tasks VALUES (?,?,?,'notes',0,'done',1,?)").run(
    id,
    "旧任务",
    "原始内容",
    "# 原有交付物",
  );
  db.prepare("INSERT INTO events VALUES (7,?,'done','原始事件',1)").run(id);
  db.close();
  server = await listen({ root: legacy, port: 0, hostname: "127.0.0.1" });
  const original = await detail("/" + id);
  expect(original.report).toBe("# 原有交付物");
  expect(original.events).toEqual([
    { seq: 7, text: "原始事件", kind: "done", at: 1 },
  ]);
  expect((await (await api()).json()).tasks[0]).toMatchObject({
    threadId: id,
    parentId: null,
    starred: false,
    hasMaterial: true,
    hasReport: true,
    projectId: null,
  });
  const reply = await api("", {
    parentId: id,
    engine: "notes",
    prompt: "整理新需求",
  });
  expect(reply.status).toBe(201);
  await wait("/" + (await reply.json()).id);
  expect(await detail("/" + id)).toEqual(original);
});
test("video parameters are validated and determine local scene timing", async () => {
  const base = { engine: "notes", prompt: "咖啡制作过程" };
  const preset = {
    format: "video",
    genre: "讲解视频",
    ratio: "16:9",
    seconds: 30,
  };
  for (const bad of [
    { ...preset, format: "website" },
    { ...preset, theme: "柔光提案" },
    { ...preset, seconds: 24 },
    { ...preset, ratio: "2:3" },
  ]) {
    expect((await api("", { ...base, preset: bad })).status).toBe(422);
  }
  const { id } = await (await api("", { ...base, preset })).json();
  const job = await wait("/" + id);
  expect(job.preset).toEqual(preset);
  expect(job.report).toContain("讲解视频 · 16:9 · 30 秒");
  expect(job.report).toContain("24–30 秒");
});
