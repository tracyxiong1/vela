import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
} from "lucide-react";
import { type Detail } from "./api";
import { deck, exportDeck, pageNo, palette } from "./deck";
import { errorText } from "./ui";

export function SlidePreview({ job }: { job: Detail }) {
  const pages = useMemo(() => deck(job), [job]);
  const [index, select] = useState(0);
  const [busy, pending] = useState(false);
  const [error, show] = useState("");
  const page = pages[index];
  useEffect(() => {
    function move(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") select((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight")
        select((i) => Math.min(pages.length - 1, i + 1));
    }
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, [pages.length]);
  const { ink, paper, accent } = palette(job);
  const style = {
    "--ink": "#" + ink,
    "--paper": "#" + paper,
    "--mark": "#" + accent,
  } as CSSProperties;
  return (
    <>
      <div className="slide-viewer">
        <div
          style={style}
          className={index ? "deck-page" : "deck-page cover"}
          aria-live="polite"
        >
          <div>
            <b>V E L A</b>
            <span>
              {pageNo(index)}　/　{pageNo(pages.length - 1)}
            </span>
          </div>
          <h3>{page.title}</h3>
          <p>{page.body}</p>
          <i>{page.cue}</i>
        </div>
      </div>
      <div className="modal-foot deck-footer">
        <button
          aria-label="上一页"
          className="icon"
          disabled={index === 0}
          onClick={() => select(index - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          {index + 1} / {pages.length}
        </span>
        <button
          aria-label="下一页"
          className="icon"
          disabled={index === pages.length - 1}
          onClick={() => select(index + 1)}
        >
          <ChevronRight />
        </button>
        <button
          className="solid"
          aria-label="下载 PowerPoint"
          disabled={busy}
          onClick={async () => {
            show("");
            pending(true);
            try {
              await exportDeck(job);
            } catch (e) {
              show(errorText(e));
            } finally {
              pending(false);
            }
          }}
        >
          {busy ? <LoaderCircle className="spin" /> : <Download />}下载 .pptx
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <small className="deck-hint">
        可编辑草稿。长段落在幻灯片中缩略，完整内容保留在演讲者备注与 Markdown
        原文中。
      </small>
    </>
  );
}
