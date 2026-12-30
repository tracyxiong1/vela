import { useState, useEffect, type CSSProperties } from "react";
import {
  Check,
  ChevronDown,
  Ellipsis,
  SquarePlay,
  SlidersHorizontal,
  Clapperboard,
  Presentation,
  Gamepad2,
  AudioLines,
  Smartphone,
  Telescope,
  Rows3,
  PanelsTopLeft,
  Upload,
  X,
  Clock3,
  ChevronRight,
  RotateCcw,
  ShoppingCart,
  Layers,
  MapPin,
  Users,
  Package,
  ChartBar,
  ArrowUpRight,
  Search,
} from "lucide-react";
import { IconChristmasTreeFilled } from "@tabler/icons-react";
import {
  outputs,
  aspectRatios,
  genres,
  slideLengths,
  slideThemes,
  shotDurations,
  type Format,
  type Preset,
} from "./api";
import { Asset, Popup, WindowCode } from "./ui";
import { useWorkspace } from "./workspace";

export const examples = [
  {
    title: "调研一个课题",
    subtitle: "检索论文，附上 DOI 来源",
    engine: "papers",
    prompt: "Retrieval augmented generation for large language models",
  },
  {
    title: "分析一份数据",
    subtitle: "统计 CSV 的关键指标",
    engine: "csv",
    prompt: "统计各月的收入与订单量",
    filename: "月度数据.csv",
    material: "月份,收入,订单量\n1月,42000,280\n2月,49500,330\n3月,58200,388",
  },
  {
    title: "整理会议纪要",
    subtitle: "从原文中提取待办事项",
    engine: "notes",
    prompt: "整理产品周会的行动项",
    filename: "产品周会.txt",
    material:
      "新版首页已通过评审。\n小林负责周三前完成埋点。\n下周安排五位用户参与访谈。\n小周跟进灰度反馈，周五同步。",
  },
] as const;

type Idea = { name: string; short?: string; placeholder: string };
export const deckTopics = [
  "分析竞争者市场和定位",
  "研究产品发布的市场机会",
  "创建战略商业回顾演示文稿",
  "构建季度销售绩效仪表板",
  "制作团队入职培训演示文稿",
  "展示新产品的设计理念",
];
export const formats: Record<Format, Idea> = {
  slides: {
    name: "制作幻灯片",
    short: "幻灯片",
    placeholder: "描述您的演示主题",
  },
  website: {
    name: "创建网站",
    short: "网站",
    placeholder: "描述您想创建的网站",
  },
  game: { name: "制作游戏", short: "游戏", placeholder: "描述您想制作的游戏" },
  video: { name: "视频", placeholder: "描述您想要的视频分镜" },
  design: { name: "设计", placeholder: "描述您的设计想法" },
  app: { name: "移动应用", placeholder: "描述您的移动应用" },
  audio: { name: "音频", placeholder: "描述您的音频主题" },
};

export function FormatIcon({ format }: { format: Format }) {
  if (format === "game") return <Gamepad2 />;
  if (format === "app") return <Smartphone />;
  if (format === "audio") return <AudioLines />;
  if (format === "website") return <WindowCode />;
  if (format === "video") return <SquarePlay />;
  return <Asset name={format} />;
}

