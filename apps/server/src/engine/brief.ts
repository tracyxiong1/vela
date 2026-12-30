import {
  outputs,
  type Format,
  type Preset,
  type Submission,
} from "@vela/shared";
import type { Progress } from "./tools.ts";

const sections: Record<Format, string[]> = {
  slides: [
    "封面｜用一句话点出主题和目标受众",
    "背景｜描述当前场景",
    "问题｜从材料中挑选一个关键矛盾",
    "目标｜列出预期成果",
    "洞察｜标出最重要的发现",
    "证据｜给出数据或原话",
    "对比｜并列展示可选的路径",
    "方案｜说明推荐方案的步骤",
    "示例｜用一个案例说明如何落地",
    "试验｜安排一次小范围验证",
    "风险｜列出可能的阻力",
    "资源｜核对人力、时间和预算",
    "里程碑｜标明每个阶段的产出",
    "衡量｜说明如何验收",
    "回顾｜重申核心结论",
    "下一步｜明确谁在什么时间采取行动",
  ],
  website: [
    "首页首屏｜一句话说明访问者能获得什么",
    "导航｜按访问者的首要目标排序入口",
    "核心内容｜为每一项主要服务准备一条证据",
    "关键操作｜明确主按钮文案与跳转目的地",
    "移动端｜把最重要的信息放在首屏，检查触控操作",
    "上线检查｜验证链接、表单和无障碍访问",
  ],
  game: [
    "目标｜说明玩家达成什么条件时获胜",
    "操作｜列出输入动作及即时反馈",
    "规则｜列出每轮的可用资源和约束",
    "挑战｜设计逐步提高的难度",
    "结束｜明确失败提示、得分和重试方式",
  ],
  video: [
    "开场｜用近景展示核心问题，保留现场声",
    "建立场景｜用全景交代地点、时间和人物",
    "推进｜跟随主体动作，用中景说明变化",
    "转折｜放大关键细节，留出旁白停顿",
    "结尾｜定格在结果，补上字幕与行动提示",
  ],
  design: [
    "设计目标｜明确对象、渠道和尺寸",
    "信息层级｜确定标题、正文和主要动作的优先级",
    "视觉方向｜列出关键词、配色和字形",
    "构图｜为主体、留白和文字安排位置",
    "交付｜检查尺寸、对比度和可编辑源文件",
  ],
  app: [
    "用户目标｜明确最常使用的场景",
    "首页｜突出首要操作",
    "核心流程｜列出完成任务需要的最少步骤",
    "状态反馈｜检查首次使用、加载、无网络和失败状态",
    "设备适配｜覆盖窄屏、系统大字和手势返回",
  ],
  audio: [
    "开场｜用一句提问引入主题",
    "引言｜交代听众需要知道的背景",
    "正文｜将材料拆成适合朗读的短句",
    "过渡｜给重点之间留出自然停顿",
    "结尾｜总结要点并给出下一步建议",
  ],
};

export function presetLabel(preset: Preset) {
  const { format, length, theme, ratio, seconds, genre } = preset;
  if (format === "video")
    return [genre || "经典", ratio || "9:16", (seconds || 5) + " 秒"].join(
      " · ",
    );
  if (format === "slides")
    return [theme, (length || "8–12") + " 页"].filter(Boolean).join(" · ");
  return "";
}

function structure({ format, length }: Preset, count: number) {
  const all = sections[format];
  if (format !== "slides") return all;
  const [min, max] = (length || "8–12").split("–").map(Number);
  const size = Math.max(min, Math.min(count, max));
  return Array.from(
    { length: size },
    (_, i) => all[Math.round((i * (all.length - 1)) / (size - 1))],
  );
}

// Local mode arranges the user's own text and labels the editable prompts.
export function brief(
  { material, prompt }: Submission,
  preset: Preset,
  send: Progress,
) {
  const source = material || prompt;
  const pieces = [
    ...new Set(
      source
        .split(/\n+|(?<=[。？！])/)
        .map((s) => s.replace(/^[\s#>*-]+/, "").trim())
        .filter(Boolean),
    ),
  ];
  const steps = structure(preset, pieces.length);
  send("tool", `整理 ${pieces.length} 条素材，编排 ${steps.length} 个部分`);
  const intro = presetLabel(preset);
  const parts = steps.map((step, i) => {
    const [heading, hint] = step.split("｜");
    const snippets = pieces.slice(
      Math.ceil((i * pieces.length) / steps.length),
      Math.ceil(((i + 1) * pieces.length) / steps.length),
    );
    const seconds = (preset.seconds || 5) / steps.length;
    const duration =
      preset.format === "video"
        ? "（" + seconds * i + "–" + seconds * (i + 1) + " 秒）"
        : "";
    return [
      `## ${i + 1}. ${heading}${duration}`,
      ...snippets.map((s) => "> " + s),
      "*" + hint + "*",
    ].join("\n\n");
  });
  return [
    "# " + outputs[preset.format],
    ...(intro ? [intro] : []),
    prompt,
    "本地模板按原文顺序编排素材。斜体内容是编辑提示。",
    ...parts,
  ].join("\n\n");
}
