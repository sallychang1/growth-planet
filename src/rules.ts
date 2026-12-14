import {
  check,
  dataSchema,
  day,
  find,
  uid,
  type Data,
  type Task,
  type Reward,
} from "./model";
import { post, reverse, totals } from "./ledger";
import { review, submit } from "./tasks";
import { processOrder, request } from "./rewards";
import { adjust, type Adjustment } from "./adjustments";
export type Action =
  | Adjustment
  | { op: "clearWish"; id: string }
  | {
      op:
        | "submit"
        | "retry"
        | "withdraw"
        | "wish"
        | "request"
        | "cancel"
        | "approve"
        | "reject"
        | "redeem"
        | "refund"
        | "removeGroup";
      id: string;
    }
  | { op: "return" | "reverse"; id: string; reason: string }
  | { op: "confirm"; ids: string[] }
  | { op: "bonus"; points: number; reason: string }
  | { op: "extra"; id: string; date: string }
  | { op: "task"; value: Task }
  | { op: "reward"; value: Reward }
  | { op: "group"; value: Data["groups"][number] }
  | { op: "move"; table: "groups" | "tasks"; id: string; direction: 1 | -1 }
  | { op: "profile"; value: Data["profile"] };
export function apply(d: Data, a: Action, parent: boolean, at = Date.now()) {
  const today = day(new Date(at));
  if (
    ![
      "submit",
      "retry",
      "withdraw",
      "wish",
      "request",
      "cancel",
      "clearWish",
      "contribute",
      "withdrawContribution",
    ].includes(a.op)
  )
    check(parent, "请先解锁家长模式");
  switch (a.op) {
    case "submit":
      submit(d, a.id, today, at);
      break;
    case "retry":
      review(d, a.id, "待确认", at);
      break;
    case "withdraw":
      review(d, a.id, "已撤回", at);
      break;
    case "return":
      review(d, a.id, "再完善一下", at, a.reason);
      break;
    case "confirm":
      check(a.ids.length);
      for (const id of a.ids) review(d, id, "已完成", at);
      break;
    case "bonus":
      check(a.points > 0);
      post(d, "加分", a.points, a.reason, uid(), at);
      break;
    case "reverse":
      reverse(d, a.id, a.reason, at);
      break;
    case "extra":
      check(a.date <= today, "不能补记未来的任务");
      submit(d, a.id, a.date, at, true);
      break;
    case "wish":
      check(find(d.rewards, a.id).status === "启用");
      d.wish = { rewardId: a.id };
      {
        const pending = d.orders.find(
          (o) => o.rewardId === a.id && o.state === "待批准",
        );
        if (pending) d.wish.orderId = pending.id;
      }
      break;
    case "clearWish":
      check(d.wish?.rewardId === a.id, "愿望已更新");
      d.wish = null;
      break;
    case "request":
      request(d, a.id, today, at);
      break;
    case "cancel":
    case "approve":
    case "reject":
    case "redeem":
    case "refund":
      processOrder(d, a.id, a.op, at);
      break;
    case "profile":
      d.profile = a.value;
      break;
    case "removeGroup":
      check(a.id !== "g3", "保留默认归属分类");
      for (const t of [...d.tasks, ...d.presets])
        if (t.group === a.id) t.group = "g3";
      d.groups = d.groups.filter((g) => g.id !== a.id);
      break;
    case "group":
    case "task":
    case "reward": {
      if (a.op === "task") find(d.groups, a.value.group);
      if (a.op === "group")
        check(
          !d.groups.some((g) => g.id !== a.value.id && g.name === a.value.name),
          "分类名称重复",
        );
      const list: Array<Task | Reward | Data["groups"][number]> =
        a.op === "group" ? d.groups : a.op === "task" ? d.tasks : d.rewards;
      const index = list.findIndex((v) => v.id === a.value.id);
      list[index < 0 ? list.length : index] = a.value;
      break;
    }
    case "move": {
      const list = d[a.table];
      const index = list.findIndex((v) => v.id === a.id);
      check(index >= 0 && list[index + a.direction]);
      const item = list.splice(index, 1)[0];
      list.splice(index + a.direction, 0, item as Task);
      break;
    }
    default:
      adjust(d, a, at, today);
  }
  check(totals(d).available >= 0, "可用积分不足");
  return dataSchema.parse(d);
}
