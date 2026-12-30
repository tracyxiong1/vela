import { createContext, useContext } from "react";
import {
  outputs,
  type Detail,
  type Entry,
  type Index,
  type Mode,
  type Organization,
  type Project,
  type Preset,
  type Format,
} from "./api";

export type PageName =
  | "library"
  | "creations"
  | "favorites"
  | "archive"
  | "agents"
  | "computers"
  | "plugins"
  | "automations";
export type GalleryName = Format | "explore" | "holiday";
export type Screen =
  | { kind: "home"; gallery?: GalleryName }
  | { kind: "task" | "project"; id: string }
  | { kind: "page"; page: PageName };
export const pages: Record<PageName, string> = {
  library: "资料库",
  creations: "创作",
  favorites: "收藏夹",
  archive: "已归档",
  agents: "智能体",
  computers: "电脑",
  plugins: "插件与技能",
  automations: "自动化",
};
export function route(): Screen {
  const hash = location.hash.slice(1);
  if (/^[a-f0-9]{32}$/.test(hash)) return { kind: "task", id: hash };
  if (/^project\/[a-f0-9]{32}$/.test(hash))
    return { kind: "project", id: hash.slice(8) };
  if (hash === "explore" || hash === "holiday" || Object.hasOwn(outputs, hash))
    return { kind: "home", gallery: hash as GalleryName };
  if (Object.hasOwn(pages, hash))
    return { kind: "page", page: hash as PageName };
  return { kind: "home" };
}

export type Thread = Entry & { title: string; turns: Entry[] };
export function groupThreads(entries: Entry[]): Thread[] {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.threadId);
    if (group) group.push(entry);
    else groups.set(entry.threadId, [entry]);
  }
  return [...groups.values()].map((turns) => {
    const latest = turns[0];
    return {
      ...latest,
      title: latest.name || turns.at(-1)!.prompt,
      turns: turns.reverse(),
    };
  });
}

export type Overlay =
  | {
      kind: "search" | "help" | "keys" | "account" | "activity" | "connections";
    }
  | { kind: "project"; project?: Project; onCreated?: (id: string) => void }
  | { kind: "rename" | "move" | "share"; thread: Thread }
  | { kind: "preview"; id: string; file: "report" | "material" | "deck" }
  | { kind: "file"; name: string; value: string };

export type Agent = "auto" | Mode;
export type Seed = {
  engine?: Agent;
  prompt?: string;
  material?: string;
  search?: boolean;
  preset?: Preset;
  filename?: string;
};
export type WorkspaceState = {
  data: Index;
  threads: Thread[];
  screen: Screen;
  current?: Thread;
  project?: Project;
  modal: (value: Overlay | null) => void;
  closeNav: () => void;
  toggleNav: () => void;
  isMobile: boolean;
  create: (seed?: Seed) => void;
  open: (hash: string) => void;
  closeGallery: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
  offline: boolean;
  change: (id: string, patch: Partial<Organization>) => Promise<void>;
  mode: Agent;
  choose: (mode: Agent) => void;
};
export const Workspace = createContext<WorkspaceState | null>(null);
export function useWorkspace() {
  const state = useContext(Workspace);
  if (!state) throw Error("Missing workspace");
  return state;
}
export const seedFrom = (job: Detail): Seed => ({
  engine: job.engine,
  prompt: job.prompt,
  material: job.material,
  search: !!job.search,
  preset: job.preset,
});
