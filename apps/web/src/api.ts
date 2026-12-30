import {
  ended,
  statuses,
  type Detail,
  type Event,
  type Status,
  type Submission,
  type Organization,
  type Project,
} from "@vela/shared";
export * from "@vela/shared";

async function api(path: string, options: RequestInit) {
  const response = await fetch("/api" + path, {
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
export function request(path = "", options: RequestInit = {}) {
  return api("/tasks" + path, options);
}
export async function organize(id: string, patch: Partial<Organization>) {
  await request("/" + id + "/organize", {
    method: "POST",
    body: JSON.stringify(patch),
  });
}
export async function saveProject({
  id,
  name,
  instructions,
}: Project): Promise<{ id: string }> {
  return (
    await api("/projects" + (id ? "/" + id : ""), {
      method: "POST",
      body: JSON.stringify({ name, instructions }),
    })
  ).json();
}
export function post(path: "", body: Submission): Promise<{ id: string }>;
export function post(path: string): Promise<{ status: Status }>;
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
          // Fetch the final task and its report together after the SSE stream ends.
          if (!ended(current.status)) update(current);
        }
      }
    } catch {
      if (signal.aborted) return;
      offline(true);
      await new Promise((resolve) => setTimeout(resolve, 1800));
    }
  }
}
