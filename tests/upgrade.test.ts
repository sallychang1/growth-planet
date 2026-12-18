import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { initial, latest, day, type Preset } from "../src/model";
import { totals, statement } from "../src/ledger";
import { blocked } from "../src/rewards";
import { apply, type Action } from "../src/rules";
import { validate, backup, migrate, parseBackup } from "../src/backup";
import { setup, verify, recoveryCode, save, read, lock } from "../src/store";
function ledger() {
  let data = initial("树", 1, true);
  data.rewards[0].price = 60;
  data.rewards[0].daily = 1;
  function act(a: Action, parent = true) {
    data = validate(apply(structuredClone(data), a, parent));
  }
  act({ op: "bonus", reason: "起始", points: 100 });
  return {
    get d() {
      return data;
    },
    act,
    id: data.rewards[0].id,
    get n() {
      return totals(data);
    },
  };
}
test("愿望切换和取消独立，预留释放、限次恢复、新价格新订单", () => {
  const f = ledger(),
    id = f.id;
  f.act({ op: "wish", id }, false);
  f.act({ op: "request", id }, false);
  const original = structuredClone(f.d),
    order = f.d.orders[0].id;
  assert.deepEqual(f.n, {
    balance: 100,
    reserved: 60,
    available: 40,
    earned: 100,
    pending: 0,
  });
  f.act({ op: "clearWish", id }, false);
  assert.deepEqual(structuredClone(f.d), { ...original, wish: null });
  f.act({ op: "wish", id });
  f.act({ op: "wish", id: f.d.rewards[1].id });
  f.act({ op: "cancel", id: order }, false);
  assert.equal(f.d.wish?.rewardId, f.d.rewards[1].id);
  assert.deepEqual(f.n, {
    balance: 100,
    reserved: 0,
    available: 100,
    earned: 100,
    pending: 0,
  });
  assert.equal(f.d.ledger.length, 1);
  assert.equal(blocked(f.d, f.d.rewards[0], day()), "");
  for (const op of ["approve", "cancel"] as const)
    assert.throws(() => f.act({ op, id: order }));
  f.act({
    op: "reward",
    value: { ...f.d.rewards[0], price: 44, name: "新名称" },
  });
  f.act({ op: "request", id });
  assert.equal(f.d.orders[1].price, 44);
  assert.notEqual(f.d.orders[1].id, order);
  assert.equal(f.d.orders[0].state, "已取消");
});
for (const action of ["redeem", "refund"] as const)
  test("批准后孩子不能取消，" + action + " 成功后旧操作全部拒绝", () => {
    const f = ledger();
    f.act({ op: "wish", id: f.id });
    f.act({ op: "request", id: f.id });
    const id = f.d.orders[0].id;
    f.act({ op: "approve", id });
    assert.equal(f.n.balance, 40);
    f.act({ op: "reward", value: { ...f.d.rewards[0], price: 25 } });
    assert.throws(() => f.act({ op: "cancel", id }, false));
    assert.throws(() => f.act({ op: "refund", id }, false));
    f.act({ op: action, id });
    for (const op of ["redeem", "refund", "approve", "cancel"] as const)
      assert.throws(() => f.act({ op, id }));
    assert.equal(f.n.balance, action === "refund" ? 100 : 40);
    assert.equal(f.n.earned, 100);
    assert.equal(f.d.wish?.rewardId, f.id);
    if (action === "refund") {
      assert(f.d.orders[0].ticket?.cancelled);
      assert(!f.d.wish?.orderId);
      assert.equal(f.d.ledger.at(-1)?.value, 60);
    } else assert(f.d.orders[0].ticket?.used);
  });
