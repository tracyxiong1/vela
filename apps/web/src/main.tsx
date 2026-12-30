import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LoaderCircle } from "lucide-react";
import { organize, request, type Index } from "./api";
import {
  groupThreads,
  pages,
  route,
  Workspace,
  type Agent,
  type Overlay,
  type Seed,
  type WorkspaceState,
} from "./workspace";
import { errorText, useMedia, Wordmark } from "./ui";
import { Header, Sidebar } from "./Navigation";
import { Home } from "./Composer";
import { TaskView } from "./TaskView";
import { Page, ProjectView } from "./Pages";
import { Dialogs } from "./Dialogs";
import "./style.css";

function Login({ refresh }: { refresh: () => Promise<void> }) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="center">
      <form
        className="login"
        onSubmit={async (e) => {
          e.preventDefault();
          sessionStorage.setItem(
            "vela-key",
            String(new FormData(e.currentTarget).get("key")),
          );
          setBusy(true);
          await refresh();
          setBusy(false);
          setError(true);
        }}
      >
        <Wordmark />
        <h1>进入 Vela 工作区</h1>
        <input
          className="field"
          autoFocus
          autoComplete="current-password"
          name="key"
          placeholder="工作区访问密钥"
          aria-label="工作区访问密钥"
          required
          type="password"
        />
        <button className="solid" disabled={busy}>
          连接工作区
        </button>
        {error && (
          <p className="error" role="alert">
            请检查访问密钥和网络连接。
          </p>
        )}
      </form>
    </div>
  );
}

