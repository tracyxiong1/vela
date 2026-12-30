import { slideThemes, type Detail } from "./api";

// Each palette has an ink, paper and accent color. Keep downloads and previews in sync.
const colors: Array<[string, string, string]> = [
  ["133f3b", "faf7ed", "f3a444"],
  ["47205f", "fff3f5", "f7a3c5"],
  ["191919", "fff7ed", "ef6742"],
  ["233c2f", "f4f3db", "e1a6af"],
  ["262625", "fff5ca", "f5b831"],
  ["343347", "fff8f4", "f1a384"],
  ["2c2b92", "efefff", "9fc5ff"],
  ["202124", "f9f9f8", "ff7456"],
  ["41392e", "fdf8ef", "feb467"],
  ["23384a", "fff7ef", "ffb480"],
  ["322b25", "f6efe2", "cba779"],
  ["344a39", "f8f4ed", "d9bb73"],
];
export function palette(job: Detail) {
  const n = job.preset?.theme ? slideThemes.indexOf(job.preset.theme) : 0;
  const [ink, paper, accent] = colors[n] || colors[0];
  return { ink, paper, accent };
}
function shorten(text: string, length: number) {
  const chars = Array.from(text);
  return chars.length > length
    ? chars
        .slice(0, length - 1)
        .join("")
        .trimEnd() + "…"
    : text;
}
function plain(text: string) {
  return text
    .replace(/^\s*[-#>*]+\s*/gm, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f*`]/g, "")
    .trim();
}
export function deck(job: Detail) {
  const report = job.report || "";
  const heading = /^##\s+([^\n]+)$/gm;
  const matches = Array.from(report.matchAll(heading), (m) => ({
    index: m.index!,
    size: m[0].length,
    title: m[1],
  })).slice(0, 64);
  if (!matches.length) matches.push({ index: 0, size: 0, title: job.prompt });
  return matches.map((match, i) => {
    const raw = report
      .slice(match.index + match.size, matches[i + 1]?.index)
      .trim();
    const hasHint = job.engine === "notes" && /\n?\*[^*\n]+\*$/.test(raw);
    const cue = hasHint ? plain(raw.split("\n").at(-1)!) : "";
    const copy = plain(hasHint ? raw.split("\n").slice(0, -1).join("\n") : raw);
    const cover = i === 0;
    const title =
      cover && job.engine === "notes"
        ? job.prompt
        : plain(match.title.replace(/^\d+[.、]\s*/, ""));
    const body = copy === title ? "" : copy;
    const max = cover ? 56 : 124;
    return {
      title: shorten(title, cover ? 36 : 40),
      body: shorten(
        body
          .split(/\n+/)
          .slice(0, cover ? 2 : 4)
          .join("\n"),
        max,
      ),
      cue,
      notes: [title, raw].join("\n\n"),
    };
  });
}
export const pageNo = (index: number) => String(index + 1).padStart(2, "0");

export async function exportDeck(job: Detail) {
  const { default: Presentation } = await import("pptxgenjs");
  const ppt = new Presentation();
  ppt.layout = "LAYOUT_WIDE";
  ppt.author = "Vela";
  ppt.title = shorten(job.prompt, 90);
  const { ink, paper, accent } = palette(job);
  const pages = deck(job);
  const fontFace = "Microsoft YaHei";
  for (const [i, page] of pages.entries()) {
    const slide = ppt.addSlide();
    const cover = !i;
    const color = cover ? paper : ink;
    slide.background = { color: cover ? ink : paper };
    const label = {
      color,
      fontFace,
      margin: 0,
      fontSize: 12,
      bold: true,
    } as const;
    slide.addShape(ppt.ShapeType.rect, {
      x: 0.82,
      y: 0.65,
      w: 0.19,
      h: 0.19,
      fill: { color: accent },
      line: { transparency: 100 },
    });
    slide.addText("V E L A", { ...label, x: 1.16, y: 0.56, w: 3, h: 0.34 });
    slide.addText(pageNo(i) + "   /   " + pageNo(pages.length - 1), {
      ...label,
      x: 10.3,
      y: 0.56,
      w: 2.2,
      h: 0.34,
      align: "right",
    });
    slide.addShape(ppt.ShapeType.line, {
      x: 0.82,
      y: 1.23,
      w: 11.68,
      h: 0,
      line: { color, width: 0.6, transparency: 65 },
    });
    slide.addText(page.title, {
      x: 0.82,
      y: cover ? 1.67 : 1.52,
      w: 11.6,
      h: cover ? 2.05 : 1.32,
      color,
      fontFace,
      bold: true,
      fontSize: cover ? 40 : 30,
      margin: 0,
      fit: "shrink",
    });
    if (page.body)
      slide.addText(page.body, {
        x: 0.82,
        y: cover ? 3.95 : 3.13,
        w: 11.6,
        h: cover ? 1.6 : 2.7,
        color,
        fontFace,
        margin: 0,
        fontSize: 20,
        fit: "shrink",
        valign: "top",
        paraSpaceAfter: 5,
      });
    if (page.cue)
      slide.addText(page.cue, {
        x: 0.82,
        y: 6.22,
        w: 11.53,
        h: 0.62,
        color,
        fontFace,
        fontSize: 15,
        margin: 0,
        italic: true,
        fit: "shrink",
      });
    slide.addNotes(page.notes);
  }
  const blob = await ppt.write({ outputType: "blob", compression: true });
  if (!(blob instanceof Blob)) throw Error("无法生成演示文稿");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "vela-" + job.id.slice(0, 8) + ".pptx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
