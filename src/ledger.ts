import { check, find, uid, type Data, type Line } from "./model";
export const isIncome = (l: Line) =>
  ["任务", "补记", "加分", "额外加分"].includes(l.type);
export function totals(d: Data) {
  let balance = 0,
    earned = 0,
    reserved = 0,
    pending = 0;
  for (const l of d.ledger) {
    balance += l.value;
    if (isIncome(l) || l.type === "冲正") earned += l.value;
  }
  for (const o of d.orders) if (o.state === "待批准") reserved += o.price;
  for (const e of d.entries) if (e.state === "待确认") pending += e.points;
  return { balance, earned, reserved, pending, available: balance - reserved };
}
// The balance includes pending holds. Only settled debits, net of returns,
// belong to lifetime spending. Income corrections are accounted for in totals.
export function statement(d: Data) {
  const n = totals(d);
  let exchanged = 0,
    deducted = 0;
  for (const l of d.ledger) {
    if (l.type === "兑换" || l.type === "退款") exchanged -= l.value;
    if (l.type === "扣分" || l.type === "扣分返还") deducted -= l.value;
  }
  return { ...n, exchanged, deducted, consumed: exchanged + deducted };
}
export function post(
  d: Data,
  type: Line["type"],
  value: number,
  reason: string,
  ref: string,
  at: number,
) {
  check(
    Number.isInteger(value) && value !== 0 && Math.abs(value) <= 99999,
    "积分范围为 1 到 99999",
  );
  check(reason.trim(), "请填写原因");
  check(!d.ledger.some((l) => l.ref === ref && l.type === type), "已经入账");
  d.ledger.push({ id: uid(), at, type, value, ref, reason });
}
export function reverse(d: Data, id: string, reason: string, at: number) {
  const l = find(d.ledger, id);
  check(
    isIncome(l) && !d.ledger.some((x) => x.ref === id),
    "这笔积分无法再次冲正",
  );
  check(totals(d).available >= l.value, "可用积分不足，无法撤销这笔收入");
  post(d, "冲正", -l.value, reason, id, at);
  if (l.type === "额外加分") find(d.contributions, l.ref).reversed = true;
  else if (l.type !== "加分") {
    const e = find(d.entries, l.ref);
    e.state = "已冲正";
    e.reason = reason;
    e.events.push({ at, status: e.state, reason });
  }
}
