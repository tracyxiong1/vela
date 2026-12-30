import { chromium, expect, type Page } from "@playwright/test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listen } from "../apps/server/src/server.ts";

const root = mkdtempSync(join(tmpdir(), "vela-browser-"));
const server = process.env.VELA_URL
  ? null
  : await listen({ hostname: "127.0.0.1", root, port: 0, key: "" });
const base = process.env.VELA_URL || server!.url;
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/google-chrome")
    ? "/usr/bin/google-chrome"
    : undefined,
});
const errors: Error[] = [];
async function shot(tab: Page, name: string) {
  await tab.screenshot({ path: "work/ts-" + name + ".png", fullPage: true });
  expect(
    await tab.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.on("pageerror", (e) => errors.push(e));
  await page.goto(base);
  const click = (name: string) =>
    page.getByRole("button", { name }).first().click();
  await expect(page.getByText("服务在线")).toBeVisible();
  await shot(page, "desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "phone");
  await click("调研一个课题");
  await click("提交任务");
  await expect(page.getByText("允许这次外部请求？")).toBeVisible();
  await page.reload();
  await expect(page.getByText("允许这次外部请求？")).toBeVisible();
  await shot(page, "approval");
  await click("中止任务");
  await expect(page.locator(".badge")).toHaveText("已中止");
  await click("打开菜单");
  await click("新建任务");
  await click("分析一份数据");
  await click("提交任务");
  await expect(page.locator("article")).toContainText("49,900.00");
  await shot(page, "csv");
  const pending = page.waitForEvent("download");
  await click("下载 Markdown");
  const download = await pending;
  expect(await readFile(await download.path(), "utf8")).toContain("49,900.00");
  await page.setViewportSize({ width: 1360, height: 850 });
  await click("新建任务");
  await click("整理会议纪要");
  await click("提交任务");
  await expect(page.locator("article")).toContainText("行动项候选");
  await shot(page, "notes");
  if (process.env.VELA_LIVE === "1") {
    await click("新建任务");
    await click("调研一个课题");
    await click("提交任务");
    await expect(page.getByText("允许这次外部请求？")).toBeVisible();
    const url = page.url();
    await click("允许并执行");
    await expect(page.locator(".badge")).not.toHaveText("待审批");
    await page.close();
    const other = await browser.newPage({
      viewport: { width: 1360, height: 850 },
    });
    await other.goto(url);
    const links = other.locator("article a");
    await expect(links.first()).toBeVisible({ timeout: 65000 });
    for (const link of await links.all())
      expect(await link.getAttribute("href")).toMatch(/^https:\/\/doi\.org\//);
    await shot(other, "research");
  }
  expect(errors).toEqual([]);
  console.log("Desktop and mobile browser checks passed.");
} finally {
  await browser.close();
  await server?.close();
  rmSync(root, { recursive: true, force: true });
}
