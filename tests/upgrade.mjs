import { chromium } from "playwright-core";
import { randomInt } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve, extname } from "node:path";
import assert from "node:assert/strict";
const baseline = process.env.V2_DIST || "../growth-planet-v2-baseline";
const output = process.env.SHOTS_DIR || "../growth-planet-space-review";
mkdirSync(output, { recursive: true });
let root = baseline;
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const server = createServer((req, res) => {
  const path = req.url === "/" ? "index.html" : req.url.slice(1);
  if (
    !/^(assets\/)?[\w.-]+$/.test(path) ||
    !mime[extname(path)] ||
    !existsSync(join(root, path))
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": mime[extname(path)],
    "Cache-Control": "no-cache",
  });
  res.end(readFileSync(join(root, path)));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port;
const exe =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath: existsSync(exe) ? exe : undefined,
});
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  locale: "zh-CN",
  hasTouch: true,
  reducedMotion: "reduce",
});
const pin = String(randomInt(100000, 1000000)),
  errors = [];
let page;
async function open() {
  page = await ctx.newPage();
  page.setDefaultTimeout(4500);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(url);
}
const btn = (name) => page.getByRole("button", { name, exact: true }).first();
const click = async (name) => {
  await page.mouse.move(0, 0);
  await btn(name).click();
};
const see = async (value) =>
  page.getByText(value, { exact: false }).first().waitFor();
