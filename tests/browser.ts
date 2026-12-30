import { chromium, expect, type Page } from "@playwright/test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listen } from "../apps/server/src/server.ts";

// Run the isolated workspace without real model credentials.
delete process.env.DEEPSEEK_API_KEY;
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
  await tab.screenshot({
    path: "work/browser-" + name + ".png",
    fullPage: true,
  });
  expect(
    await tab.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
const page = await browser.newPage({
  viewport: { width: 1440, height: 920 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(6500);
page.on("pageerror", (e) => errors.push(e));
page.on("response", (res) => {
  if (res.status() >= 400) errors.push(Error(res.status() + " " + res.url()));
});
page.on("console", (entry) => {
  if (entry.type() === "error") errors.push(Error(entry.text()));
});
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const click = (name: string) => button(name).click();
const editor = page.getByRole("textbox", { name: "任务内容" });
const modal = page.locator("dialog[open]");
const progress = page.locator(".progress-toggle [role=status]");
const article = page.locator(".turn article");
const menu = () =>
  page.locator(".bar").getByRole("button", { name: "任务菜单" }).click();
const newTask = () =>
  page
    .getByRole("navigation")
    .getByRole("button", { name: "新建任务" })
    .click();
const escape = () => page.keyboard.press("Escape");
const selectStudy = async () => {
  await click("研究一个主题");
  await page.locator(".studies button").first().click();
  await expect(editor).toHaveValue(/Retrieval augmented/);
  await click("提交任务");
  await expect(page.getByText("允许这次外部请求？")).toBeVisible();
};
try {
  await page.goto(base);
  await expect(editor).toHaveAttribute(
    "placeholder",
    "分配一个任务或输入 / 查看更多",
  );
  await expect(button("提交任务")).toBeDisabled();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, "desktop");
  await click("收起侧栏");
  await page.reload();
  await click("展开侧栏");
  await click("工作区设置");
  await modal.getByRole("button", { name: "设备和连接" }).click();
  await expect(modal).toContainText("服务在线");
  await escape();
  await click("执行环境");
  await expect(page.locator(".environment-menu")).toBeVisible();
  await escape();
  await click("连接器");
  await page.getByRole("textbox", { name: "搜索连接器" }).fill("crossref");
  await expect(page.locator(".connector-menu")).toContainText("Crossref");
  await escape();
  await click("选择任务模式");
  await expect(page.locator(".mode-popup")).toBeVisible();
  await escape();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(button("打开菜单")).toBeVisible();
  await shot(page, "phone");
  await click("打开菜单");
  await shot(page, "drawer");
  await newTask();
  await selectStudy();
  await page.reload();
  await expect(page.getByText("允许这次外部请求？")).toBeVisible();
  await shot(page, "approval");
  await page
    .locator(".approval")
    .getByRole("button", { name: "中止任务" })
    .click();
  await expect(progress).toHaveText("已中止");
  await click("打开菜单");
  await newTask();
  await editor.fill("/");
  await expect(page.getByRole("listbox", { name: "快捷操作" })).toBeVisible();
  await editor.fill("/分析");
  await editor.press("Enter");
  await expect(editor).toHaveValue("统计各月的收入与订单量");
  await click("月度数据.csv");
  await expect(modal.locator("pre")).toContainText("49500");
  await escape();
  await click("提交任务");
  await expect(article).toContainText("49,900.00");
  await expect(progress).toHaveText("任务已完成");
  await shot(page, "csv");
  const table = page.locator(".table-wrap");
  await table.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  await expect
    .poll(() => table.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  const header = await table.locator("th").first().boundingBox();
  expect(header?.x).toBeGreaterThan(19);
  const pending = page.waitForEvent("download");
  await click("下载 Markdown");
  const download = await pending;
  expect(await readFile(await download.path(), "utf8")).toContain("49,900.00");
  await click("任务文件");
  await expect(page.locator(".file-panel .file-row")).toHaveCount(2);
  await shot(page, "files");
  await click("关闭");
  await page.setViewportSize({ width: 1440, height: 920 });
  await click("执行计划");
  await expect(page.locator(".progress .plan")).toBeVisible();
  await click("执行计划");
  await page.locator(".trace summary").first().click();
  await expect(page.locator(".trace .plan")).toBeVisible();
  await page.locator(".trace summary").first().click();
  await shot(page, "task");
  await editor.fill("TODO 跟进本周的报表");
  await editor.press("Shift+Enter");
  await expect(editor).toHaveValue(/报表\n$/);
  await editor.press("Enter");
  await expect(article).toHaveCount(2);
  await expect(article.last()).toContainText("跟进本周的报表");
  await page.reload();
  await expect(article).toHaveCount(2);
  await menu();
  await click("重命名");
  const name = "报告 " + Date.now();
  await page.getByRole("textbox", { name: "任务名称" }).fill(name);
  await click("保存");
  await expect(page.locator(".task-link.current")).toContainText(name);
  await menu();
  await click("添加到收藏夹");
  await expect(page.locator(".task-link.current .pinned")).toBeVisible();
  await newTask();
  await page.keyboard.press("Control+k");
  const query = page.getByRole("textbox", { name: "搜索任务或项目" });
  await query.fill(name);
  await query.press("Enter");
  await expect(article).toHaveCount(2);
  await shot(page, "thread");
  await click("创建项目");
  await shot(page, "project-dialog");
  const project = "工作计划 " + Date.now();
  await page.getByLabel("项目名称").fill(project);
  await page.getByLabel("项目指令").fill("按时间顺序整理记录。");
  await click("创建");
  await expect(page.getByRole("heading", { name: project })).toBeVisible();
  await click("添加");
  await click("使用技能");
  await click("整理会议纪要");
  await click("提交任务");
  await expect(article).toContainText("行动项候选");
  await shot(page, "notes");
  await page.getByRole("link", { name: "返回项目" }).click();
  await expect(page.locator(".project-info .file-row")).toHaveCount(2);
  await shot(page, "project");
  await page.locator(".task-list a").first().click();
  await menu();
  await click("归档任务");
  await expect(page.locator(".task-link.current")).toHaveCount(0);
  await newTask();
  await click("恢复任务");
  await page.locator(".task-list a").first().click();
  await menu();
  await click("取消归档");
  await expect(page.locator(".task-link.current")).toBeVisible();
  await newTask();
  await editor.fill("一份保留草稿的演示");
  await click("制作幻灯片");
  await expect(page.locator(".tile")).toHaveCount(12);
  await shot(page, "slides");
  await page.locator(".tile").first().click();
  await expect(editor).toHaveValue("一份保留草稿的演示");
  await expect(button("幻灯片主题")).toContainText("典雅墨绿");
  await click("选择页数");
  await click("4–6 页");
  await page.locator("input[type=file]").setInputFiles({
    name: "source.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "年度计划\n开发团队跟进复盘\n" +
        "讨论交付时间和材料。".repeat(2) +
        "\n下周开始访谈",
    ),
  });
  await click("提交任务");
  await expect(article).toContainText("幻灯片大纲");
  await expect(article.locator("h2")).toHaveCount(4);
  await page.getByRole("button", { name: /演示文稿\.pptx/ }).click();
  await expect(modal.locator(".deck-page")).toBeVisible();
  await shot(page, "deck");
  await click("下一页");
  await expect(modal.locator(".deck-footer")).toContainText("2 / 4");
  await page.keyboard.press("ArrowLeft");
  await expect(modal.locator(".deck-footer")).toContainText("1 / 4");
  const exporting = page.waitForEvent("download", { timeout: 15000 });
  await click("下载 PowerPoint");
  const pptx = await exporting;
  expect(pptx.suggestedFilename()).toMatch(/\.pptx$/);
  const binary = await readFile(await pptx.path());
  expect(binary.subarray(0, 2).toString()).toBe("PK");
  expect(
    new Set(binary.toString("latin1").match(/ppt\/slides\/slide\d+\.xml/g))
      .size,
  ).toBe(4);
  await pptx.saveAs("work/browser-deck.pptx");
  await escape();
  await newTask();
  await click("制作幻灯片");
  await expect(page.locator(".recent-decks a").first()).toContainText(
    "一份保留草稿",
  );
  await click("我用过的");
  await expect(page.locator(".shelf.slides .tile").first()).toContainText(
    "典雅墨绿",
  );
  await newTask();
  for (const [action, slug] of [
    ["构建网站", "website"],
    ["制作视频", "video"],
    ["探索更多", "explore"],
    ["探索节日模板", "holiday"],
  ]) {
    await click(action);
    await expect(page.locator(".tile img").first()).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator(".tile img")
          .first()
          .evaluate((el: HTMLImageElement) => el.naturalWidth),
      )
      .toBeGreaterThan(0);
    await shot(page, slug);
    if (slug === "website") {
      await click("下一组方案");
      await click("上一组方案");
      await page
        .locator(".need-chips")
        .getByRole("button", { name: "在线预约" })
        .click();
      await expect(page.locator(".shelf.website .tile")).toHaveCount(1);
    } else if (slug === "video") {
      await page.locator(".video-ideas button").first().click();
      await click("画幅和时长");
      await click("16:9");
      await click("15 秒");
      await click("提交任务");
      await expect(article).toContainText("产品广告 · 16:9 · 15 秒");
      await expect(article).toContainText("12–15 秒");
    } else if (slug === "explore") {
      await click("移动应用");
      await expect(page.locator(".shelf.app .tile")).toHaveCount(4);
      await page.locator(".shelf.app .tile").first().click();
      await expect(editor).toHaveValue(/Roast/);
      await click("取消移动应用");
      await expect(page.locator(".home-center")).toBeVisible();
    }
    await newTask();
  }
  await editor.fill("保持项目草稿");
  await click("选择项目");
  await page
    .locator(".project-menu")
    .getByRole("button", { name: "新项目" })
    .click();
  const drafted = "草稿项目 " + Date.now();
  await page.getByLabel("项目名称").fill(drafted);
  await click("创建");
  await expect(button("选择项目")).toContainText(drafted);
  await expect(editor).toHaveValue("保持项目草稿");
  await newTask();
  await page.setViewportSize({ width: 320, height: 568 });
  await click("制作幻灯片");
  await click("创作参数");
  await click("12–16 页");
  await expect(button("12–16 页")).toHaveAttribute("aria-pressed", "true");
  await escape();
  await expect(page.locator(".toolbar-middle")).toBeVisible();
  expect(
    await page
      .locator(".toolbar-middle")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await click("取消制作幻灯片");
  await page.setViewportSize({ width: 1440, height: 920 });
  const upload = page.locator("input[type=file]");
  await upload.setInputFiles({
    name: "invalid.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("test"),
  });
  await expect(page.getByRole("alert")).toContainText("TXT");
  await upload.setInputFiles({
    name: "numbers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("x,y\n1,2\n3,4"),
  });
  await expect(button("numbers.csv")).toBeVisible();
  await click("移除附件");
  await expect(button("提交任务")).toBeDisabled();
  if (process.env.VELA_LIVE === "1") {
    await selectStudy();
    const url = page.url();
    await click("允许并执行");
    await expect(progress).not.toHaveText("待审批");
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
} catch (e) {
  if (!page.isClosed()) await shot(page, "failure");
  if (errors.length) console.error(errors);
  throw e;
} finally {
  await browser.close();
  await server?.close();
  rmSync(root, { recursive: true, force: true });
}
