import { parse } from "csv-parse/sync";
import { z } from "zod";

export type Progress = (kind: "plan" | "tool", text: string) => void;
export class TaskError extends Error {}
function clean(value: string) {
  return value.replace(/[[\]<>|\n\r]/g, " ").trim();
}

export function outline(raw: string, send: Progress) {
  const sentences = raw
    .split(/(?<=[。！？!?])|\n+/)
    .map((s) => s.replace(/^[\s*#-]+|[\s*#-]+$/g, ""))
    .filter(Boolean);
  const unique = [...new Set(sentences)];
  const actions = unique.filter((s) =>
    /需要|负责|待办|跟进|完成|安排|截止|下周|TODO|action/i.test(s),
  );
  send("tool", `切分原文 · ${sentences.length} 个片段`);
  send("tool", `去重并匹配行动词 · 命中 ${actions.length} 条`);
  return [
    "# 材料整理",
    "",
    "## 行动项候选",
    "",
    ...(actions.length
      ? actions.map((s) => "- [ ] " + s)
      : ["没有匹配到行动词。"]),
    "",
    "## 原文摘录",
    "",
    ...unique.slice(0, 25).map((s) => "- " + s),
    "",
    "---",
    "本地规则提取，摘录按原文顺序最多展示 25 条。请核对行动项。",
  ].join("\n");
}

const formatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const invalidCSV = "请提供带表头的 CSV，每行列数须相同，最多支持 80 列。";

export function analyze(raw: string, send: Progress) {
  let rows: string[][];
  try {
    rows = parse(raw, { bom: true });
  } catch {
    throw new TaskError(invalidCSV);
  }
  const [header, ...body] = rows;
  if (!body.length || header.length > 80) throw new TaskError(invalidCSV);
  send("tool", `读取 CSV · ${body.length} 行数据，${header.length} 列`);
  const lines = [
    "# 数据概览",
    "",
    `共 ${body.length} 行记录，${header.length} 个字段。`,
    "",
    "| 字段 | 有效数 | 缺失数 | 最小值 | 最大值 | 平均值 | 合计 |",
    "|---|---:|---:|---:|---:|---:|---:|",
  ];
  let count = 0;
  header.forEach((name, i) => {
    const values = body.map((row) => row[i].trim()).filter(Boolean);
    if (
      !values.length ||
      values.some((s) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))
    )
      return;
    const numbers = values.map(Number);
    if (!numbers.every(Number.isFinite)) return;
    // Compensated summation preserves small terms when magnitudes differ.
    let sum = 0,
      correction = 0;
    for (const x of numbers) {
      const t = sum + x;
      correction += Math.abs(sum) >= Math.abs(x) ? sum - t + x : x - t + sum;
      sum = t;
    }
    const total = sum + correction;
    if (!Number.isFinite(total))
      throw new TaskError("数值合计超过可计算范围。");
    const n = numbers.length;
    const stats = [
      Math.min(...numbers),
      Math.max(...numbers),
      total / n,
      total,
    ].map((v) => formatter.format(v));
    lines.push(
      `| ${clean(name)} | ${n} | ${body.length - n} | ${stats.join(" | ")} |`,
    );
    count++;
  });
  if (!count) throw new TaskError("未识别到数值列。请检查小数、单位和分隔符。");
  send("tool", `计算描述统计 · ${count} 个数值字段`);
  return [
    ...lines,
    "",
    "只统计非空值均为有限数字的列，空白不计入均值。结果保留两位小数。",
  ].join("\n");
}

const item = z.object({
  DOI: z.string(),
  title: z.array(z.string()),
  "container-title": z.array(z.string()).optional(),
  "is-referenced-by-count": z.number().default(0),
  author: z
    .array(
      z.object({ family: z.string().optional(), name: z.string().optional() }),
    )
    .optional(),
  published: z
    .object({ "date-parts": z.array(z.array(z.number())) })
    .optional(),
});

export async function papers(query: string, send: Progress) {
  query = query.trim().replace(/\s+/g, " ").slice(0, 240);
  if (!query) throw new TaskError("请提供检索词。");
  send("tool", "检索 Crossref · " + query);
  const params = new URLSearchParams({
    "query.bibliographic": query,
    rows: "8",
    select: "DOI,title,author,published,container-title,is-referenced-by-count",
  });
  const found = new Map<string, z.infer<typeof item>>();
  try {
    const response = await fetch("https://api.crossref.org/works?" + params, {
      headers: {
        "User-Agent": "Vela/1.0 (https://github.com/tracyxiong1/vela)",
      },
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw Error();
    const data = z
      .object({ message: z.object({ items: z.array(z.unknown()) }) })
      .parse(await response.json());
    for (const row of data.message.items.slice(0, 8)) {
      const result = item.safeParse(row);
      if (!result.success) continue;
      const doi = result.data.DOI.trim();
      if (doi && result.data.title[0]?.trim() && !found.has(doi))
        found.set(doi, result.data);
    }
  } catch {
    throw new TaskError("文献服务暂时无法访问，请稍后重试。");
  }
  if (!found.size)
    throw new TaskError("未找到含 DOI 的记录，请换用英文关键词重试。");
  send("tool", `校验标题与 DOI · 保留 ${found.size} 条不重复的记录`);
  const ranked = [...found].sort(
    ([, a], [, b]) => b["is-referenced-by-count"] - a["is-referenced-by-count"],
  );
  const top = ranked[0][1];
  const lines = [
    "# 文献速览 · " + clean(query),
    "",
    `检索日期 ${new Date().toISOString().slice(0, 10)} UTC · 数据来自 Crossref，仅整理公开元数据，未阅读全文。`,
    "",
    `按检索相关性取前 8 条，去重后共 ${ranked.length} 条。按 Crossref 记录的被引次数排序。`,
    "",
    "## 优先阅读",
    "",
    `样本中被引次数最高的是《${clean(top.title[0])}》（${top["is-referenced-by-count"]} 次）。`,
    "",
    "## 文献与来源",
    "",
  ];
  for (const [i, [doi, paper]] of ranked.entries()) {
    const author = paper.author?.[0];
    const link = encodeURIComponent(doi)
      .replaceAll("%2F", "/")
      .replaceAll("(", "%28")
      .replaceAll(")", "%29");
    lines.push(
      `### ${i + 1}. ${clean(paper.title[0])}`,
      "",
      [
        clean(author?.family || author?.name || "佚名"),
        paper.published?.["date-parts"][0]?.[0] ?? "未知",
        clean(paper["container-title"]?.[0] || "未标注期刊"),
        `被引 ${paper["is-referenced-by-count"]} 次`,
      ].join(" · "),
      "",
      `[查看原始文献 DOI](https://doi.org/${link})`,
      "",
    );
  }
  return [
    ...lines,
    "---",
    "被引次数随时间变化，不能单独用于判断研究质量。",
  ].join("\n");
}
