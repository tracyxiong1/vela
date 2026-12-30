import { useEffect, useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  Presentation,
  ArrowUpRight,
  ArrowDownWideNarrow,
  Coffee,
  Check,
  Waves,
  Shirt,
} from "lucide-react";
import { outputs, slideThemes, type Format, type Preset } from "./api";
import { dateLabel } from "./ui";
import { examples, FormatIcon, deckTopics } from "./Inspiration";
import { useWorkspace, type GalleryName, type Seed } from "./workspace";

type Entry = {
  title: string;
  asset: string;
  detail?: string;
  prompt?: string;
  options?: Partial<Omit<Preset, "format">>;
};
type Group = { name: string; cards: Entry[] };

const groups: Record<Format, Group> = {
  app: {
    name: "移动应用",
    cards: [
      { title: "Roast", asset: "coffee", detail: "精品咖啡与冲煮日志" },
      { title: "Tally", asset: "habit", detail: "日常习惯打卡与极简随手记" },
      { title: "Tidepool", asset: "waves", detail: "本地浪况、潮汐与冲浪板志" },
      { title: "Drape", asset: "closet", detail: "极简胶囊衣橱与日常穿搭助手" },
    ],
  },
  game: {
    name: "游戏开发",
    cards: [
      { title: "灯塔岛探险", asset: "art-30", detail: "解谜探索" },
      { title: "骑行日记", asset: "art-29", detail: "横版冒险" },
      { title: "猫与秋天", asset: "art-24", detail: "休闲养成" },
      { title: "折叠空间", asset: "art-20", detail: "空间拼图" },
    ],
  },
  design: {
    name: "设计与图像",
    cards: [
      { title: "设计一套品牌名片", asset: "design-48" },
      { title: "设计音乐节海报", asset: "design-49" },
      { title: "设计咖啡包装", asset: "design-51" },
      { title: "设计自行车宣传页", asset: "design-52" },
      { title: "设计美妆广告", asset: "design-53" },
      { title: "自然光下的柑橘", asset: "art-16" },
      { title: "春日窗景", asset: "art-23" },
      { title: "夏季护肤品", asset: "art-22" },
    ],
  },
  website: {
    name: "网站",
    cards: [
      {
        title: "数据追踪器",
        asset: "site-40",
        detail: "数据分析",
        prompt: "设计一个销售数据分析仪表盘，支持按时间比较趋势。",
      },
      {
        title: "山野旅店",
        asset: "site-46",
        detail: "在线预约",
        prompt: "为一家山景旅馆规划网站和客房预订流程。",
      },
      {
        title: "午后烘焙",
        asset: "site-38",
        detail: "食品饮料",
        prompt: "为手作面包店设计线上店铺和自提服务。",
      },
      {
        title: "The Velvet Lounge",
        asset: "site-45",
        detail: "课程与活动",
        prompt: "为独立音乐空间策划演出日历和购票入口。",
      },
      { title: "空间设计作品集", asset: "site-44", detail: "作品集" },
      { title: "自行车品牌官网", asset: "design-52", detail: "网店" },
      { title: "Echoes Festival", asset: "design-49", detail: "课程与活动" },
      { title: "LUVERA 品牌手册", asset: "design-53", detail: "作品集" },
    ],
  },
  slides: {
    name: "幻灯片",
    cards: slideThemes.map((title, i) => ({
      title,
      asset: "slide-" + i,
      prompt: deckTopics[i % deckTopics.length],
    })),
  },
  video: {
    name: "视频",
    cards: [
      { title: "冬日雪橇", asset: "video-13", detail: "短片" },
      { title: "节日礼物", asset: "video-14", detail: "产品广告" },
      { title: "林间奇遇", asset: "video-15", detail: "AI 短剧" },
      { title: "抹茶拿铁", asset: "art-28", detail: "产品展示" },
      { title: "雪夜追光", asset: "video-12", detail: "短片" },
      { title: "海边假期", asset: "art-17", detail: "短片" },
      { title: "香氛广告", asset: "art-22", detail: "产品广告" },
      { title: "海报设计教程", asset: "design-49", detail: "讲解视频" },
      { title: "蓝天花语", asset: "art-18", detail: "短片" },
      { title: "森林晨雾", asset: "art-27", detail: "短片" },
      { title: "居家布置", asset: "art-23", detail: "讲解视频" },
      { title: "护肤精华", asset: "art-36", detail: "产品展示" },
    ],
  },
  audio: {
    name: "音频",
    cards: [
      { asset: "art-32", title: "音乐节现场访谈" },
      { asset: "art-19", title: "建筑师的工作室" },
      { asset: "art-27", title: "晨间冥想引导" },
      { asset: "art-29", title: "城市漫步播客" },
    ],
  },
};
const holiday: Entry[] = [
  {
    title: "节日限定礼盒",
    asset: "video-14",
    prompt: "设计一份节日限定礼盒的发布方案，突出包装细节和开箱体验。",
  },
  {
    title: "冬日旅行计划",
    asset: "video-13",
    prompt: "规划一次冬日森林旅行，按时间列出行程安排与行前准备。",
  },
  {
    title: "新年目标",
    asset: "slide-5",
    prompt: "制作新年工作计划的演示大纲，按季度梳理目标和里程碑。",
  },
  {
    title: "年终回顾",
    asset: "slide-10",
    prompt: "整理一年来最重要的项目和成长，制作一份年终回顾。",
  },
];
const intros: Record<GalleryName, [string, string, string, string]> = {
  explore: [
    "把游戏创意变成设计方案",
    "从主题、目标和操作开始，梳理玩法、关卡与挑战。",
    "explore",
    "游戏",
  ],
  game: [
    "设计属于你的游戏",
    "梳理玩家目标、操作反馈和关卡节奏。",
    "explore",
    "游戏",
  ],
  app: [
    "从移动应用的想法开始",
    "写下目标用户和使用场景，整理首版应用的界面与核心流程。",
    "websites",
    "移动应用",
  ],
  website: [
    "找到起点，挑一个开始创作",
    "浏览网站与工具示例，选择一个方向，定制自己的网站方案。",
    "websites",
    "网站",
  ],
  design: [
    "把灵感变成设计简报",
    "说明受众、内容和要求，整理一份便于沟通的视觉方案。",
    "design-51",
    "设计",
  ],
  slides: [
    "Vela 幻灯片",
    "输入一个主题或导入已有素材，按页编排内容。预览后可下载可编辑的 PowerPoint 演示文稿。",
    "slide-5",
    "幻灯片",
  ],
  video: [
    "从故事到分镜",
    "把故事情节拆解成具体镜头，整理画面与旁白提示。",
    "video-13",
    "视频",
  ],
  audio: [
    "写下你的声音故事",
    "从一个话题开始，安排开场、正文和结尾。",
    "art-32",
    "音频",
  ],
  holiday: [
    "新年创作灵感",
    "从冬日故事到年度回顾，选择一份模板开始创作。",
    "video-14",
    "节日模板",
  ],
};
const sections: Format[] = ["app", "game", "design"];
type Choose = (format: Format, item: Entry) => void;
const img = (name: string) => "/showcase/" + name + ".webp";

