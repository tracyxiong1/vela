import { lazy, Suspense, useEffect, useState } from "react";
import {
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  LoaderCircle,
} from "lucide-react";
import {
  download,
  outputs,
  request,
  type Entry,
  type Detail,
  type Job,
} from "./api";
import { useWorkspace } from "./workspace";
import { copy, errorText } from "./ui";
import { SlidePreview } from "./SlidePreview";

const MarkdownView = lazy(() => import("./Report"));
export function Report({ value }: { value: string }) {
  return (
    <Suspense fallback={<LoaderCircle className="spin" />}>
      <MarkdownView value={value} />
    </Suspense>
  );
}
type FileType = "report" | "material" | "deck";
const filenames = {
  notes: "材料整理",
  model: "任务报告",
  csv: "数据概览",
  papers: "文献速览",
};
export function filename(job: Job, file: FileType) {
  if (file === "deck") return "演示文稿.pptx";
  if (file === "material")
    return job.engine === "csv" ? "数据.csv" : "输入材料.txt";
  return (
    (job.preset ? outputs[job.preset.format] : filenames[job.engine]) + ".md"
  );
}
export function FileRow({
  job,
  file = "report",
  subtitle,
  compact = false,
}: {
  job: Job;
  file?: FileType;
  subtitle?: string;
  compact?: boolean;
}) {
  const { modal, notify } = useWorkspace();
  const name = filename(job, file);
  const Icon =
    file === "deck"
      ? Presentation
      : file === "material" && job.engine === "csv"
        ? FileSpreadsheet
        : FileText;
  return (
    <div className={"file-row" + (compact ? " small" : "")}>
      <button
        className="file-name"
        onClick={() => modal({ kind: "preview", id: job.id, file })}
      >
        <span className={file === "deck" ? "doc-icon deck-icon" : "doc-icon"}>
          <Icon />
        </span>
        <span>
          <strong className="truncate">{name}</strong>
          {!compact && (
            <small className="truncate">
              {subtitle ||
                (file === "deck"
                  ? "PowerPoint 演示文稿"
                  : file === "report"
                    ? "Markdown 文档"
                    : "输入材料")}
            </small>
          )}
        </span>
      </button>
      {!compact && file === "report" && (
        <button
          className="icon"
          aria-label="下载 Markdown"
          title="下载 Markdown"
          onClick={() => download(job.id).catch((e) => notify(errorText(e)))}
        >
          <Download />
        </button>
      )}
    </div>
  );
}
export function Files({
  items,
  compact = false,
  reports = false,
}: {
  items: Entry[];
  compact?: boolean;
  reports?: boolean;
}) {
  const files = items.flatMap((job) => {
    const arr: FileType[] = [];
    if (job.hasReport && job.preset?.format === "slides") arr.push("deck");
    if (job.hasReport) arr.push("report");
    if (!reports && job.hasMaterial) arr.push("material");
    return arr.map((file) => (
      <FileRow
        job={job}
        key={job.id + file}
        file={file}
        compact={compact}
        subtitle={job.name || job.prompt}
      />
    ));
  });
  return files.length ? (
    <div className="files-list">{files}</div>
  ) : (
    <p className="blank">{reports ? "还没有完成的报告" : "暂无文件"}</p>
  );
}

export function Preview({ id, file }: { id: string; file: FileType }) {
  const [job, set] = useState<Detail>();
  const [message, show] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    request("/" + id, { signal: controller.signal })
      .then((r) => r.json())
      .then(set)
      .catch((e) => {
        if (!controller.signal.aborted) show(errorText(e));
      });
    return () => controller.abort();
  }, [id]);
  if (file === "deck" && job) return <SlidePreview job={job} />;
  const content = job?.[file === "deck" ? "report" : file];
  if (!content)
    return (
      <div className="center">
        {message || <LoaderCircle className="spin" />}
      </div>
    );
  return (
    <>
      <div className="preview-content">
        {file === "report" ? <Report value={content} /> : <pre>{content}</pre>}
      </div>
      <div className="modal-foot">
        {message && <span role="status">{message}</span>}
        <button
          className="outline"
          onClick={() =>
            copy(content)
              .then(() => show("已复制"))
              .catch((e) => show(errorText(e)))
          }
        >
          <Copy />
          复制
        </button>
        {file === "report" && (
          <button
            className="solid"
            onClick={() => download(id).catch((e) => show(errorText(e)))}
          >
            <Download />
            下载 Markdown
          </button>
        )}
      </div>
    </>
  );
}