const rule: Preset = {
  id: "r",
  group: "g1",
  points: 3,
  name: "规则",
  trigger: "情况",
  status: "启用",
};
const pay = {
  op: "deduct",
  id: "event",
  points: 5,
  reason: "临时",
  note: "说明",
} as const;
test("家长扣分、额度、快照、重复请求、撤销及收入统计", () => {
  const f = ledger();
  f.act({ op: "request", id: f.id });
  const charge = { ...pay, preset: "r" },
    undo = { op: "undoPenalty", id: pay.id, reason: "误记" } as const;
  for (const a of [pay, undo, { op: "preset", value: rule } as const])
    assert.throws(() => f.act(a, false), /家长/);
  f.act({ op: "preset", value: rule });
  f.act(charge);
  assert.deepEqual(f.n, {
    balance: 95,
    available: 35,
    reserved: 60,
    pending: 0,
    earned: 100,
  });
  assert.throws(() => f.act(charge));
  for (const points of [0, -1, 2.5, 36])
    assert.throws(() => f.act({ ...pay, id: "second", points }));
  assert.throws(() => f.act({ ...pay, id: "second", reason: " " }));
  assert.equal(f.d.ledger.length, 2);
  f.act({
    op: "preset",
    value: { ...rule, points: 80, name: "改名", status: "停用" },
  });
  assert.throws(() => f.act({ ...charge, id: "second" }));
  f.act({ op: "removeGroup", id: "g1" });
  assert.equal(f.d.penalties[0].category, "家务");
  assert.equal(f.d.penalties[0].reason, "规则");
  assert.throws(() => f.act({ ...undo, reason: "" }));
  f.act(undo);
  assert.throws(() => f.act(undo));
  assert.equal(f.n.earned, 100);
  assert.equal(f.n.available, 40);
  f.act({ ...pay, id: "second", points: 40 });
  assert.equal(f.n.available, 0);
  assert.equal(f.d.penalties[1].category, "其他");
  assert.equal(f.d.orders[0].state, "待批准");
  assert.deepEqual(parseBackup(JSON.stringify(backup(f.d))).data, f.d);
  const broken = structuredClone(f.d);
  delete broken.penalties[0].undo;
  assert.throws(() => validate(broken));
});
const send = {
  op: "contribute",
  id: "e",
  points: 5,
  reason: "帮忙",
  version: 0,
} as const;
const approve = {
  op: "decide",
  id: "e",
  version: 1,
  note: "",
  decision: "已批准",
  points: 3,
} as const;
test("撤回、退回、重提、过期版本、核分、修改分类及收入冲正", () => {
  const f = ledger();
  f.act({ op: "request", id: f.id });
  f.act(send, false);
  assert.equal(f.n.earned, 100);
  assert.equal(f.n.available, 40);
  assert.throws(() => f.act(send));
  assert.throws(() => f.act(approve, false));
  f.act({ op: "withdrawContribution", id: "e", version: 1 }, false);
  assert.throws(() => f.act(approve));
  f.act({ ...send, version: 1, reason: "整理书架" }, false);
  assert.throws(() => f.act(approve));
  f.act({ ...approve, version: 2, decision: "退回补充", note: "哪个书架？" });
  f.act({ ...send, version: 2, reason: "整理公共书架" }, false);
  assert.throws(() => f.act({ ...approve, version: 2 }));
  assert.throws(() => f.act({ ...approve, version: 3, points: 0 }));
  f.act({ ...approve, version: 3 });
  assert.throws(() => f.act({ ...approve, version: 3 }));
  assert.throws(() => f.act({ ...send, version: 3 }));
  const c = f.d.contributions[0];
  assert.equal(c.versions.length, 3);
  assert.equal(latest(c).category, "其他");
  assert.equal(latest(c).points, 5);
  assert.equal(latest(c).granted, 3);
  f.act({ op: "recategorize", id: "e", group: "g1" });
  assert.deepEqual(f.n, {
    balance: 103,
    earned: 103,
    pending: 0,
    available: 43,
    reserved: 60,
  });
  const line = f.d.ledger.at(-1)!;
  f.act({ op: "reverse", id: line.id, reason: "误审批" });
  assert.equal(f.n.earned, 100);
  assert(f.d.contributions[0].reversed);
  assert.deepEqual(parseBackup(JSON.stringify(backup(f.d))).data, f.d);
  const broken = structuredClone(f.d);
  latest(broken.contributions[0]).granted = 7;
  assert.throws(() => validate(broken));
});
test("不予加分无流水，允许同名事件，两项额外贡献和扣分不改变原定 3/5", () => {
  const f = ledger();
  f.act(send);
  assert.throws(() => f.act({ ...approve, decision: "不予加分" }));
  f.act({ ...approve, decision: "不予加分", note: "任务中已记录" });
  assert.equal(f.d.ledger.length, 1);
  for (const t of f.d.tasks.slice(0, 3))
    f.act({ op: "extra", id: t.id, date: day() });
  const entries = f.d.entries,
    tasks = f.d.tasks;
  for (const id of ["a", "b"]) {
    f.act({ ...send, id });
    f.act({ ...approve, id, group: "g0" });
  }
  f.act(pay);
  assert.equal(f.d.entries.length, 3);
  assert.equal(f.d.tasks.length, 5);
  assert.deepEqual(f.d.entries, entries);
  assert.deepEqual(f.d.tasks, tasks);
  assert.equal(f.n.earned, 124);
});
test("v2 迁移可重入，待审实扣、缺券、金额不符不猜测补账", () => {
  const f = ledger();
  f.act({ op: "request", id: f.id });
  f.act({ op: "request", id: f.d.rewards[1].id });
  f.act({ op: "approve", id: f.d.orders[1].id });
  const { presets, contributions, penalties, ...rest } = structuredClone(f.d);
  const old = { ...rest, schemaVersion: 2 };
  assert.deepEqual(validate(migrate(migrate(old))), f.d);
  const broken = structuredClone(old);
  broken.ledger.push({
    ...broken.ledger[1],
    id: "wrong",
    ref: broken.orders[0].id,
    value: -60,
  });
  const copy = structuredClone(broken);
  assert.throws(() => validate(broken));
  assert.deepEqual(broken, copy);
  old.ledger[1].value = -19;
  assert.throws(() => validate(old));
  old.ledger[1].value = -20;
  delete old.orders[1].ticket;
  assert.throws(() => validate(old));
});
test("同一事务版本并发撤销和批准、兑现和退款、双击扣分只允许一次，失效授权不可写", async () => {
  const pin = String(randomInt(100000, 1000000));
  let v = await setup("树", 0, true, pin, recoveryCode());
  await verify(pin);
  async function race(...as: Action[]) {
    const r = await Promise.allSettled(as.map((a) => save(v.rev, a)));
    assert.equal(r.filter((s) => s.status === "fulfilled").length, 1);
    v = (await read())!;
    validate(v.data);
  }
  await race({ op: "bonus", reason: "起始", points: 100 });
  await race({ op: "request", id: v.data.rewards[0].id });
  const id = v.data.orders[0].id;
  await race({ op: "approve", id }, { op: "cancel", id });
  if (v.data.orders[0].state === "已批准")
    await race({ op: "redeem", id }, { op: "refund", id });
  await race(pay, pay);
  assert.equal(v.data.penalties.length, 1);
  lock();
  await assert.rejects(() => save(v.rev, { ...pay, id: "another" }));
  assert.deepEqual(await read(), v);
});

