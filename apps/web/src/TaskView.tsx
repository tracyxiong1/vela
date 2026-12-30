import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CirclePause,
  Copy,
  FileSearch,
  LoaderCircle,
  Monitor,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ended,
  modes,
  outputs,
  post,
  request,
  statuses,
  watch,
  type Entry,
  type Detail,
} from "./api";
import { Composer } from "./Composer";
import { Files, FileRow, Report } from "./Files";
import { copy, errorText, time, Wordmark } from "./ui";
import { seedFrom, useWorkspace, type Thread } from "./workspace";

type Action = "cancel" | "approve";
function planSteps(job: Detail) {
  return (
    job.events
      .filter((e) => e.kind === "plan")
      .at(-1)
      ?.text.split(" → ") || []
  );
}
function Plan({ job }: { job: Detail }) {
  const steps = planSteps(job);
  return (
    <ol className="plan">
      {steps.map((s, i) => (
        <li key={i}>
          <span>{job.status === "done" ? <Check /> : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}
function Trace({ job }: { job: Detail }) {
  const start = job.events.find((e) => e.kind === "running")?.at;
  const finish = job.events.at(-1)?.at;
  const elapsed = start && finish ? Math.max(1, Math.round(finish - start)) : 0;
  const text =
    elapsed > 60
      ? Math.floor(elapsed / 60) + " 分 " + (elapsed % 60) + " 秒"
      : elapsed + " 秒";
  return (
    <details className="trace">
      <summary>
        {job.status === "done" && elapsed ? "用时 " + text : "查看执行过程"}
        <ChevronRight />
      </summary>
      <div className="trace-body">
        <h3>执行计划</h3>
        <Plan job={job} />
        <h3>执行记录</h3>
        {job.events
          .filter((e) => e.kind !== "plan")
          .map((e) => (
            <div key={e.seq} className={"event " + e.kind}>
              <time>{time(e.at)}</time>
              {e.text}
            </div>
          ))}
      </div>
    </details>
  );
}

function Approval({
  job,
  act,
  disabled,
}: {
  job: Detail;
  act: (action: Action) => void;
  disabled: boolean;
}) {
  const { modal } = useWorkspace();
  return (
    <section className="approval">
      <h2>
        <ShieldCheck />
        允许这次外部请求？
      </h2>
      <p>
        {job.engine === "model"
          ? "本次任务" +
            (job.material ? "、附件" : "") +
            (job.context ? "和上下文" : "") +
            "将发给配置的 DeepSeek 服务，可能产生费用。" +
            (job.search ? " 模型还可将生成的查询词发送到 Crossref。" : "")
          : "将上方关键词发送给 Crossref，检索公开论文的标题、作者和 DOI。"}
      </p>
      {job.context && (
        <button
          className="text-link"
          onClick={() =>
            modal({
              kind: "file",
              name: "本次发送的上下文",
              value: job.context!,
            })
          }
        >
          查看上下文
          <ChevronRight />
        </button>
      )}
      <div className="actions">
        <button
          className="outline"
          disabled={disabled}
          onClick={() => act("cancel")}
        >
          中止任务
        </button>
        <button
          className="solid"
          disabled={disabled}
          onClick={() => act("approve")}
        >
          <Check />
          允许并执行
        </button>
      </div>
    </section>
  );
}

function Turn({
  job,
  pending = false,
  act,
  showFiles,
}: {
  job: Detail;
  pending?: boolean;
  act?: (action: Action) => void;
  showFiles: () => void;
}) {
  const { create, notify } = useWorkspace();
  const complete = ended(job.status);
  const label = job.preset ? outputs[job.preset.format] : modes[job.engine];
  const copyText = (text: string) =>
    copy(text)
      .then(() => notify("已复制"))
      .catch((e) => notify(errorText(e)));
  return (
    <section className="turn" id={"turn-" + job.id}>
      <div className="question">
        {job.material && <FileRow job={job} file="material" />}
        <div className="bubble">{job.prompt}</div>
        <div className="question-tools">
          <time>{time(job.created)}</time>
          <button
            className="icon"
            title="复制内容"
            aria-label="复制内容"
            onClick={() => copyText(job.prompt)}
          >
            <Copy />
          </button>
          <button
            className="icon"
            title="编辑并重新提交"
            aria-label="编辑任务"
            onClick={() => create(seedFrom(job))}
          >
            <Pencil />
          </button>
        </div>
      </div>
      <div className="response">
        <div className="agent">
          <Wordmark />
          <span className="engine-tag">{label}</span>
        </div>
        <Trace job={job} />
        {job.status === "waiting" && act ? (
          <Approval job={job} act={act} disabled={pending} />
        ) : job.report ? (
          <>
            <Report value={job.report} />
            <div className="answer-files">
              {job.preset?.format === "slides" && (
                <FileRow job={job} file="deck" />
              )}
              <FileRow job={job} />
              <button className="all-files" onClick={showFiles}>
                <FileSearch />
                <span>
                  查看<span className="full-label">此任务中的</span>所有文件
                </span>
              </button>
            </div>
          </>
        ) : complete ? (
          <p className={job.status === "failed" ? "error" : "muted"}>
            {job.events.at(-1)?.text || statuses[job.status]}
          </p>
        ) : (
          <div className="working" role="status">
            <LoaderCircle className="spin" />
            {job.events.at(-1)?.text || "正在后台处理"}
          </div>
        )}
        {complete && (
          <div className="message-actions">
            {job.report && (
              <>
                <span className="success">
                  <Check />
                  任务已完成
                </span>
                <span className="separator" />
                <button
                  className="icon"
                  onClick={() => copyText(job.report!)}
                  aria-label="复制报告"
                  title="复制报告"
                >
                  <Copy />
                </button>
              </>
            )}
            <button
              className={job.report ? "icon" : "outline"}
              title="编辑并重新提交"
              aria-label="编辑并重新提交"
              onClick={() => create(seedFrom(job))}
            >
              <Pencil />
              {!job.report && "编辑并重新提交"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function PastTurn({
  entry,
  showFiles,
}: {
  entry: Entry;
  showFiles: () => void;
}) {
  const [job, update] = useState<Detail>();
  const [error, report] = useState(false);
  const [reload, retry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    request("/" + entry.id, { signal: abort.signal })
      .then((r) => r.json())
      .then(update)
      .catch(() => {
        if (!abort.signal.aborted) report(true);
      });
    return () => abort.abort();
  }, [entry.id, reload]);
  if (error)
    return (
      <button
        className="outline"
        onClick={() => {
          report(false);
          retry((n) => n + 1);
        }}
      >
        重新加载上轮任务
      </button>
    );
  return job ? (
    <Turn job={job} showFiles={showFiles} />
  ) : (
    <div className="loading-turn">
      <LoaderCircle className="spin" />
    </div>
  );
}

function Progress({ job }: { job: Detail }) {
  const [open, show] = useState(false);
  const done = job.status === "done";
  const steps = planSteps(job).length;
  const label = done
    ? "任务已完成"
    : job.status === "running"
      ? job.events.at(-1)?.text
      : statuses[job.status];
  const Icon = done
    ? Check
    : job.status === "waiting"
      ? CirclePause
      : ended(job.status)
        ? CircleAlert
        : LoaderCircle;
  return (
    <div className="progress">
      <button
        className={"progress-toggle " + job.status}
        aria-label="执行计划"
        aria-expanded={open}
        onClick={() => show((v) => !v)}
      >
        <span className="task-thumb">
          <Monitor />
        </span>
        <Icon
          className={
            !ended(job.status) && job.status !== "waiting" ? "spin" : ""
          }
        />
        <span className="truncate" role="status">
          {label}
        </span>
        <span className="end progress-detail">
          {done && steps > 0 && `步骤 ${steps}/${steps}`}
          <ChevronDown />
        </span>
      </button>
      {open && <Plan job={job} />}
    </div>
  );
}

export function TaskView({
  thread,
  target,
  filesOpen,
  closeFiles,
  openFiles,
}: {
  thread: Thread;
  target: string;
  filesOpen: boolean;
  closeFiles: () => void;
  openFiles: () => void;
}) {
  const { refresh, isMobile } = useWorkspace();
  const [job, set] = useState<Detail>();
  const [offline, disconnect] = useState(false);
  const [pending, wait] = useState(false);
  const [more, jump] = useState(false);
  const [history, expand] = useState(6);
  const scroll = useRef<HTMLDivElement>(null);
  const id = thread.id;
  const detail = job?.id === id ? job : undefined;
  const finished = Boolean(detail && ended(detail.status));
  const [actionError, report] = useState("");
  const targetIndex = thread.turns.findIndex((e) => e.id === target);
  const start = Math.max(
    0,
    Math.min(targetIndex, thread.turns.length - history),
  );
  const positioned = useRef("");
  useEffect(() => {
    const abort = new AbortController();
    report("");
    watch(
      id,
      abort.signal,
      (j) => {
        set(j);
        if (ended(j.status)) void refresh();
      },
      disconnect,
    );
    return () => abort.abort();
  }, [id, refresh]);
  useLayoutEffect(() => {
    const box = scroll.current!;
    function adjust() {
      const node = document.getElementById("turn-" + target);
      if (node && positioned.current !== target) {
        node.scrollIntoView({ block: "start" });
        positioned.current = target;
      }
      jump(box.scrollHeight - box.scrollTop - box.clientHeight > 60);
    }
    const observer = new ResizeObserver(adjust);
    observer.observe(box);
    observer.observe(box.firstElementChild!);
    adjust();
    box.addEventListener("scroll", adjust);
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", adjust);
    };
  }, [target, detail?.id]);
  async function act(action: Action) {
    if (pending) return;
    wait(true);
    report("");
    try {
      await post("/" + id + "/" + action);
      await refresh();
    } catch (e) {
      report(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="task-view">
      <div className="conversation" inert={isMobile && filesOpen}>
        <div ref={scroll} className="messages">
          <div className="transcript">
            {start > 0 && (
              <button className="older" onClick={() => expand((n) => n + 6)}>
                查看更早的消息
              </button>
            )}
            {thread.turns.slice(start, -1).map((entry) => (
              <PastTurn entry={entry} key={entry.id} showFiles={openFiles} />
            ))}
            {detail ? (
              <Turn
                job={detail}
                act={act}
                pending={pending}
                showFiles={openFiles}
              />
            ) : (
              <div className="loading-turn">
                <LoaderCircle className="spin" />
              </div>
            )}
            {actionError && (
              <p className="error" role="alert">
                {actionError}
              </p>
            )}
          </div>
        </div>
        <div className="reply-dock">
          {more && (
            <button
              className="jump round"
              aria-label="回到底部"
              onClick={() =>
                scroll.current?.scrollTo({
                  top: scroll.current.scrollHeight,
                  behavior: "smooth",
                })
              }
            >
              <ArrowDown />
            </button>
          )}
          {offline && <p className="warn">正在重新连接，任务仍在后台执行。</p>}
          {detail && (
            <Composer
              key={id}
              position="thread"
              busy={!finished}
              stop={() => act("cancel")}
            >
              <Progress job={detail} />
            </Composer>
          )}
          <div className="disclaimer">Vela 可能会出错，请核对重要信息。</div>
        </div>
      </div>
      {filesOpen && (
        <>
          {isMobile && (
            <button
              aria-label="关闭文件面板"
              className="veil"
              onClick={closeFiles}
            />
          )}
          <aside className="file-panel" aria-label="任务文件">
            <div className="panel-head">
              <h2>此任务中的所有文件</h2>
              <button className="icon" aria-label="关闭" onClick={closeFiles}>
                <X />
              </button>
            </div>
            <Files items={thread.turns.slice().reverse()} />
          </aside>
        </>
      )}
    </div>
  );
}
