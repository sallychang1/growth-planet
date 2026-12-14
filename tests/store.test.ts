import "fake-indexeddb/auto";
import { IDBObjectStore } from "fake-indexeddb";
import { randomInt } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  setup,
  save,
  read,
  lock,
  locked,
  verify,
  recoveryCode,
  exportFile,
} from "../src/store";
import { totals } from "../src/ledger";
const pin = () => String(randomInt(100000, 1000000));
test("数据库权限、并发、失败回滚、备份替换和恢复码", async (t) => {
  const old = pin(),
    next = pin(),
    code = recoveryCode();
  let v = await setup("小星", 0, true, old, code);
  assert(locked());
  await assert.rejects(() => setup("覆盖", 1, true, next, code));
  await assert.rejects(() =>
    save(v.rev, { op: "bonus", reason: "未授权", points: 5 }),
  );
  const task = v.data.tasks[0];
  v = await save(v.rev, { op: "submit", id: task.id });
  await verify(old);
  const approve = { op: "confirm" as const, ids: [v.data.entries[0].id] };
  await t.test("模拟写入时磁盘不足，审核与积分同时回滚", async () => {
    const original = IDBObjectStore.prototype.put;
    try {
      IDBObjectStore.prototype.put = () => {
        throw new DOMException("quota", "QuotaExceededError");
      };
      await assert.rejects(() => save(v.rev, approve));
    } finally {
      IDBObjectStore.prototype.put = original;
    }
    assert.deepEqual(await read(), v);
  });
  await t.test("并发标签和重试只有一个成功", async () => {
    const responses = await Promise.allSettled([
      save(v.rev, approve),
      save(v.rev, approve),
    ]);
    assert.equal(responses.filter((r) => r.status === "fulfilled").length, 1);
    v = (await read())!;
    assert.equal(totals(v.data).balance, 5);
    await assert.rejects(() => save(v.rev, approve));
  });
  v = await save(v.rev, { op: "bonus", points: 95, reason: "额外" });
  v = await save(v.rev, { op: "request", id: v.data.rewards[0].id });
  v = await save(v.rev, { op: "approve", id: v.data.orders[0].id });
  v = await save(v.rev, { op: "request", id: v.data.rewards[1].id });
  v = await save(v.rev, { op: "submit", id: v.data.tasks[1].id });
  const json = await exportFile(v.rev);
  assert(!json.includes("auth") && !json.includes(code));
  const original = v.data;
  await t.test("损坏备份不覆盖，重复恢复不追加", async () => {
    await assert.rejects(() =>
      save(v.rev, { op: "restore", text: json.slice(1) }),
    );
    assert.deepEqual(await read(), v);
    for (let i = 0; i < 2; i++) {
      v = await save(v.rev, { op: "restore", text: json });
      assert(locked());
      assert.deepEqual(v.data, original);
      await assert.rejects(() => exportFile(v.rev));
      await verify(old);
    }
  });
  await t.test("恢复码重设 PIN 保留业务数据，闲置两分钟锁定", async () => {
    lock();
    await assert.rejects(() => verify(recoveryCode(), next));
    await verify(code, next);
    assert.deepEqual((await read())!.data, original);
    lock();
    await verify(next);
    const now = Date.now();
    t.mock.method(Date, "now", () => now + 120001);
    assert(locked());
    v = (await read())!;
    await assert.rejects(() => exportFile(v.rev));
    t.mock.restoreAll();
  });
  await t.test("连续输错五次后限速", async () => {
    for (let i = 0; i < 5; i++) await assert.rejects(() => verify("wrong"));
    await assert.rejects(() => verify(next), /尝试过多/);
  });
});