test("累计消耗只计有效兑换与扣分，预留、冲正、返还和退款各自独立", () => {
  const f = ledger();
  function expect(
    earned: number,
    exchanged: number,
    deducted: number,
    reserved: number,
  ) {
    const consumed = exchanged + deducted,
      balance = earned - consumed;
    assert.deepEqual(statement(f.d), {
      earned,
      exchanged,
      deducted,
      reserved,
      consumed,
      balance,
      available: balance - reserved,
      pending: 0,
    });
  }
  expect(100, 0, 0, 0);
  f.act({ op: "request", id: f.id });
  expect(100, 0, 0, 60);
  f.act(pay);
  expect(100, 0, 5, 60);
  const id = f.d.orders[0].id;
  f.act({ op: "approve", id });
  expect(100, 60, 5, 0);
  f.act({ op: "bonus", points: 8, reason: "临时" });
  expect(108, 60, 5, 0);
  f.act({ op: "reverse", id: f.d.ledger.at(-1)!.id, reason: "误加" });
  expect(100, 60, 5, 0);
  f.act({ op: "refund", id });
  expect(100, 0, 5, 0);
  f.act({ op: "undoPenalty", id: pay.id, reason: "撤销" });
  expect(100, 0, 0, 0);
  f.act({ op: "request", id: f.id });
  const next = f.d.orders[1].id;
  f.act({ op: "approve", id: next });
  f.act({ op: "redeem", id: next });
  expect(100, 60, 0, 0);
});
