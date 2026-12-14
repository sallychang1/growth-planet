import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, day, monday, type Data } from "../src/model";
import { apply, type Action } from "../src/rules";
import { totals } from "../src/ledger";
import { backup, parseBackup, migrate } from "../src/backup";
import { scheduled } from "../src/tasks";
const start = new Date(2026, 0, 4, 23, 55).getTime();
const next = start + 600000;
function family() {
  let d = initial("小星", 1, true);
  const t = d.tasks[0],
    r = d.rewards[0],
    other = d.rewards[1];
  function run(a: Action, parent = true, at = start) {
    d = apply(structuredClone(d), a, parent, at);
    return d;
  }
  function fund() {
    run({ op: "reward", value: { ...r, price: 60 } });
    run({ op: "reward", value: { ...other, price: 50 } });
    run({ op: "bonus", points: 100, reason: "额外贡献" });
  }
  return {
    run,
    fund,
    t,
    r,
    other,
    get data() {
      return d;
    },
  };
}
function expectPoints(
  d: Data,
  balance: number,
  reserved: number,
  available: number,
  earned = 100,
  pending = 0,
) {
  assert.deepEqual(totals(d), {
    balance,
    reserved,
    available,
    earned,
    pending,
  });
}
test("零初始、撤回、退回、原名额重交、跨天批准、快照与归档", () => {
  const f = family(),
    { run, t } = f;
  expectPoints(f.data, 0, 0, 0, 0);
  const id = run({ op: "submit", id: t.id }, false).entries[0].id;
  expectPoints(f.data, 0, 0, 0, 0, 5);
  assert.throws(() => run({ op: "submit", id: t.id }));
  run({ op: "withdraw", id }, false);
  run({ op: "retry", id }, false);
  run({ op: "return", id, reason: "再读两页" });
  run({ op: "retry", id }, false);
  assert.equal(f.data.entries.length, 1);
  run({
    op: "task",
    value: { ...t, points: 88, name: "新名称", status: "归档" },
  });
  assert.throws(() => run({ op: "confirm", ids: [id] }, false));
  const d = run({ op: "confirm", ids: [id] }, true, next);
  assert.equal(d.entries[0].date, "2026-01-04");
  assert.equal(day(new Date(d.ledger[0].at)), "2026-01-05");
  assert.equal(d.entries[0].name, t.name);
  assert.throws(() => run({ op: "confirm", ids: [id] }));
  expectPoints(f.data, 5, 0, 5, 5);
  assert.equal(backup(d).data.entries[0].events.length, 6);
});
test("指定星期、每日限次、一次性、批量批准和冲正", () => {
  const f = family(),
    { run, t } = f;
  const task = { ...t, repeat: "指定星期" as const, days: [7], limit: 2 };
  assert(scheduled(task, "2026-01-04") && !scheduled(task, "2026-01-05"));
  run({ op: "task", value: task });
  run({ op: "submit", id: t.id });
  run({ op: "submit", id: t.id });
  assert.throws(() => run({ op: "submit", id: t.id }));
  run({ op: "confirm", ids: f.data.entries.map((e) => e.id) });
  expectPoints(f.data, 10, 0, 10, 10);
  const id = f.data.ledger[0].id;
  run({ op: "reverse", id, reason: "重复" });
  assert.throws(() => run({ op: "reverse", id, reason: "重复" }));
  expectPoints(f.data, 5, 0, 5, 5);
  assert.equal(
    backup(f.data).data.entries.filter((e) => e.state === "已完成").length,
    1,
  );
  run({ op: "task", value: { ...t, repeat: "一次性" } });
  assert.throws(() => run({ op: "submit", id: t.id }, false, next));
});
test("100 分预留 60，拦截 50、拦截透支冲正，批准一次，兑现不扣分", () => {
  const f = family(),
    { run, r, other } = f;
  f.fund();
  const id = run({ op: "request", id: r.id }, false).orders[0].id;
  expectPoints(f.data, 100, 60, 40);
  assert.throws(() => run({ op: "request", id: other.id }));
  assert.throws(() =>
    run({ op: "reverse", id: f.data.ledger[0].id, reason: "撤销" }),
  );
  run({ op: "approve", id });
  assert.throws(() => run({ op: "approve", id }));
  expectPoints(f.data, 40, 0, 40);
  run({ op: "redeem", id });
  assert.throws(() => run({ op: "refund", id }));
  expectPoints(f.data, 40, 0, 40);
  assert.equal(backup(f.data).data.ledger.length, 2);
});
test("改价保留快照，退款一次且累计不变", () => {
  const f = family(),
    { run, r } = f;
  f.fund();
  const id = run({ op: "request", id: r.id }).orders[0].id;
  run({ op: "reward", value: { ...r, price: 10 } });
  run({ op: "approve", id });
  expectPoints(f.data, 40, 0, 40);
  run({ op: "refund", id });
  assert.throws(() => run({ op: "refund", id }));
  expectPoints(backup(f.data).data, 100, 0, 100);
});
test("取消和拒绝释放额度，没有退款，按申请日及周一划分限额", () => {
  const f = family(),
    { run, r } = f;
  f.fund();
  run({ op: "reward", value: { ...r, price: 5, daily: 1, weekly: 1 } });
  for (const op of ["cancel", "reject", "approve"] as const) {
    const order = run({ op: "request", id: r.id }).orders.at(-1)!;
    assert.throws(() => run({ op: "request", id: r.id }));
    run({ op, id: order.id });
  }
  assert.equal(f.data.ledger.length, 2);
  assert.equal(monday("2026-01-04"), "2025-12-29");
  run({ op: "request", id: r.id }, false, next);
  expectPoints(f.data, 95, 5, 90);
});
test("备份往返、旧版本迁移、错误流水和关联拦截", () => {
  const f = family(),
    { run, t, r, other } = f;
  f.fund();
  run({ op: "submit", id: t.id });
  const id = run({ op: "request", id: r.id }).orders[0].id;
  run({ op: "approve", id });
  run({ op: "reward", value: { ...other, price: 5 } });
  run({ op: "request", id: other.id });
  const raw = JSON.stringify(backup(f.data));
  assert.deepEqual(parseBackup(raw).data, f.data);
  const { wish, ...old } = f.data;
  assert.deepEqual(migrate({ ...old, schemaVersion: 1 }), f.data);
  for (const change of [
    (v: any) => (v.format = 7),
    (v: any) => (v.data.ledger[1].value = -5),
    (v: any) => delete v.data.orders[0].ticket,
    (v: any) => (v.data.tasks[0].group = "bad"),
    (v: any) => (v.data.orders[1].price = 100),
    (v: any) => (v.data.entries[0].date = "invalid"),
  ]) {
    const v = JSON.parse(raw);
    change(v);
    assert.throws(() => parseBackup(JSON.stringify(v)));
  }
  assert.throws(() => parseBackup("{"));
});
