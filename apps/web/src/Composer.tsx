import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  SlidersHorizontal,
  Square,
  Telescope,
  Upload,
  X,
} from "lucide-react";
import { post, type Mode, type Preset } from "./api";
import { Asset, Popup, VoiceChatIcon, errorText } from "./ui";
import {
  useWorkspace,
  type Agent,
  type Seed,
  type GalleryName,
} from "./workspace";
import {
  formats,
  Holiday,
  PresetControls,
  QuickActions,
  Research,
} from "./Inspiration";
import {
  AttachmentMenu,
  Connections,
  Environment,
  useSlash,
} from "./ComposerMenus";
import { Gallery } from "./Gallery";
import { VoiceInput } from "./VoiceInput";

const hints: Record<Agent, string> = {
  auto: "分配一个任务或输入 / 查看更多",
  notes: "粘贴会议记录、笔记或附加文本文件",
  csv: "粘贴带表头的 CSV，或上传文件后输入任务标题",
  papers: "你想研究什么？",
  model: "描述你的目标、要求和期望的交付物",
};
type InputFile = { name: string; value: string };
function fileFrom(seed?: Seed): InputFile | undefined {
  return seed?.material
    ? {
        name:
          seed.filename ||
          (seed.engine === "csv" ? "数据.csv" : "输入材料.txt"),
        value: seed.material,
      }
    : undefined;
}
function resolveEngine(
  mode: Agent,
  model: boolean,
  file?: InputFile,
  preset?: Preset,
): Mode {
  if (mode !== "auto") return mode;
  if (!preset && file?.name.toLowerCase().endsWith(".csv")) return "csv";
  return model ? "model" : "notes";
}

