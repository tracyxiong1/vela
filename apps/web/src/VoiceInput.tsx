import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Popup } from "./ui";
import { useWorkspace } from "./workspace";

type Recognition = {
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
  onend: () => void;
};

export function VoiceInput({ onText }: { onText: (s: string) => void }) {
  const { notify } = useWorkspace();
  const active = useRef<Recognition | null>(null);
  const [listening, listen] = useState(false);
  useEffect(
    () => () => {
      const prev = active.current;
      active.current = null;
      prev?.abort();
    },
    [],
  );
  const speech = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Recognizer = speech.SpeechRecognition || speech.webkitSpeechRecognition;
  function start() {
    if (!Recognizer) return;
    try {
      const engine = new Recognizer();
      engine.lang = "zh-CN";
      active.current = engine;
      engine.onresult = (e) => {
        if (active.current === engine)
          onText(Array.from(e.results, (r) => r[0].transcript).join(""));
      };
      engine.onend = () => {
        if (active.current === engine) {
          active.current = null;
          listen(false);
        }
      };
      engine.onerror = () => {
        if (active.current === engine) {
          notify("语音输入失败，请检查浏览器权限和网络");
          engine.onend();
        }
      };
      engine.start();
      listen(true);
    } catch {
      active.current = null;
      listen(false);
      notify("此浏览器无法开启语音输入");
    }
  }
  return listening ? (
    <button
      aria-label="停止语音输入"
      className="icon recording"
      onClick={() => active.current?.stop()}
    >
      <Square fill="currentColor" />
    </button>
  ) : (
    <Popup
      label="语音输入"
      title="语音输入"
      className="speech-popup"
      trigger={<Mic />}
      placement="top-end"
    >
      <p>
        {Recognizer
          ? "语音将由浏览器识别，可能发送到浏览器提供商。识别后可编辑再发送。"
          : "此浏览器暂不支持语音识别，可使用系统输入法听写。"}
      </p>
      {Recognizer && (
        <button className="solid" onClick={start}>
          <Mic />
          开始听写
        </button>
      )}
    </Popup>
  );
}