function Hero({ page, select }: { page: GalleryName; select: Choose }) {
  const { open } = useWorkspace();
  const [pos, slide] = useState(0);
  const [hover, pause] = useState(false);
  const choices: GalleryName[] =
    page === "holiday"
      ? ["holiday"]
      : page === "explore"
        ? ["explore", "app", "design"]
        : [
            page,
            ...(["website", "slides", "design"] as GalleryName[]).filter(
              (p) => p !== page,
            ),
          ];
  useEffect(() => {
    if (
      hover ||
      choices.length < 2 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const interval = setInterval(
      () => slide((i) => (i + 1) % choices.length),
      9000,
    );
    return () => clearInterval(interval);
  }, [hover, choices.length]);
  const key = choices[pos] || choices[0];
  const [title, description, asset, label] = intros[key];
  const format =
    key === "explore" ? "game" : key === "holiday" ? "design" : key;
  return (
    <div
      className="hero-slider"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
    >
      <div className="gallery-hero" key={key}>
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="hero-actions">
            <button
              className="solid"
              onClick={() =>
                page === "explore" || page !== key
                  ? open(format)
                  : document
                      .getElementById("gallery-cards")
                      ?.scrollIntoView({ block: "start", behavior: "smooth" })
              }
            >
              探索{label}
            </button>
            <button
              className="outline"
              onClick={() =>
                select(
                  format,
                  key === "holiday" ? holiday[0] : groups[format].cards[0],
                )
              }
            >
              试用提示词
            </button>
          </div>
        </div>
        <img alt="" src={img(asset)} />
      </div>
      {choices.length > 1 && (
        <div className="slider-controls">
          {choices.map((p, i) => (
            <button
              aria-label={intros[p][0]}
              aria-pressed={pos === i}
              key={p}
              onClick={() => slide(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Shelf({
  format,
  select,
  limit,
  items,
}: {
  format: Format;
  select: Choose;
  limit?: number;
  items?: Entry[];
}) {
  const { open } = useWorkspace();
  const { name, cards } = groups[format];
  const list = (items || cards).slice(0, limit);
  if (!list.length) return <p className="blank">没有匹配的模板</p>;
  return (
    <section className={"shelf " + format}>
      {limit && (
        <div className="shelf-head">
          <h2>{name}</h2>
          <button onClick={() => open(format)}>
            查看全部
            <ChevronRight />
          </button>
        </div>
      )}
      <div className="tile-grid">
        {list.map((item, i) => {
          const Icon = [Coffee, Check, Waves, Shirt][i % 4];
          return (
            <button
              key={item.asset}
              onClick={() => select(format, item)}
              className="tile"
            >
              <img src={img(item.asset)} alt="" loading="lazy" />
              <div>
                {format === "app" && (
                  <i>
                    <Icon />
                  </i>
                )}
                <span className="truncate">{item.title}</span>
                {item.detail && (
                  <small className="truncate">{item.detail}</small>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Slides({ select }: { select: Choose }) {
  const { data, open } = useWorkspace();
  const [personal, toggle] = useState(false);
  const [reverse, sort] = useState(false);
  const previous = data.tasks.filter(
    (item) => item.preset?.format === "slides" && !item.archived,
  );
  const library = groups.slides.cards.filter(
    (item) => !personal || previous.some((p) => p.preset?.theme === item.title),
  );
  return (
    <>
      <div className="shelf-head">
        <h2>我的幻灯片</h2>
        <button onClick={() => open("creations")}>
          查看全部
          <ChevronRight />
        </button>
      </div>
      <div className="recent-decks">
        {previous.slice(0, 4).map((item) => (
          <a key={item.id} href={"#" + item.id}>
            <Presentation />
            <span className="truncate">{item.name || item.prompt}</span>
            <small>{dateLabel(item.created)}</small>
          </a>
        ))}
        {!previous.length && (
          <button
            onClick={() =>
              document
                .querySelector<HTMLTextAreaElement>(".composer textarea")
                ?.focus()
            }
          >
            <Plus />
            新建幻灯片
          </button>
        )}
      </div>
      <div className="gallery-tabs">
        <button aria-pressed={!personal} onClick={() => toggle(false)}>
          精选模板
        </button>
        <button aria-pressed={personal} onClick={() => toggle(true)}>
          我用过的
        </button>
        <button
          aria-pressed={reverse}
          aria-label="反向排列模板"
          className="icon end"
          onClick={() => sort(!reverse)}
        >
          <ArrowDownWideNarrow />
        </button>
      </div>
      <Shelf
        format="slides"
        select={select}
        items={reverse ? library.reverse() : library}
      />
    </>
  );
}

function WebsiteIdeas({
  select,
  filter,
}: {
  select: Choose;
  filter: (name: string) => void;
}) {
  const { cards } = groups.website;
  const [expanded, show] = useState(false);
  const [start, jump] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  function scroll() {
    const row = strip.current!;
    row.scrollTo({ left: start ? 0 : row.scrollWidth, behavior: "smooth" });
    jump(!start);
  }
  return (
    <>
      <div className="shelf-head solution-head">
        <div>
          <h2>解决方案</h2>
          <small>为商店、预约和客户服务设计网站</small>
        </div>
        <button
          onClick={() => {
            show(!expanded);
            jump(false);
          }}
        >
          {expanded ? "收起" : "查看全部"}
          <ChevronRight />
        </button>
      </div>
      <div className="solutions">
        <div
          className={"solution-strip" + (expanded ? " expanded" : "")}
          ref={strip}
        >
          {cards.map((item) => (
            <button
              key={item.asset}
              className="tile"
              onClick={() => select("website", item)}
            >
              <img src={img(item.asset)} alt="" />
              <span className="truncate">{item.title}</span>
              <div>
                <small>{item.detail}</small>
                <small>{item.detail === "作品集" ? "画廊" : "在线服务"}</small>
              </div>
            </button>
          ))}
        </div>
        {!expanded && (
          <button
            aria-label={start ? "上一组方案" : "下一组方案"}
            className={"round solution-nav" + (start ? " back" : "")}
            onClick={scroll}
          >
            {start ? <ChevronLeft /> : <ChevronRight />}
          </button>
        )}
      </div>
      <div className="need-chips">
        按需求浏览
        {["全部", "在线预约", "数据分析", "网店", "食品饮料", "课程与活动"].map(
          (item) => (
            <button
              key={item}
              onClick={() => {
                filter(item);
                document
                  .getElementById("site-styles")
                  ?.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
            >
              {item === "全部" ? "网站" : item}
              <ChevronRight />
            </button>
          ),
        )}
      </div>
      <div className="solution-head" id="site-styles">
        <h2>设计灵感</h2>
        <small>选一个视觉方向，开始规划你的网站</small>
      </div>
    </>
  );
}

const videoStyles: Entry[] = [
  {
    title: "产品广告",
    asset: "art-22",
    options: { genre: "产品广告" },
    prompt: "为香水撰写一段有自然光影的短片分镜。",
  },
  {
    title: "讲解视频",
    asset: "art-19",
    options: { genre: "讲解视频", ratio: "16:9", seconds: 30 },
    prompt: "用画面和解说介绍这间工作室。",
  },
  {
    title: "网站转发布视频",
    asset: "site-44",
    options: { genre: "产品广告", ratio: "16:9", seconds: 15 },
    prompt: "将网站首页、核心功能与注册入口编排成产品发布短片。",
  },
  {
    title: "产品展示",
    asset: "design-51",
    options: { genre: "经典", seconds: 15 },
    prompt: "用特写展示咖啡品牌的包装、打开过程和冲泡体验。",
  },
];

function VideoIdeas({ select }: { select: Choose }) {
  return (
    <div className="video-ideas">
      {videoStyles.map((item) => (
        <button key={item.asset} onClick={() => select("video", item)}>
          <img src={img(item.asset)} alt="" />
          <span>{item.title}</span>
          <ArrowUpRight />
        </button>
      ))}
    </div>
  );
}

export function Gallery({
  page,
  apply,
}: {
  page: GalleryName;
  apply: (seed: Seed) => void;
}) {
  const { open } = useWorkspace();
  const [filter, change] = useState("全部");
  const [text, find] = useState("");
  const explore = page === "explore";
  const [category, browse] = useState<Format | "all" | "tools">("all");
  function select(format: Format, item: Entry) {
    const preset: Preset = { format, ...item.options };
    if (format === "slides")
      preset.theme = slideThemes.find((t) => t === item.title) || "典雅墨绿";
    apply({
      preset,
      prompt:
        item.prompt ||
        "请为「" +
          item.title +
          "」" +
          (item.detail ? "（" + item.detail + "）" : "") +
          "编写" +
          outputs[format] +
          "。",
    });
  }
  const group =
    page === "holiday" || page === "explore" ? undefined : groups[page];
  const matching = group?.cards.filter(
    (c) =>
      (filter === "全部" || filter === c.detail) &&
      (c.title + " " + (c.detail || ""))
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  );
  return (
    <div className="gallery-scroll">
      <div className={"gallery-body gallery-" + page}>
        {explore && (
          <div className="gallery-tabs">
            <button
              aria-pressed={category === "all"}
              onClick={() => browse("all")}
            >
              精选
            </button>
            {sections.map((key) => (
              <button
                key={key}
                aria-pressed={category === key}
                onClick={() => browse(key)}
              >
                {groups[key].name}
              </button>
            ))}
            <button
              aria-pressed={category === "tools"}
              onClick={() => browse("tools")}
            >
              更多工具
            </button>
          </div>
        )}
        {page !== "video" && category !== "tools" && (
          <Hero
            key={category}
            page={category !== "all" ? category : page}
            select={select}
          />
        )}
        <div id="gallery-cards">
          {page === "holiday" ? (
            <>
              <div className="shelf-head">
                <h2>节日模板</h2>
              </div>
              <Shelf
                format="design"
                select={(_, item) =>
                  select(
                    item.asset.startsWith("slide") ? "slides" : "design",
                    item,
                  )
                }
                items={holiday}
              />
            </>
          ) : page === "slides" ? (
            <Slides select={select} />
          ) : explore ? (
            category === "tools" ? (
              <div className="templates">
                {examples.map((e) => (
                  <button key={e.title} onClick={() => apply(e)}>
                    <Search />
                    <strong>{e.title}</strong>
                    <small>{e.subtitle}</small>
                  </button>
                ))}
                <button onClick={() => open("audio")}>
                  <FormatIcon format="audio" />
                  <strong>音频</strong>
                  <small>创作音频脚本</small>
                </button>
              </div>
            ) : category === "all" ? (
              sections.map((k) => (
                <Shelf key={k} format={k} select={select} limit={4} />
              ))
            ) : (
              <Shelf format={category} select={select} />
            )
          ) : (
            <>
              {page === "website" && (
                <WebsiteIdeas select={select} filter={change} />
              )}
              <div className="gallery-tabs">
                {[
                  "全部",
                  ...new Set(
                    group!.cards
                      .map((c) => c.detail)
                      .filter((c): c is string => !!c),
                  ),
                ].map((item) => (
                  <button
                    key={item}
                    aria-pressed={filter === item}
                    onClick={() => change(item)}
                  >
                    {item}
                  </button>
                ))}
                <label className="page-search">
                  <Search />
                  <input
                    aria-label="搜索模板"
                    placeholder={
                      page === "website" ? "搜索所有网站" : "搜索模板"
                    }
                    value={text}
                    onChange={(e) => find(e.target.value)}
                  />
                </label>
              </div>
              {page === "video" && filter === "全部" && !text && (
                <VideoIdeas select={select} />
              )}
              <Shelf format={page} select={select} items={matching} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
