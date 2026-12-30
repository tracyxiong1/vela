import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
  FloatingFocusManager,
  type Placement,
} from "@floating-ui/react";
import {
  LoaderCircle,
  X,
  ChartColumn,
  FileText,
  BookOpen,
  Sparkles,
  Clock3,
  CircleAlert,
  CirclePause,
  CircleSlash,
} from "lucide-react";
import type { Mode, Status } from "./api";

export const toolIcons = {
  notes: FileText,
  csv: ChartColumn,
  papers: BookOpen,
  model: Sparkles,
};
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "操作未完成，请重试";
export const time = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
export function dateLabel(ts: number) {
  const d = new Date(ts * 1000);
  return d.toDateString() === new Date().toDateString()
    ? time(ts)
    : d.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <img src="/sail.svg" alt="" />
      Vela
    </span>
  );
}

export function Asset({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="glyph"
      style={{ "--glyph": `url("/icons/${name}.svg")` } as CSSProperties}
    />
  );
}
export function WindowCode() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      fill="none"
      aria-hidden
    >
      <path d="M8 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 8h18" />
      <path d="m12 15-2 2.5 2 2.5m8-5 2 2.5-2 2.5m-3-6-2 7" opacity=".6" />
    </svg>
  );
}
export function VoiceChatIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.9"
      fill="none"
      aria-hidden
    >
      <path d="M3.2 16.2a9.8 9.8 0 1 1 4.6 4.6L2 22Z" />
      <path d="M7.5 10.5v3M12 7v10m4.5-6.5v3" />
    </svg>
  );
}
export function TaskIcon({ engine, status }: { engine: Mode; status: Status }) {
  const Icon =
    status === "waiting"
      ? CirclePause
      : status === "running"
        ? LoaderCircle
        : status === "queued"
          ? Clock3
          : status === "failed"
            ? CircleAlert
            : status === "cancelled"
              ? CircleSlash
              : toolIcons[engine];
  return (
    <Icon
      aria-hidden
      className={"job-icon " + status + (status === "running" ? " spin" : "")}
    />
  );
}

export function Popup({
  label,
  trigger,
  children,
  placement = "bottom-start",
  buttonClass = "icon",
  className = "",
  disabled = false,
  title,
  open: onChange,
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  placement?: Placement;
  buttonClass?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  open?: (v: boolean) => void;
}) {
  const [visible, setVisible] = useState(false);
  function change(value: boolean) {
    setVisible(value);
    onChange?.(value);
  }
  const { refs, floatingStyles, context } = useFloating({
    open: visible,
    onOpenChange: change,
    placement,
    strategy: "fixed",
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(4),
      flip({ fallbackStrategy: "bestFit" }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(120, availableHeight)}px`;
        },
      }),
    ],
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context, { outsidePressEvent: "pointerdown" }),
    useRole(context, { role: "dialog" }),
  ]);
  return (
    <>
      <button
        ref={refs.setReference}
        {...getReferenceProps()}
        type="button"
        disabled={disabled}
        aria-label={label}
        title={title}
        className={buttonClass}
      >
        {trigger}
      </button>
      {visible &&
        createPortal(
          <FloatingFocusManager
            context={context}
            modal={false}
            initialFocus={0}
            returnFocus
          >
            <div
              {...getFloatingProps({
                onClick: (e) => {
                  const item = (e.target as HTMLElement).closest("button,a");
                  if (item && !item.hasAttribute("data-stay")) change(false);
                },
                onKeyDown: (e) => {
                  if (
                    !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) ||
                    e.target instanceof HTMLInputElement
                  )
                    return;
                  e.preventDefault();
                  const nodes = Array.from(
                    e.currentTarget.querySelectorAll<HTMLElement>(
                      "button:not(:disabled),a[href]",
                    ),
                  );
                  const current = nodes.indexOf(
                    document.activeElement as HTMLElement,
                  );
                  const next =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? nodes.length - 1
                        : current + (e.key === "ArrowDown" ? 1 : -1);
                  nodes[(next + nodes.length) % nodes.length]?.focus();
                },
              })}
              aria-label={label}
              className={"popup " + className}
              ref={refs.setFloating}
              style={floatingStyles}
            >
              {typeof children === "function"
                ? children(() => change(false))
                : children}
            </div>
          </FloatingFocusManager>,
          document.body,
        )}
    </>
  );
}

export function Modal({
  title,
  children,
  close,
  icon,
  className = "",
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  close: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={"modal " + className}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-body">
        <div className="modal-head">
          <h2 id={id}>
            {icon && <span className="project-icon">{icon}</span>}
            {title}
          </h2>
          <button
            className="icon"
            type="button"
            aria-label="关闭"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function useMedia(query: string) {
  const [matches, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const check = () => set(media.matches);
    check();
    media.addEventListener("change", check);
    return () => media.removeEventListener("change", check);
  }, [query]);
  return matches;
}

export async function copy(text: string) {
  if (!navigator.clipboard) throw Error("请在本机或 HTTPS 页面使用复制功能");
  await navigator.clipboard.writeText(text);
}
