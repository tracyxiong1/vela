"""Against a fresh running Vela server. Set VELA_LIVE=1 to exercise Crossref."""

import os
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

base = os.getenv("VELA_URL", "http://127.0.0.1:18761")
out = Path("work")
out.mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("google-chrome"))
    page = browser.new_page(viewport={"width": 1440, "height": 940})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base)

    def click(text):
        page.get_by_role("button", name=text).first.click()

    def layout(tab):
        assert tab.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    def shot(tab, name):
        tab.screenshot(path=out / (name + ".png"), full_page=True)
        layout(tab)

    expect(page.get_by_text("服务在线")).to_be_visible()
    shot(page, "desktop")
    page.set_viewport_size({"width": 390, "height": 844})
    shot(page, "phone")
    click("调研一个课题")
    click("提交任务")
    expect(page.get_by_text("允许这次外部请求？")).to_be_visible()
    page.reload()
    expect(page.get_by_text("允许这次外部请求？")).to_be_visible()
    shot(page, "approval")
    click("中止任务")
    expect(page.locator(".badge")).to_have_text("已中止")
    click("打开菜单")
    click("新建任务")
    click("分析一份数据")
    click("提交任务")
    expect(page.locator("article")).to_contain_text("49,900.00")
    shot(page, "csv")
    with page.expect_download() as download:
        click("下载 Markdown")
    assert "49,900.00" in download.value.path().read_text()
    page.set_viewport_size({"width": 1360, "height": 850})
    click("新建任务")
    click("整理会议纪要")
    click("提交任务")
    expect(page.locator("article")).to_contain_text("行动项候选")
    shot(page, "notes")
    if os.getenv("VELA_LIVE"):
        click("新建任务")
        click("调研一个课题")
        click("提交任务")
        expect(page.get_by_text("允许这次外部请求？")).to_be_visible()
        url = page.url
        click("允许并执行")
        expect(page.locator(".badge")).not_to_have_text("待审批")
        page.close()
        other = browser.new_page(viewport={"width": 1360, "height": 850})
        other.goto(url)
        expect(other.locator("article a").first).to_be_visible(timeout=65000)
        links = other.locator("article a").all()
        assert all(link.get_attribute("href").startswith("https://doi.org/") for link in links)
        print(len(links), "DOI links", links[0].get_attribute("href"))
        shot(other, "research")
    assert not errors, errors
    browser.close()
    print("browser checks passed")
