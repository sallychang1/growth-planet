import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const exe =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath: existsSync(exe) ? exe : undefined,
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  hasTouch: true,
  locale: "zh-CN",
});
const errors = [];
const url = process.env.TEST_URL || "http://127.0.0.1:4173/";
const pin = String(randomInt(100000, 1000000));
let page;
async function open() {
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(30000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  const response = await page.goto(url);
  assert.equal(response.status(), 200);
}
const click = async (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const seen = async (text) =>
  page.getByText(text, { exact: false }).first().waitFor();
async function parent() {
  await click("家长管理");
  await page.locator("[name=pin]").fill(pin);
  await click("解锁");
  await seen("返回孩子模式");
}
async function layouts(name) {
  for (const [width, height] of [
    [1280, 800],
    [800, 1280],
    [390, 844],
    [320, 620],
  ]) {
    await page.setViewportSize({ width, height });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + width,
    );
    if (process.env.SHOTS && [390, 1280].includes(width))
      await page.screenshot({ path: join(tmpdir(), name + width + ".png") });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  console.log(name, "4 widths OK");
}
try {
  await open();
  await seen("创建探险家");
  await layouts("setup");
  await click("下一步");
  await page.locator("[name=pin]").fill(pin);
  await page.locator("[name=again]").fill(pin);
  await click("下一步");
  await page.getByRole("checkbox").check();
  await click("进入成长星球");
  await seen("我完成了");
  await layouts("tasks");
  await click("我完成了");
  await seen("已提交，等待家长确认");
  await page.reload();
  await seen("撤回");
  await parent();
  await click("退回");
  await page.locator("textarea").fill("请再读一页");
  await click("确认退回任务");
  await click("返回孩子模式");
  await seen("请再读一页");
  await click("重新提交");
  await seen("撤回");
  await parent();
  await click("全选");
  await click("批量批准 (1)");
  await seen("可用积分 5");
  await click("分类管理");
  await click("新增分类");
  await page.locator("[name=name]").fill("创意");
  await click("保存");
  await seen("创意");
  await click("任务管理");
  await click("新增任务");
  await page.locator("[name=name]").fill("积木拼搭");
  await page.locator("[name=points]").fill("8");
  await page.locator("[name=group]").selectOption({ label: "创意" });
  await page
    .locator("dialog select")
    .nth(1)
    .selectOption({ label: "指定星期" });
  // Keep the new weekday template outside today's five scheduled tasks.
  const tomorrow = await page.evaluate(() => (new Date().getDay() + 1) % 7);
  await page.getByLabel("周" + "日一二三四五六"[tomorrow]).check();
  await click("保存");
  await seen("积木拼搭");
  await click("奖励管理");
  await click("新增奖励");
  await page.locator("[name=name]").fill("游乐园");
  await page.locator("[name=points]").fill("10");
  await click("保存");
  await seen("游乐园");
  console.log(
    "Return, resubmit, batch approval, custom category, weekday rule and reward creation OK",
  );
  await click("加分与明细");
  await page.locator("[name=points]").fill("95");
  await page.locator("[name=reason]").fill("浏览器测试");
  await click("确认加分");
  await seen("可用积分 100");
  await click("设置与备份");
  await seen("本机已缓存");
  await layouts("parent");
  await page.reload();
  await seen("家长管理");
  await click("愿望小铺");
  await layouts("shop");
  await click("设为愿望");
  await click("申请兑换");
  await layouts("dialog");
  await click("确认申请");
  await seen("兑换已预留");
  await parent();
  await click("批准兑换");
  await seen("核销奖励券");
  await click("设置与备份");
  const download = page.waitForEvent("download");
  await click("导出备份");
  const path = await (await download).path();
  await seen("已请求下载");
  await click("待处理");
  await click("取消兑换并退回积分");
  await click("确认操作");
  await seen("可用积分 100");
  await click("设置与备份");
  const { readFile } = await import("node:fs/promises");
  const buffer = await readFile(path);
  await page.locator("input[type=file]").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer,
  });
  await click("确认替换");
  await seen("家长管理");
  await click("我的成长");
  await layouts("growth");
  await seen("账面余额 70");
  await page.close();
  await context.setOffline(true);
  await open();
  await seen("我完成了");
  await page.reload();
  await click("我完成了");
  await seen("撤回");
  await parent();
  await click("批准任务");
  await seen("可用积分 80");
  await click("核销奖励券");
  await click("确认操作");
  await seen("待兑现奖励 · 0");
  await click("返回孩子模式");
  await click("愿望小铺");
  await click("申请兑换");
  await click("确认申请");
  await seen("兑换已预留");
  await parent();
  await click("撤销申请");
  await seen("待批准兑换 · 0");
  await click("返回孩子模式");
  await click("我完成了");
  async function requestExtra(reason) {
    await click("＋我还做了这些 申请额外加分");
    await page.locator("dialog textarea").fill(reason);
    await page.locator("dialog input").fill("5");
    await click("提交申请");
    await seen("等待家长确认");
  }
  await requestExtra("照顾植物");
  await click("撤回申请");
  await click("修改后重提");
  await page.locator("dialog textarea").fill("浇花");
  await click("重新提交");
  await parent();
  await click("批准任务");
  await click("退回补充");
  await page.locator("dialog textarea").fill("哪些花？");
  await click("确认退回补充");
  await click("返回孩子模式");
  await seen("哪些花？");
  await click("修改后重提");
  await page.locator("dialog textarea").fill("给阳台的花浇水");
  await click("重新提交");
  await requestExtra("帮忙擦窗");
  await requestExtra("自主阅读");
  await parent();
  await seen("第 3 版");
  await click("批准加分");
  await seen("额外加分 · 2");
  await click("批准加分");
  await seen("额外加分 · 1");
  await click("不予加分");
  await page.locator("dialog textarea").fill("已在任务中记录");
  await click("确认不予加分");
  await click("返回孩子模式");
  assert.equal(await page.locator(".board em").innerText(), "3/5");
  await seen("额外贡献 2 项");
  await seen("已在任务中记录");
  await seen("核定 5 分");
  console.log(
    "Offline withdrawal, return, resubmit v3, 2 approvals, decline, 3/5 regular tasks OK",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Setup, reload, lock, approval, backup, refund, restore, offline reopen, refresh, review, redeem, request OK",
  );
} finally {
  await browser.close();
}
