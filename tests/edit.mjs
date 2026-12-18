import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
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
  isMobile: true,
  locale: "zh-CN",
});
const errors = [];
const url = process.env.TEST_URL || "http://127.0.0.1:4173/";
const pin = String(randomInt(100000, 1000000));
let page;
async function open() {
  page = await context.newPage();
  page.setDefaultTimeout(6000);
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

const shots = process.env.SHOTS_DIR;
async function shot(name) {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: join(shots, name + ".png") });
}
const dlg = () => page.locator("dialog[open]");
const tap = async (name) =>
  page.getByRole("button", { name, exact: true }).first().tap();
async function edit(tab, name, amount) {
  await tap(tab);
  const row = page.locator(".line").filter({ hasText: name }).first();
  await row.getByRole("button", { name: "编辑" }).tap();
  const input = dlg().locator("[name=points]");
  if (amount === 3) {
    assert.equal(await input.inputValue(), "5");
    await input.tap();
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText("3");
  } else await input.fill(String(amount));
  if (amount === 3) await shot("edit");
  const button = dlg().getByRole("button", { name: "保存", exact: true });
  await button.tap();
  await dlg().waitFor({ state: "detached" });
  await row
    .getByText(amount + " 分", { exact: false })
    .first()
    .waitFor();
  console.log(tab, name, amount, "tap and save OK");
}
try {
  await open();
  await seen("创建探险家");
  await click("下一步");
  for (const name of ["pin", "again"])
    await page.locator("[name=" + name + "]").fill(pin);
  await click("下一步");
  await page.getByRole("checkbox").check();
  await click("进入成长星球");
  await seen("我完成了");
  await parent();
  await edit("任务管理", "自主阅读", 3);
  await page.reload();
  await seen("自主阅读");
  await parent();
  await tap("任务管理");
  await seen("3 分 · 每天");
  await page.setViewportSize({ width: 1152, height: 420 });
  await edit("任务管理", "自主阅读", 14);
  await edit("奖励管理", "视频时间", 27);
  await page.setViewportSize({ width: 1280, height: 800 });
  await tap("记录扣分");
  await tap("新增规则");
  await dlg().locator("[name=name]").fill("屏幕超时");
  await tap("保存规则");
  await dlg().waitFor({ state: "detached" });
  await tap("修改");
  await dlg().locator("[name=points]").fill("7");
  await tap("保存规则");
  await dlg().waitFor({ state: "detached" });
  await seen("屏幕超时 · 7 分 · 启用");
  console.log("Rule edit OK");
  await tap("加分与明细");
  await page.locator("[name=points]").fill("25");
  await page.locator("[name=reason]").fill("主动帮忙");
  await tap("确认加分");
  await seen("可用积分 25");
  await tap("确认补记");
  await seen("可用积分 39");
  await tap("记录扣分");
  await page.locator("form select").first().selectOption({ index: 1 });
  await page.locator("input[name=points]").fill("4");
  await tap("确认扣除 4 分");
  await seen("可用积分 35");
  await page.reload();
  await seen("自主阅读");
  await page.locator(".today-deductions summary").tap();
  await seen("家长扣分 -4 分");
  await tap("我的成长");
  await seen("账面余额 35 分");
  await seen("兑换奖励 0 分 · 家长扣分 4 分");
  await tap("家长扣分");
  await seen("家长扣分 · 屏幕超时");
  assert.equal(await page.locator(".entry-line").count(), 1);
  await parent();
  await seen("可用积分 35");
  console.log("Bonus, manual entry, deduction and reload OK");
  await tap("任务管理");
  await tap("编辑");
  await dlg().locator("[name=points]").fill("0");
  await tap("保存");
  console.log(
    "Invalid amount",
    await dlg().evaluate((el) => [
      el.querySelector("[name=points]").validationMessage,
      el.querySelector("[role=alert]")?.textContent,
    ]),
  );
  await seen("积分请填写 1 到 99999 的整数");
  for (const invalid of ["", "-3", "3.1", "1e3", "100000"]) {
    await dlg().locator("[name=points]").fill(invalid);
    await tap("保存");
    await seen("积分请填写 1 到 99999 的整数");
  }
  await dlg().locator("[name=points]").fill("３");
  await dlg().locator("[name=points]").press("Enter");
  await dlg().waitFor({ state: "detached" });
  await seen("3 分 · 每天");
  await tap("改积分");
  await page.locator(".quick-score input").fill("5");
  await shot("quick");
  await tap("确认保存");
  await page.locator(".quick-score").waitFor({ state: "detached" });
  await edit("任务管理", "自主阅读", 3);
  await page.reload();
  await seen("自主阅读");
  assert.equal(
    (
      await page.locator(".task-card").first().locator(".points").innerText()
    ).trim(),
    "3",
  );
  await parent();
  await tap("任务管理");
  await page
    .locator(".line")
    .first()
    .getByText("3 分 · 每天", { exact: false })
    .waitFor();
  assert.match(await page.locator(".line").first().innerText(), /3 分 · 每天/);
  await tap("奖励管理");
  await page
    .locator(".line")
    .filter({ hasText: "视频时间" })
    .getByRole("button", { name: "改积分" })
    .tap();
  await page.locator(".quick-score input").fill("22");
  await tap("确认保存");
  await seen("22 分 · 上架");
  await tap("加分与明细");
  await seen("账面余额 35");
  await seen("补记 · 自主阅读");
  await tap("任务管理");
  await tap("编辑");
  await dlg().locator("select").nth(1).selectOption({ label: "指定星期" });
  await tap("保存");
  await seen("请至少选择一个星期几");
  await page.getByLabel("周一").check();
  await tap("保存");
  await dlg().waitFor({ state: "detached" });
  await seen("3 分 · 指定星期");
  console.log(
    "5 to 3, full-width digits, Enter, inline edit and invalid input feedback OK",
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(-700));
  throw e;
} finally {
  await browser.close();
}