function galleryPreset(gallery?: GalleryName): Preset | undefined {
  return gallery && gallery !== "explore" && gallery !== "holiday"
    ? { format: gallery }
    : undefined;
}
export function Composer({
  seed,
  position = "home",
  children,
  busy = false,
  stop,
  gallery,
}: {
  seed?: Seed;
  gallery?: GalleryName;
  position?: "home" | "project" | "thread";
  children?: ReactNode;
  busy?: boolean;
  stop?: () => void;
}) {
  const {
    mode,
    choose,
    data,
    current,
    project,
    isMobile,
    open,
    refresh,
    modal,
    closeGallery,
  } = useWorkspace();
  const home = position === "home";
  const [prompt, write] = useState(seed?.prompt || "");
  const [file, attach] = useState(() => fileFrom(seed));
  const [preset, setPreset] = useState<Preset | undefined>(
    () => seed?.preset || galleryPreset(gallery),
  );
  const [projectId, selectProject] = useState<string>();
  const previousGallery = useRef(gallery);
  const lastSuggestion = useRef("");
  const [research, showResearch] = useState(true);
  const [researchMode, selectResearch] = useState("自动");
  const [search, allow] = useState(!!seed?.search);
  const [context, include] = useState(true);
  const [error, report] = useState("");
  const [sending, submit] = useState(false);
  const [dragging, drag] = useState(false);
  const [width, resize] = useState(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const compact = width > 0 && width < (data.model ? 740 : 610);
  const engine = resolveEngine(mode, data.model, file, preset);
  const selectedProject =
    data.projects.find((p) => p.id === projectId) || project;
  const hasContext =
    engine === "model" &&
    !!(selectedProject?.instructions || current?.hasReport);
  const savedInput = useRef(0);
  const textHint = preset
    ? formats[preset.format].placeholder
    : position === "thread"
      ? "给 Vela 发送消息"
      : position === "project"
        ? "在此项目中发起任务"
        : hints[mode];
  useLayoutEffect(() => {
    const box = wrapper.current!;
    const observer = new ResizeObserver(() => resize(box.clientWidth));
    observer.observe(box);
    resize(box.clientWidth);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const field = editor.current!;
    field.style.height = "0px";
    field.style.height = field.scrollHeight + "px";
  }, [width, prompt]);
  useEffect(() => {
    if (seed) editor.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (previousGallery.current === gallery) return;
    previousGallery.current = gallery;
    setPreset(galleryPreset(gallery));
    report("");
  }, [gallery]);
  useEffect(() => {
    report("");
    if (mode === "csv" || mode === "papers") {
      setPreset(undefined);
      if (gallery) closeGallery();
    }
    if (mode === "papers") showResearch(true);
  }, [mode, gallery, closeGallery]);
  function focus() {
    requestAnimationFrame(() => editor.current?.focus());
  }
  function updatePreset(value?: Preset) {
    setPreset(value);
    if (!value && gallery) closeGallery();
    if (value && (engine === "csv" || engine === "papers"))
      choose(data.model ? "model" : "notes");
    report("");
    if (!value) focus();
  }
  function apply(next: Seed) {
    if (next.engine === "papers" && file) {
      report("请先移除附件再检索文献。");
      return;
    }
    if (
      next.prompt !== undefined &&
      (!next.preset || !prompt.trim() || prompt === lastSuggestion.current)
    ) {
      write(next.prompt);
      lastSuggestion.current = next.prompt;
    }
    if (gallery && next.engine && !next.preset) closeGallery();
    if (next.engine) choose(next.engine);
    if (next.engine && next.prompt !== undefined) {
      savedInput.current++;
      attach(fileFrom(next));
    }
    setPreset(
      next.preset && preset?.format === next.preset.format
        ? { ...preset, ...next.preset }
        : next.preset,
    );
    if (next.preset && (mode === "papers" || mode === "csv")) choose("auto");
    allow(!!next.search);
    report("");
    focus();
  }
  async function loadFile(list: FileList | null) {
    if (!list?.length) return;
    if (list.length > 1) return report("每次只能添加一个文件。");
    const item = list[0];
    if (item.size > 200000 || !/\.(txt|md|csv)$/i.test(item.name))
      return report("请选择不超过 20 万字节的 TXT、MD 或 CSV 文件。");
    const token = ++savedInput.current;
    try {
      const value = await item.text();
      if (token !== savedInput.current) return;
      if (!value.trim() || value.length > 50000)
        return report("附件需有内容，且不超过 5 万字符。");
      attach({ name: item.name, value });
      if (mode !== "model" && !preset)
        choose(item.name.toLowerCase().endsWith(".csv") ? "csv" : "notes");

      report("");
      focus();
    } catch (e) {
      report(errorText(e));
    }
  }
  function removeFile() {
    savedInput.current++;
    attach(undefined);
    if (mode === "csv") choose("auto");
    report("");
    focus();
  }
  async function send() {
    const title = prompt.trim() || file?.name;
    if (sending || !title || busy) return;
    if (engine === "papers" && (file || title.length > 240))
      return report("文献检索只接受 240 字以内的关键词，请移除附件。");
    if (engine === "model" && !data.model)
      return report("尚未配置模型，请切换到本地任务模式。");
    submit(true);
    report("");
    try {
      const { id } = await post("", {
        prompt: title,
        engine,
        material: file?.value || "",
        search: engine === "model" && search,
        projectId: position === "project" ? project?.id : projectId,
        parentId: position === "thread" ? current?.id : undefined,
        includeContext: hasContext && context,
        preset,
      });
      await refresh();
      open(id);
    } catch (e) {
      report(errorText(e));
    } finally {
      submit(false);
    }
  }
  const attachFile = () => upload.current?.click();
  function setFile(input: InputFile) {
    savedInput.current++;
    attach(input);
    if (mode !== "model" && !preset)
      choose(input.name.endsWith(".csv") ? "csv" : "notes");
    report("");
    focus();
  }
  function exitResearch() {
    choose("auto");
    showResearch(false);
    focus();
  }
  const slash = useSlash({ apply, write, upload: attachFile, home });
  const fileIcon = file?.name.toLowerCase().endsWith(".csv") ? (
    <FileSpreadsheet />
  ) : (
    <FileText />
  );
  const editorBox = (
    <div
      className={"editor-wrap " + position}
      ref={wrapper}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          drag(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) drag(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          drag(false);
          void loadFile(e.dataTransfer.files);
        }
      }}
    >
      <div className={"input-group" + (dragging ? " dragging" : "")}>
        {home ? (
          <Environment selected={projectId} select={selectProject} />
        ) : (
          children
        )}
        <section className="composer" aria-label="编辑任务">
          {slash.panel}
          {file && (
            <div className="attachment">
              <button onClick={() => modal({ kind: "file", ...file })}>
                {fileIcon}
                <span className="truncate">{file.name}</span>
              </button>
              <button
                className="icon"
                aria-label="移除附件"
                onClick={removeFile}
              >
                <X />
              </button>
            </div>
          )}
          {slash.visible && prompt === "/" && (
            <span className="slash-placeholder" aria-hidden>
              搜索技能或选择工具...
            </span>
          )}
          <textarea
            ref={editor}
            aria-autocomplete="list"
            aria-controls={slash.visible ? slash.id : undefined}
            aria-activedescendant={
              slash.visible ? slash.id + "-" + slash.active : undefined
            }
            aria-label="任务内容"
            placeholder={textHint}
            maxLength={8000}
            rows={1}
            value={prompt}
            onChange={(e) => {
              write(e.target.value);
              slash.update(e.target.value);
              report("");
            }}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                void loadFile(e.clipboardData.files);
              }
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (slash.key(e)) return;
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                (!isMobile || e.ctrlKey || e.metaKey)
              ) {
                e.preventDefault();
                void send();
              }
              if (e.key === "Escape" && (preset || gallery))
                updatePreset(undefined);
            }}
          />
          <div className="toolbar">
            <input
              ref={upload}
              type="file"
              hidden
              accept=".md,.txt,.csv"
              onChange={(e) => {
                void loadFile(e.target.files);
                e.target.value = "";
              }}
            />
            <AttachmentMenu
              apply={apply}
              setFile={setFile}
              upload={attachFile}
              hasFile={!!file}
            />
            <Connections search={search} allow={allow} />
            <div className="toolbar-middle">
              {preset ? (
                <PresetControls
                  compact={compact}
                  preset={preset}
                  update={updatePreset}
                  attach={attachFile}
                />
              ) : engine === "papers" ? (
                <>
                  <button
                    className="mode-chip"
                    onClick={exitResearch}
                    aria-label="退出研究模式"
                  >
                    <Telescope />
                    研究
                    <X />
                  </button>
                  <Popup
                    label="研究范围"
                    buttonClass="toolbar-chip"
                    placement="top-start"
                    trigger={
                      <>
                        <SlidersHorizontal />
                        {width > 380 && (
                          <>
                            {researchMode}
                            <ChevronDown />
                          </>
                        )}
                      </>
                    }
                  >
                    <button onClick={() => selectResearch("自动")}>
                      自动{researchMode === "自动" && <Check className="end" />}
                    </button>
                    <button onClick={() => selectResearch("Crossref")}>
                      Crossref
                      {researchMode === "Crossref" && <Check className="end" />}
                    </button>
                  </Popup>
                </>
              ) : engine === "model" && search ? (
                <button
                  className="mode-chip"
                  aria-label="关闭文献检索"
                  onClick={() => allow(false)}
                >
                  <BookOpen />
                  文献检索
                  <X />
                </button>
              ) : null}
              {hasContext && (
                <button
                  aria-pressed={context}
                  aria-label="上下文"
                  className={
                    "toolbar-chip context-switch" + (context ? " selected" : "")
                  }
                  onClick={() => include(!context)}
                  title="附带项目指令或上轮报告"
                >
                  {context ? <Check /> : <BookOpen />}
                  <span>上下文</span>
                </button>
              )}
            </div>
            {engine !== "papers" &&
              (!preset || (preset.format === "slides" && !compact)) && (
                <button
                  className="icon chat-mode"
                  aria-label="对话模式"
                  title="对话模式"
                  onClick={() =>
                    data.model
                      ? choose(mode === "model" ? "auto" : "model")
                      : modal({ kind: "connections" })
                  }
                >
                  <VoiceChatIcon />
                </button>
              )}
            <VoiceInput
              onText={(text) => {
                write((prev) => (prev + text).slice(0, 8000));
                focus();
              }}
            />
            {busy ? (
              <button
                className="round send-btn"
                aria-label="中止任务"
                title="中止任务"
                onClick={stop}
              >
                <Square fill="currentColor" />
              </button>
            ) : (
              <button
                className="round send-btn"
                disabled={sending || (!prompt.trim() && !file)}
                aria-label="提交任务"
                title="提交任务"
                onClick={send}
              >
                {sending ? (
                  <LoaderCircle className="spin" />
                ) : (
                  <Asset name="send" />
                )}
              </button>
            )}
          </div>
          {dragging && (
            <div className="dropzone">
              <Upload />
              松开以添加文件
            </div>
          )}
        </section>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
  if (!home) return editorBox;
  const startResearch = () => apply({ engine: "papers" });
  const showPanel = mode === "papers" && research;
  return (
    <div className={"home-stage" + (gallery ? " has-gallery" : "")}>
      {gallery ? (
        <Gallery key={gallery} page={gallery} apply={apply} />
      ) : (
        !showPanel &&
        mode !== "papers" && (
          <>
            <div className="banner-slot">
              <Holiday />
            </div>
            <section className="home-center">
              <h1>我能为你做什么？</h1>
              {!isMobile && <QuickActions research={startResearch} />}
            </section>
          </>
        )
      )}
      <div className="home-dock">
        {showPanel && (
          <Research
            close={exitResearch}
            fill={(text) => {
              write(text);
              showResearch(false);
              focus();
            }}
          />
        )}
        {isMobile && !gallery && !showPanel && mode !== "papers" && (
          <QuickActions research={startResearch} />
        )}
        {editorBox}
      </div>
    </div>
  );
}

export function Home({
  seed,
  gallery,
}: {
  seed?: Seed;
  gallery?: GalleryName;
}) {
  return <Composer seed={seed} gallery={gallery} />;
}
