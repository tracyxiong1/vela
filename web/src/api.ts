export const modes = {
  notes: "文本整理",
  csv: "数据分析",
  papers: "文献检索",
  model: "DeepSeek Agent",
};
export const statuses = {
  waiting: "待审批",
  queued: "排队中",
  running: "执行中",
  cancelled: "已中止",
  done: "已完成",
  failed: "未完成",
};
export type Mode = keyof typeof modes;
export type Status = keyof typeof statuses;
export type Job = {
  id: string;
  prompt: string;
  engine: Mode;
  status: Status;
  created: number;
};
export type Event = { seq: number; kind: string; text: string; at: number };
export type Detail = Job & {
  report: string | null;
  events: Event[];
  material: string;
  search: boolean;
};
export type Index = { tasks: Job[]; model: boolean; private: boolean };

export async function request(path = "", options: RequestInit = {}) {
  const response = await fetch("/api/tasks" + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Vela": "1",
      Authorization:
        "Bearer " + (sessionStorage.getItem("vela-key") || "local"),
    },
  });
  if (response.status === 401) window.dispatchEvent(new window.Event("locked"));
  if (!response.ok) {
    const info = await response.json().catch(() => ({}));
    throw Error(
      typeof info.detail === "string"
        ? info.detail
        : "请求失败，请检查输入和连接",
    );
  }
  return response;
}
export async function post(path: string, body: unknown = {}) {
  return (
    await request(path, { method: "POST", body: JSON.stringify(body) })
  ).json();
}
export async function download(id: string) {
  const file = await (await request("/" + id + "/download")).blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = "vela-" + id.slice(0, 8) + ".md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export const ended = (status: Status) =>
  ["failed", "done", "cancelled"].includes(status);

export async function watch(
  id: string,
  signal: AbortSignal,
  update: (job: Detail) => void,
  offline: (state: boolean) => void,
) {
  let current: Detail | undefined;
  while (!signal.aborted) {
    try {
      const path = "/" + id;
      if (!current || ended(current.status)) {
        const response = await request(path, { signal });
        const job: Detail = await response.json();
        update(job);
        offline(false);
        if (ended(job.status)) return;
        current = job;
      }
      const last = current.events.at(-1)?.seq || 0;
      const stream = await request(path + "/events?after=" + last, { signal });
      const reader = stream
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
      let buf = "";
      offline(false);
      while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += value;
        const blocks = buf.split("\n\n");
        buf = blocks.pop()!;
        for (const block of blocks) {
          const line = block.split("\n").find((x) => x.startsWith("data: "));
          if (!line) continue;
          const event: Event = JSON.parse(line.slice(6));
          const status: Status = Object.hasOwn(statuses, event.kind)
            ? (event.kind as Status)
            : current.status;
          current = { ...current, status, events: [...current.events, event] };
          update(current);
        }
      }
    } catch {
      if (signal.aborted) return;
      offline(true);
      await new Promise((resolve) => setTimeout(resolve, 1800));
    }
  }
}