async function unlock() {
  await click("家长管理");
  await page.locator("input[name=pin]").fill(pin);
  await click("解锁");
  await see("返回孩子模式");
}
async function shot(name) {
  if (["extra", "deduct", "review", "shop"].includes(name)) {
    for (const width of [320, 390, 800]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [
              ...document.querySelectorAll(
                "dialog,button,input,textarea,select",
              ),
            ].every((el) => el.getBoundingClientRect().right <= innerWidth),
        ),
        name + width,
      );
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    if (name === "review")
      await page
        .locator("article")
        .filter({ hasText: "主动整理公共书架" })
        .first()
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
    else if (name !== "extra") await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: join(output, name + ".png"),
    animations: "disabled",
  });
}
async function count(name, selector) {
  const result = await page.locator(selector).evaluateAll((rows) => ({
    count: rows.filter((row) => {
      const box = row.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight;
    }).length,
    rows: rows.length,
    font: getComputedStyle(document.documentElement).fontSize,
    height: document.documentElement.scrollHeight,
  }));
  console.log(name, result);
  assert.equal(result.rows, 14);
  assert.equal(result.font, "16px");
  await shot(name);
  return result.count;
}
try {
  await open();
  await see("创建探险家");
  await click("下一步");
  for (const name of ["pin", "again"])
    await page.locator("[name=" + name + "]").fill(pin);
  await click("下一步");
  await page.getByRole("checkbox").check();
  await click("进入成长星球");
  await see("今日任务");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const db = await new Promise((resolve) => {
      const req = indexedDB.open("growth-planet");
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction("family", "readwrite"),
      store = tx.objectStore("family");
    const req = store.get(1);
    req.onsuccess = () => {
      const s = req.result,
        d = s.data;
      if (d.schemaVersion !== 2 || d.ledger.length)
        throw Error("Requires clean v2 context");
      const at = Date.now(),
        now = new Date(),
        date = [
          now.getFullYear(),
          String(now.getMonth() + 1).padStart(2, "0"),
          String(now.getDate()).padStart(2, "0"),
        ].join("-");
      d.profile.name = "小树";
      for (const [name, standard, group, icon, points] of [
        ["浇花", "给阳台上的植物浇水", "g1", "🌻", 3],
        ["练习跳绳", "完成 100 次跳绳", "g2", "🏃", 5],
        ["睡前准备", "洗漱，准备明天的衣服", "g3", "🌙", 3],
        ["英语朗读", "跟读今天学过的课文", "g0", "📚", 5],
        [
          "整理今天的课堂笔记和错题",
          "按学科检查笔记，补全今天课堂中没有记清楚的内容，独立订正错题并把解题方法讲给家长听。",
          "g0",
          "✏️",
          10,
        ],
        ["清理房间", "玩具分类放回收纳箱", "g1", "🧹", 4],
        ["骑自行车", "戴好头盔，骑行 15 分钟", "g2", "🚲", 5],
        ["自由绘画", "画一幅喜欢的风景", "g3", "🎨", 5],
        ["收拾书包", "按照课表装好明天的书本", "g1", "🎒", 3],
      ])
        d.tasks.push({
          ...d.tasks[0],
          id: crypto.randomUUID(),
          name,
          group,
          standard,
          icon,
          points,
        });
      d.rewards[0].price = 60;
      d.rewards[0].daily = 1;
      d.wish = { rewardId: d.rewards[4].id };
      d.ledger.push({
        id: "bonus",
        type: "加分",
        value: 117,
        at,
        reason: "假期劳动",
        ref: "source",
      });
      for (const [i, state] of [
        [1, "待确认"],
        [2, "已完成"],
        [4, "再完善一下"],
      ]) {
        const t = d.tasks[i],
          reason = state === "再完善一下" ? "请再做一组拉伸" : "",
          entry = {
            id: "entry" + i,
            taskId: t.id,
            name: t.name,
            category: d.groups.find((g) => g.id === t.group).name,
            standard: t.standard,
            date,
            created: at,
            state,
            manual: false,
            reason,
            points: t.points,
            events: [{ at, status: "待确认", reason: "" }],
          };
        if (state !== "待确认") {
          entry.reviewed = at;
          entry.events.push({ at, status: state, reason });
        }
        d.entries.push(entry);
        if (state === "已完成")
          d.ledger.push({
            id: "earned",
            type: "任务",
            at,
            ref: entry.id,
            value: t.points,
            reason: t.name,
          });
      }
      for (const i of [1, 3]) {
        const {
          id: rewardId,
          name,
          amount,
          price,
          kind,
          condition,
          icon,
        } = d.rewards[i];
        const o = {
          id: "order" + i,
          rewardId,
          name,
          amount,
          price,
          kind,
          condition,
          icon,
          date,
          created: at,
          state: i === 1 ? "已批准" : "待批准",
        };
        if (i === 1) {
          o.reviewed = at;
          o.ticket = { id: "ticket", issued: at };
          d.ledger.push({
            id: "spent",
            type: "兑换",
            value: -price,
            ref: o.id,
            reason: name,
            at,
          });
        }
        d.orders.push(o);
      }
      store.put(s, 1);
    };
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    db.close();
  });
  await page.reload();
  await see("小树");
  await see("请再做一组拉伸");
  const oldCount = await count("before", ".grid>article");
  await click("愿望小铺");
  await see("申请兑换");
  assert(await btn("当前愿望").isDisabled());
  await shot("old-shop");
  if (process.env.BASELINE_ONLY) process.exitCode = 0;
  else {
    async function data() {
      return await page.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open("growth-planet");
          req.onsuccess = () => resolve(req.result);
        });
        const d = await new Promise((resolve) => {
          const req = db.transaction("family").objectStore("family").get(1);
          req.onsuccess = () => resolve(req.result.data);
        });
        db.close();
        return d;
      });
    }
    const old = await data();
    root = resolve("dist");
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      await r.update();
      await new Promise((resolve, reject) => {
        const sw = r.waiting || r.installing;
        if (!sw) return reject(Error("no update"));
        const check = () => {
          if (sw.state === "installed") resolve();
          if (sw.state === "redundant") reject(Error("failed to cache"));
        };
        sw.addEventListener("statechange", check);
        check();
      });
    });
    await page.close();
    await open();
    await see("小树");
    await see("请再做一组拉伸");
    const newCount = await count("after", ".task-card");
    assert(newCount >= 4 && oldCount === 2);
    for (const [width, height, name] of [
      [800, 1280, "portrait"],
      [390, 844, "phone"],
      [320, 620, "small"],
      [1280, 800, "wide"],
    ]) {
      await page.setViewportSize({ width, height });
      assert(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll(".task-card button")].every(
              (b) => b.offsetHeight >= 44 && b.offsetWidth >= 44,
            ),
        ),
      );
      await shot(name);
    }
    await click("愿望小铺");
    await shot("shop");
    for (const action of ["取消", "关闭", "back"]) {
      await click("申请兑换");
      await see("确认申请兑换");
      if (action === "back") await page.goBack();
      else await click(action);
      await page.locator("dialog").waitFor({ state: "detached" });
      assert.deepEqual(await data(), old);
    }
    await click("取消愿望");
    await see("已取消愿望");
    const upgraded = await data();
    assert.deepEqual(upgraded, {
      ...old,
      wish: null,
      schemaVersion: 3,
      contributions: [],
      penalties: [],
      presets: [],
    });
    await click("设为愿望");
    await click("兑换记录与奖励券");
    await see("需要取消请找家长");
    await click("撤销申请");
    await see("预留积分已释放");
    await page.reload();
    await click("我的成长");
    await see("账面余额 100");
    await shot("growth");
    await click("今日任务");
    await click("＋我还做了这些 申请额外加分");
    assert.equal(
      await page.locator("dialog :is(input,textarea,select)").count(),
      2,
    );
    await page.locator("textarea").fill("主动整理公共书架");
    await page.locator("dialog input").fill("5");
    await shot("extra");
    await click("提交申请");
    await see("等待家长确认");
    await page.reload();
    await unlock();
    await shot("parent");
    const review = page
      .locator("article")
      .filter({ hasText: "主动整理公共书架" })
      .first();
    await review.locator("input[name=points]").fill("3");
    await review
      .locator("input[name=note]")
      .fill("书架整理得很整齐，按约定加 3 分");
    await review.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot("review");
    await click("批准加分");
    await see("可用积分 103");
    await click("记录扣分");
    await page.evaluate(() => scrollTo(0, 0));
    await click("新增规则");
    await page.locator("dialog input[name=name]").fill("约定的屏幕时间超时");
    await page.locator("dialog textarea").fill("超过约定时间 10 分钟");
    await click("保存规则");
    await see("约定的屏幕时间超时 · 3 分 · 启用");
    await page.locator("form select").first().selectOption({ index: 1 });
    await page.locator("input[name=points]").fill("105");
    await see("当前最多可扣 103 分");
    await page.locator("input[name=points]").fill("5");
    await page.locator("input[name=note]").fill("晚饭后多看了 15 分钟");
    await page.locator(".toast").waitFor({ state: "hidden" });
    await shot("deduct");
    await btn("确认扣除 5 分").dblclick();
    await see("可用积分 98");
    const checkTotals = async (expected) => {
      await page.locator(".point-cards").waitFor();
      assert.deepEqual(
        await page
          .locator(".point-cards strong")
          .evaluateAll((els) => els.map((e) => parseInt(e.innerText, 10))),
        expected,
      );
    };
    await click("加分与明细");
    await checkTotals([123, 25, 98]);
    await click("返回孩子模式");
    await page.reload();
    await page.locator(".today-deductions summary").click();
    await see("家长扣分 -5 分");
    await see("约定的屏幕时间超时");
    await click("我的成长");
    await checkTotals([123, 25, 98]);
    await see("兑换奖励 20 分 · 家长扣分 5 分");
    await see("晚饭后多看了 15 分钟");
    await shot("statement");
    await click("家长扣分");
    assert.equal(await page.locator(".entry-line").count(), 1);
    await see("家长扣分 · 约定的屏幕时间超时");
    for (const width of [800, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (width === 390) await shot("statement-phone");
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await unlock();
    await click("记录扣分");
    await click("撤销本次扣分");
    await page.locator("dialog textarea").fill("已事先约好延长");
    await click("确认撤销本次扣分");
    await see("可用积分 103");
    await click("待处理");
    await click("取消兑换并退回积分");
    await click("确认操作");
    await see("可用积分 123");
    const final = await data();
    assert.equal(final.penalties.length, 1);
    assert(final.penalties[0].undo);
    assert.equal(final.contributions[0].versions[0].granted, 3);
    await ctx.setOffline(true);
    await page.reload();
    await click("我的成长");
    await see("账面余额 123");
    await checkTotals([123, 0, 123]);
    await click("家长扣分");
    await see("已撤销");
    await see("扣分返还 · 已事先约好延长");
    assert.equal(await page.locator(".entry-line").count(), 2);
    await shot("returned");
    assert.deepEqual(await data(), final);
    await unlock();
    await click("设置与备份");
    await see("本机已缓存");
    const restore = async (data) => {
      await page.locator("input[type=file]").setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({
            app: "growth-planet",
            format: 1,
            exported: new Date().toISOString(),
            data,
          }),
        ),
      });
    };
    await restore({ ...old, ledger: [] });
    await see("文件损坏");
    assert.deepEqual(await data(), final);
    await restore(old);
    await click("确认替换");
    await see("家长管理");
    assert.deepEqual(await data(), { ...upgraded, wish: old.wish });
    await unlock();
    await click("设置与备份");
    await restore(final);
    await click("确认替换");
    await see("家长管理");
    assert.deepEqual(await data(), final);
    await unlock();
    // The temporary context now contains a v2 ticket with a missing debit.
    const damaged = {
      ...old,
      ledger: old.ledger.filter((l) => l.type !== "兑换"),
    };
    await page.evaluate(async (data) => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open("growth-planet");
        req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction("family", "readwrite"),
        store = tx.objectStore("family");
      const req = store.get(1);
      req.onsuccess = () => store.put({ ...req.result, data }, 1);
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = reject;
      });
      db.close();
    }, damaged);
    await page.reload();
    await see("本机历史数据需要核对");
    await click("重试");
    await see("本机历史数据需要核对");
    assert.deepEqual(await data(), damaged);
    assert.deepEqual(errors, []);
    console.log(
      "v2 cache to v3, cancel/close/back, old PIN, extra, deduction, refund, offline reload and both restores OK",
    );
  }
} finally {
  await browser.close();
  server.close();
}
