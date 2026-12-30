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
export type Index = { tasks: Job[]; model: boolean; private: boolean };
export const ended = (status: Status) =>
  ["failed", "done", "cancelled"].includes(status);

export type Submission = {
  engine: Mode;
  prompt: string;
  material: string;
  search: boolean;
};
export type Task = Job & Submission & { report: string | null };
// Existing clients receive SQLite flags as 0 or 1 on the wire.
export type Detail = Omit<Task, "search"> & { search: 0 | 1; events: Event[] };
