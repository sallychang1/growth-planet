import {
  check,
  find,
  monday,
  uid,
  type Data,
  type Reward,
  type Order,
} from "./model";
import { post, totals } from "./ledger";
export function blocked(d: Data, r: Reward, date: string) {
  if (r.status !== "启用") return "已下架";
  const used = d.orders.filter(
    (o) => o.rewardId === r.id && !["未获批准", "已取消"].includes(o.state),
  );
  if (r.daily && used.filter((o) => o.date === date).length >= r.daily)
    return "今天已达上限";
  if (
    r.weekly &&
    used.filter((o) => monday(o.date) === monday(date)).length >= r.weekly
  )
    return "本周已达上限";
  const gap = r.price - totals(d).available;
  return gap > 0 ? "还差 " + gap + " 分" : "";
}
export function request(d: Data, id: string, date: string, at: number) {
  const r = find(d.rewards, id);
  const msg = blocked(d, r, date);
  check(!msg, msg);
  const { name, amount, icon, condition, price, kind } = r;
  const o: Order = {
    name,
    amount,
    icon,
    condition,
    price,
    kind,
    id: uid(),
    rewardId: id,
    state: "待批准",
    created: at,
    date,
  };
  d.orders.push(o);
  if (d.wish?.rewardId === id && !d.wish.orderId) d.wish.orderId = o.id;
}
export function processOrder(
  d: Data,
  id: string,
  action: "cancel" | "reject" | "approve" | "redeem" | "refund",
  at: number,
) {
  const o = find(d.orders, id);
  if (action === "refund" || action === "redeem") {
    check(o.state === "已批准" && o.ticket, "这张券已处理");
    const lines = d.ledger.filter((l) => l.ref === id);
    const debit = lines[0];
    check(
      !o.ticket.used &&
        !o.ticket.cancelled &&
        lines.length === 1 &&
        debit.type === "兑换" &&
        debit.value === -o.price,
      "兑换记录需要核对",
    );
    if (action === "redeem") {
      o.state = "已兑现";
      o.ticket.used = at;
    } else {
      o.state = "已取消";
      o.ticket.cancelled = at;
      post(d, "退款", -debit.value, o.name, id, at);
    }
  } else {
    check(o.state === "待批准", "申请状态已更新，请核对");
    check(!o.ticket && !d.ledger.some((l) => l.ref === id), "申请记录需要核对");
    o.reviewed = at;
    if (action === "approve") {
      o.state = "已批准";
      o.ticket = { id: uid(), issued: at };
      post(d, "兑换", -o.price, o.name, id, at);
    } else o.state = action === "reject" ? "未获批准" : "已取消";
  }
  if (d.wish?.orderId === id && ["未获批准", "已取消"].includes(o.state)) {
    const pending = d.orders.find(
      (v) => v.rewardId === o.rewardId && v.state === "待批准",
    );
    if (pending) d.wish.orderId = pending.id;
    else delete d.wish.orderId;
  }
}
