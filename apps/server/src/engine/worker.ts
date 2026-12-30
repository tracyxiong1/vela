import type { Submission } from "@vela/shared";
import { analyze, outline, papers, TaskError } from "./tools.ts";

export type Message = {
  kind: "tool" | "plan" | "result" | "error";
  text: string;
};
function send(kind: Message["kind"], text: string) {
  process.send!({ kind, text });
}

async function execute(job: Submission) {
  switch (job.engine) {
    case "csv":
      return analyze(job.material || job.prompt, send);
    case "notes":
      return outline(job.material || job.prompt, send);
    case "papers":
      return papers(job.prompt, send);
    case "model":
      return (await import("./harness.ts")).model(job, send);
  }
}

process.once("message", async (job: Submission) => {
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
