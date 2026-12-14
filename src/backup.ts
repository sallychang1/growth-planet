import { z } from "zod";
import { check, dataSchema, type Data } from "./model";
import { totals } from "./ledger";
const envelope = z.strictObject({
  app: z.literal("growth-planet"),
  format: z.literal(1),
  exported: z.iso.datetime(),
  data: z.unknown(),
});
export function migrate(input: unknown) {
  // v1 did not store a current wish.
  if (
    input &&
    typeof input === "object" &&
    "schemaVersion" in input &&
    input.schemaVersion === 1
  )
    return dataSchema.parse({ wish: null, ...input, schemaVersion: 2 });
  return dataSchema.parse(input);
}
export function validate(input: unknown) {
  const d = migrate(input);
  const ids = new Set<string>();
  function unique(id: string) {
    check(!ids.has(id), "重复的记录编号");
    ids.add(id);
  }
  for (const row of [
    ...d.groups,
    ...d.tasks,
    ...d.rewards,
    ...d.entries,
    ...d.orders,
    ...d.ledger,
  ])
    unique(row.id);
  const groups = new Set(d.groups.map((g) => g.id)),
    tasks = new Set(d.tasks.map((t) => t.id)),
    rewards = new Set(d.rewards.map((r) => r.id));
  check(groups.has("g3") && d.tasks.every((t) => groups.has(t.group)));
  const expected = new Map<string, number>();
  const debits = new Set<string>();
  for (const e of d.entries) {
    check(
      tasks.has(e.taskId) &&
        e.events[0].at === e.created &&
        e.events[0].status === "待确认" &&
        e.events.at(-1)?.status === e.state &&
        e.events.at(-1)?.reason === e.reason,
    );
    const transitions: Record<string, string[]> = {
      待确认: ["已完成", "再完善一下", "已撤回"],
      再完善一下: ["待确认"],
      已撤回: ["待确认"],
      已完成: ["已冲正"],
      已冲正: [],
    };
    e.events
      .slice(1)
      .forEach((v, i) =>
        check(transitions[e.events[i].status].includes(v.status)),
      );
    check(
      !!e.reviewed === ["已完成", "已冲正", "再完善一下"].includes(e.state),
    );
    if (e.state === "已完成" || e.state === "已冲正")
      expected.set((e.manual ? "补记" : "任务") + e.id, e.points);
  }
  for (const o of d.orders) {
    check(rewards.has(o.rewardId) && !!o.reviewed === (o.state !== "待批准"));
    if (o.state !== "已取消")
      check(!!o.ticket === ["已批准", "已兑现"].includes(o.state));
    if (o.ticket) {
      unique(o.ticket.id);
      check(
        o.ticket.issued === o.reviewed &&
          !!o.ticket.used === (o.state === "已兑现") &&
          !!o.ticket.cancelled === (o.state === "已取消"),
      );
      expected.set("兑换" + o.id, -o.price);
      if (o.ticket.cancelled) expected.set("退款" + o.id, o.price);
    }
  }
  const income = new Map<string, Data["ledger"][number]>();
  const reversed = new Set<string>();
  let balance = 0;
  for (const l of d.ledger) {
    if (l.type === "加分") {
      check(l.value > 0);
      unique(l.ref);
    } else if (l.type === "冲正") {
      const original = income.get(l.ref);
      check(
        original && original.value === -l.value && !reversed.has(original.ref),
      );
      reversed.add(original.ref);
    } else {
      if (l.type === "兑换") debits.add(l.ref);
      if (l.type === "退款") check(debits.has(l.ref));
      const key = l.type + l.ref;
      check(expected.get(key) === l.value, "流水与原始记录不匹配");
      expected.delete(key);
    }
    if (["任务", "补记", "加分"].includes(l.type)) income.set(l.id, l);
    balance += l.value;
    check(balance >= 0 && Number.isSafeInteger(balance));
  }
  check(
    !expected.size &&
      totals(d).available >= 0 &&
      d.entries.every((e) => (e.state === "已冲正") === reversed.has(e.id)),
    "积分账目不一致",
  );
  const w = d.wish;
  if (w) {
    check(rewards.has(w.rewardId));
    if (w.orderId)
      check(
        d.orders.some(
          (o) =>
            o.id === w.orderId &&
            o.rewardId === w.rewardId &&
            ["待批准", "已批准", "已兑现"].includes(o.state),
        ),
      );
  }
  return d;
}
export function backup(data: Data) {
  return {
    app: "growth-planet",
    format: 1,
    exported: new Date().toISOString(),
    data: validate(data),
  };
}
export function parseBackup(text: string) {
  try {
    const file = envelope.parse(JSON.parse(text));
    return { ...file, data: validate(file.data) };
  } catch {
    throw new Error(
      "文件损坏、版本不支持或账目不一致，请选择有效的成长星球备份。",
    );
  }
}