const pad = (v: number) => String(v).padStart(2, "0");
function untilNewYear() {
  const now = new Date();
  const sec = Math.floor(
    (new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime()) / 1000,
  );
  return sec < 360000
    ? pad(Math.floor(sec / 3600)) +
        ":" +
        pad(Math.floor(sec / 60) % 60) +
        ":" +
        pad(sec % 60)
    : "还有 " + Math.ceil(sec / 86400) + " 天";
}
export function Holiday() {
  const { open } = useWorkspace();
  const [time, display] = useState(untilNewYear);
  useEffect(() => {
    const timer = setInterval(() => display(untilNewYear()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <button
      aria-label="探索节日模板"
      className="holiday"
      onClick={() => open("holiday")}
    >
      <IconChristmasTreeFilled size={21} className="holiday-tree" />
      <span>
        <span className="holiday-prefix">节日特辑：</span>新年创作灵感
      </span>
      <time aria-label="新年倒计时">
        <Clock3 />
        {time}
      </time>
      <ChevronRight />
    </button>
  );
}

export function QuickActions({ research }: { research: () => void }) {
  const { open } = useWorkspace();
  return (
    <div className="quick">
      <button className="web" onClick={() => open("website")}>
        <FormatIcon format="website" />
        构建网站
      </button>
      <button className="slides" onClick={() => open("slides")}>
        <FormatIcon format="slides" />
        制作幻灯片
      </button>
      <button className="research" onClick={research}>
        <Telescope />
        研究一个主题
      </button>
      <button className="video" onClick={() => open("video")}>
        <FormatIcon format="video" />
        制作视频
      </button>
      <button className="further" onClick={() => open("explore")}>
        <Ellipsis />
        探索更多
      </button>
    </div>
  );
}

export function PresetControls({
  preset,
  update,
  attach,
  compact,
}: {
  preset: Preset;
  update: (preset?: Preset) => void;
  attach: () => void;
  compact: boolean;
}) {
  const { format, length, ratio, genre, seconds } = preset;
  const info = formats[format];
  const modeChip = (
    <button
      className="mode-chip"
      aria-label={"取消" + info.name}
      onClick={() => update()}
      title="退出此模式"
    >
      <FormatIcon format={format} />
      {info.short || info.name}
      <X />
    </button>
  );
  if (compact)
    return (
      <>
        {modeChip}
        <Popup
          label="创作参数"
          className="compact-options"
          buttonClass="icon"
          placement="top-start"
          trigger={<SlidersHorizontal />}
        >
          <b>{format === "slides" ? "PowerPoint" : outputs[format]}</b>
          {format === "slides" && (
            <>
              <small>页数</small>
              <div>
                {slideLengths.map((l) => (
                  <button
                    key={l}
                    aria-pressed={l === (length || "8–12")}
                    data-stay
                    onClick={() => update({ ...preset, length: l })}
                  >
                    {l} 页
                  </button>
                ))}
              </div>
              <small>主题</small>
              <div>
                {slideThemes.map((theme) => (
                  <button
                    key={theme}
                    aria-pressed={theme === (preset.theme || "典雅墨绿")}
                    data-stay
                    onClick={() => update({ ...preset, theme })}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </>
          )}
          {format === "video" && (
            <>
              <small>分镜风格</small>
              <div>
                {genres.map((g) => (
                  <button
                    key={g}
                    aria-pressed={g === (genre || "经典")}
                    data-stay
                    onClick={() => update({ ...preset, genre: g })}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <small>画幅</small>
              <div>
                {aspectRatios.map((r) => (
                  <button
                    key={r}
                    aria-pressed={r === (ratio || "9:16")}
                    data-stay
                    onClick={() => update({ ...preset, ratio: r })}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <small>时长</small>
              <div>
                {shotDurations.map((n) => (
                  <button
                    key={n}
                    aria-pressed={n === (seconds || 5)}
                    data-stay
                    onClick={() => update({ ...preset, seconds: n })}
                  >
                    {n} 秒
                  </button>
                ))}
              </div>
            </>
          )}
          <hr />
          <button onClick={attach}>
            <Upload />
            导入素材
          </button>
          <button onClick={() => update()}>
            <X />
            退出此模式
          </button>
        </Popup>
      </>
    );
  return (
    <>
      {modeChip}
      {format === "video" ? (
        <>
          <Popup
            label="分镜风格"
            buttonClass="toolbar-chip"
            trigger={
              <>
                <Clapperboard />
                {genre || "经典"}
                <ChevronDown />
              </>
            }
          >
            {genres.map((item) => (
              <button
                key={item}
                onClick={() => update({ ...preset, genre: item })}
              >
                {item}
                {item === (genre || "经典") && <Check className="end" />}
              </button>
            ))}
          </Popup>
          <Popup
            label="画幅和时长"
            buttonClass="toolbar-chip"
            trigger={
              <>
                <Smartphone />
                {ratio || "9:16"} · {seconds || 5} 秒 · 分镜
                <ChevronDown />
              </>
            }
          >
            {aspectRatios.map((item) => (
              <button
                key={item}
                data-stay
                onClick={() => update({ ...preset, ratio: item })}
              >
                {item}
                {item === (ratio || "9:16") && <Check className="end" />}
              </button>
            ))}
            <hr />
            {shotDurations.map((item) => (
              <button
                key={item}
                onClick={() => update({ ...preset, seconds: item })}
              >
                {item} 秒{item === (seconds || 5) && <Check className="end" />}
              </button>
            ))}
          </Popup>
        </>
      ) : (
        <Popup
          label="创作设置"
          buttonClass="toolbar-chip"
          trigger={
            <>
              {format === "slides" ? (
                <>
                  <Presentation />
                  PowerPoint
                </>
              ) : (
                <>
                  <PanelsTopLeft />
                  {outputs[format]}
                </>
              )}
              <ChevronDown />
            </>
          }
        >
          <button onClick={attach}>
            <Upload />
            导入素材
          </button>
          <button onClick={() => update()}>
            <X />
            退出此模式
          </button>
        </Popup>
      )}
      {format === "slides" && (
        <Popup
          label="选择页数"
          className="length-picker"
          buttonClass="toolbar-chip"
          trigger={
            <>
              <Rows3 />
              {length || "8–12"}
            </>
          }
        >
          {slideLengths.map((n) => (
            <button key={n} onClick={() => update({ ...preset, length: n })}>
              {n} 页{n === (length || "8–12") && <Check className="end" />}
            </button>
          ))}
        </Popup>
      )}
      {format === "slides" && preset.theme && (
        <Popup
          label="幻灯片主题"
          buttonClass="toolbar-chip"
          trigger={
            <>
              {preset.theme}
              <ChevronDown />
            </>
          }
        >
          {slideThemes.map((theme) => (
            <button key={theme} onClick={() => update({ ...preset, theme })}>
              {theme}
              {theme === preset.theme && <Check className="end" />}
            </button>
          ))}
        </Popup>
      )}
    </>
  );
}

const samples = [
  [
    "检索增强生成如何改善大模型回答？",
    "Retrieval augmented generation for large language models",
    "机器学习",
    "文献综述",
  ],
  [
    "如何降低城市的热岛效应？",
    "Urban heat islands trees green infrastructure systematic review",
    "城市规划",
    "干预措施",
  ],
  [
    "如何预测海浪和潮汐？",
    "Ocean wave forecasting tidal prediction",
    "海洋科学",
    "预测模型",
  ],
  [
    "睡眠与记忆巩固之间有什么关系？",
    "Sleep and memory consolidation review",
    "认知科学",
    "研究方法",
  ],
];
const topics = [
  ["比较储能材料", "Energy storage materials comparison", ShoppingCart],
  ["对比团队协作工具", "Collaborative software remote teamwork", Layers],
  ["筛选低碳出行方案", "Low carbon travel methods emissions", MapPin],
  ["探索人机协作", "Human AI collaboration", Users],
  ["研究可持续包装", "Sustainable packaging", Package],
  ["调研数据可视化", "Data visualization effectiveness", ChartBar],
  ["分析消费趋势", "Consumer behavior trends", ShoppingCart],
  ["研究可穿戴设备", "Wearable technology", Layers],
  ["了解城市更新", "Urban regeneration", MapPin],
  ["研究远程办公", "Remote work productivity", Users],
  ["分析循环经济", "Circular economy", Package],
  ["调研深度学习", "Deep learning systems", ChartBar],
] as const;
export function Research({
  fill,
  close,
}: {
  fill: (prompt: string) => void;
  close: () => void;
}) {
  const [start, change] = useState(0);
  return (
    <section className="research-box">
      <div className="suggestion-head">
        <h2>开始使用 Research</h2>
        <button className="icon" aria-label="关闭研究" onClick={close}>
          <X />
        </button>
      </div>
      <div className="research-content">
        <h3>报告样例</h3>
        <div className="studies">
          {samples.map(([title, query, field, kind], index) => (
            <button key={title} onClick={() => fill(query)}>
              <div className={"study-diagram chart-" + index} aria-hidden>
                <small>● {kind}</small>
                <b>{["RAG", "城市热岛", "潮汐", "睡眠与记忆"][index]}</b>
                <div>
                  {[84, 66, 40, 20].map((size) => (
                    <i
                      key={size}
                      style={{ "--amount": size + "%" } as CSSProperties}
                    />
                  ))}
                </div>
              </div>
              <ArrowUpRight />
              <span>{title}</span>
              <small>
                <Search />
                {field}
              </small>
            </button>
          ))}
        </div>
        <h3>
          研究任意主题
          <button onClick={() => change(start ? 0 : 6)}>
            <RotateCcw />
            刷新
          </button>
        </h3>
        <div className="topics">
          {topics.slice(start, start + 6).map(([topic, query, Icon]) => (
            <button key={topic} onClick={() => fill(query)}>
              <Icon />
              {topic}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
