import { outputs, type Task } from "@vela/shared";
import { brief, presetLabel } from "./brief.ts";

import { analyze, outline, papers, TaskError } from "./tools.ts";

export type Message = {
  kind: "tool" | "plan" | "result" | "error";
  text: string;
};
function send(kind: Message["kind"], text: string) {
  process.send!({ kind, text });
}

async function execute(job: Task) {
  switch (job.engine) {
    case "csv":
      return analyze(job.material || job.prompt, send);
    case "notes":
      if (job.preset) return brief(job, job.preset, send);
      return outline(job.material || job.prompt, send);
    case "papers":
      return papers(job.prompt, send);
    case "model":
      if (job.preset) {
        const label = presetLabel(job.preset);
        const instructions =
          job.preset.format === "slides"
            ? "每页使用一个二级标题，正文使用简短要点。"
            : "用二级标题分节。";
        job = {
          ...job,
          prompt:
            "请输出" +
            outputs[job.preset.format] +
            (label ? "（" + label + "）" : "") +
            "。" +
            instructions +
            "\n" +
            job.prompt,
        };
      }
      return (await import("./harness.ts")).model(job, send);
  }
}

process.once("message", async (job: Task) => {
  try {
    send("result", await execute(job));
  } catch (error) {
    send(
      "error",
      error instanceof TaskError
        ? error.message
        : "执行失败，请检查输入、模型服务配置或网络后重试。",
    );
  } finally {
    process.disconnect();
  }
});