function App() {
  const [data, setData] = useState<Index>();
  const [locked, lock] = useState(false);
  const [offline, disconnect] = useState(false);
  const [screen, select] = useState(route);
  const [mode, pick] = useState<Agent>();
  const [overlay, show] = useState<Overlay | null>(null);
  const [toast, message] = useState("");
  const [drawer, toggle] = useState(false);
  const [collapsed, collapse] = useState(
    () => localStorage.getItem("vela:collapsed") === "true",
  );
  const [seed, edit] = useState<Seed>();
  const [version, restart] = useState(0);
  const isMobile = useMedia("(max-width: 767px)");
  const [filesOpen, showFiles] = useState(false);
  const wait = useRef<number>(0);
  const nextRefresh = useRef(0);
  const threads = useMemo(() => groupThreads(data?.tasks || []), [data]);
  const current =
    screen.kind === "task"
      ? threads.find((t) => t.turns.some((e) => e.id === screen.id))
      : undefined;
  const project = data?.projects.find(
    (p) =>
      p.id === (screen.kind === "project" ? screen.id : current?.projectId),
  );

  const refresh = useCallback(async () => {
    const requestId = ++nextRefresh.current;
    try {
      const list: Index = await (await request()).json();
      if (requestId === nextRefresh.current) {
        setData(list);
        disconnect(false);
        lock(false);
      }
    } catch {
      if (requestId === nextRefresh.current) disconnect(true);
    }
  }, []);
  const notify = useCallback((text: string) => {
    message(text);
    clearTimeout(wait.current);
    wait.current = window.setTimeout(() => message(""), 3200);
  }, []);
  const navigate = useCallback((next?: Seed) => {
    const target = route();
    select(target);
    pick(
      (previous) =>
        next?.engine ??
        (!next &&
        target.kind === "home" &&
        target.gallery &&
        previous === "notes"
          ? "notes"
          : undefined),
    );
    edit(next);
    show(null);
    message("");
    toggle(false);
    showFiles(false);
    if (next) restart((v) => v + 1);
  }, []);
  const open = useCallback(
    (hash: string, next?: Seed) => {
      const url =
        location.pathname + location.search + (hash ? "#" + hash : "");
      if (location.pathname + location.search + location.hash !== url)
        history.pushState(null, "", url);
      navigate(next);
    },
    [navigate],
  );
  const create = useCallback(
    (next?: Seed) => open(next?.preset?.format || "", next ?? {}),
    [open],
  );
  const closeGallery = useCallback(() => {
    history.replaceState(null, "", location.pathname + location.search);
    select({ kind: "home" });
  }, []);
  const toggleNav = useCallback(() => {
    if (isMobile) toggle((v) => !v);
    else collapse((v) => !v);
  }, [isMobile]);
  useEffect(() => {
    localStorage.setItem("vela:collapsed", String(collapsed));
  }, [collapsed]);
  useEffect(() => {
    toggle(false);
  }, [isMobile]);
  useEffect(() => {
    const onHash = () => {
      navigate();
      void refresh();
    };
    const onLock = () => {
      lock(true);
      setData(undefined);
      show(null);
    };
    const check = () => {
      if (!document.hidden && !locked) void refresh();
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("locked", onLock);
    document.addEventListener("visibilitychange", check);
    check();
    const timer = setInterval(check, 4500);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("locked", onLock);
      document.removeEventListener("visibilitychange", check);
    };
  }, [locked, navigate, refresh]);
  useEffect(() => {
    const title =
      current?.title ||
      project?.name ||
      (screen.kind === "page" ? pages[screen.page] : "");
    document.title = title ? title.slice(0, 60) + " - Vela" : "Vela";
  }, [current, project, screen]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.defaultPrevented || locked || e.isComposing || overlay) return;
      if (e.key === "Escape" && !document.querySelector(".popup")) {
        if (drawer) toggle(false);
        else showFiles(false);
        return;
      }
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        show({ kind: "search" });
      }
      if (e.key.toLowerCase() === "o" && e.shiftKey) {
        e.preventDefault();
        create();
      }
      if (e.key === "\\" || e.key === ".") {
        e.preventDefault();
        toggleNav();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [overlay, locked, drawer, create, toggleNav]);
  if (locked) return <Login refresh={refresh} />;
  if (!data)
    return (
      <div role="status" className="center">
        <LoaderCircle className="spin" />
        {offline ? "无法连接服务，正在重试…" : "正在连接工作区…"}
      </div>
    );
  const value: WorkspaceState = {
    data,
    threads,
    current,
    screen,
    project,
    modal: show,
    closeNav: () => toggle(false),
    toggleNav,
    isMobile,
    create,
    open,
    closeGallery,
    refresh,
    notify,
    offline,
    mode:
      mode ?? (current?.engine === "model" && data.model ? "model" : "auto"),
    choose: pick,
    async change(id, patch) {
      try {
        await organize(id, patch);
        await refresh();
        show(null);
        notify("已更新任务");
      } catch (e) {
        notify(errorText(e));
      }
    },
  };
  return (
    <Workspace.Provider value={value}>
      <div className="workspace-app">
        <Sidebar collapsed={!isMobile && collapsed} drawer={drawer} />
        <main inert={isMobile && drawer}>
          <Header
            filesOpen={filesOpen}
            toggleFiles={() => showFiles((v) => !v)}
          />
          {screen.kind === "home" ? (
            <Home key={version} seed={seed} gallery={screen.gallery} />
          ) : screen.kind === "page" ? (
            <Page key={screen.page} page={screen.page} />
          ) : screen.kind === "project" && project ? (
            <ProjectView key={project.id} project={project} />
          ) : screen.kind === "task" && current ? (
            <TaskView
              key={current.threadId}
              thread={current}
              target={screen.id}
              filesOpen={filesOpen}
              closeFiles={() => showFiles(false)}
              openFiles={() => showFiles(true)}
            />
          ) : (
            <div className="center">
              <span>找不到此{screen.kind === "task" ? "任务" : "项目"}</span>
              <button className="outline" onClick={() => create()}>
                新建任务
              </button>
            </div>
          )}
        </main>
      </div>
      {overlay && <Dialogs key={overlay.kind} overlay={overlay} />}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </Workspace.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
