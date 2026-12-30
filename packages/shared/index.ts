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
export const outputs = {
  slides: "幻灯片大纲",
  website: "网站方案",
  game: "游戏设计方案",
  video: "视频分镜",
  design: "设计简报",
  app: "移动应用方案",
  audio: "音频脚本",
};
export type Format = keyof typeof outputs;
export const slideThemes = [
  "典雅墨绿",
  "创意思维",
  "品牌杂志",
  "柔光提案",
  "系统思考",
  "年度回顾",
  "现代蓝图",
  "大胆提案",
  "结构规划",
  "演示技巧",
  "独立出版",
  "晨间习惯",
] as const;
export const slideLengths = ["4–6", "8–12", "12–16"] as const;
export const aspectRatios = ["9:16", "16:9", "1:1"] as const;
export const shotDurations = [5, 15, 30] as const;
export const genres = ["经典", "产品广告", "讲解视频", "AI 短剧"] as const;
export type Preset = {
  format: Format;
  theme?: (typeof slideThemes)[number];
  length?: (typeof slideLengths)[number];
  ratio?: (typeof aspectRatios)[number];
  seconds?: (typeof shotDurations)[number];
  genre?: (typeof genres)[number];
};
export type Job = {
  id: string;
  prompt: string;
  engine: Mode;
  status: Status;
  created: number;
  preset?: Preset;
};
export type Event = { seq: number; kind: string; text: string; at: number };
export type Index = {
  tasks: Entry[];
  projects: Project[];
  model: boolean;
  private: boolean;
};
export const ended = (status: Status) =>
  ["failed", "done", "cancelled"].includes(status);

export type Submission = {
  engine: Mode;
  prompt: string;
  material: string;
  search: boolean;
  projectId?: string;
  parentId?: string;
  preset?: Preset;
  includeContext?: boolean;
};
export type Task = Job &
  Submission & { report: string | null; context?: string };
// Existing clients receive SQLite flags as 0 or 1 on the wire.
export type Detail = Omit<Task, "search"> & { search: 0 | 1; events: Event[] };

export type Project = { id: string; name: string; instructions: string };
export type Organization = {
  name: string;
  starred: boolean;
  archived: boolean;
  projectId: string | null;
};
export type Entry = Job &
  Organization & {
    threadId: string;
    parentId: string | null;
    hasMaterial: boolean;
    hasReport: boolean;
  };
