import {
  check,
  find,
  uid,
  weekday,
  type Data,
  type Entry,
  type Task,
} from "./model";
import { post } from "./ledger";
export function slots(d: Data, t: Task, date: string) {
  return d.entries.filter(
    (e) =>
      e.taskId === t.id &&
      (t.repeat === "一次性" || e.date === date) &&
      e.state !== "已冲正",
  );
}
export function scheduled(t: Task, date: string) {
  return (
    t.status === "启用" &&
    (t.repeat !== "指定星期" || t.days.includes(weekday(date)))
  );
}
export function submit(
  d: Data,
  id: string,
  date: string,
  at: number,
  manual = false,
) {
  const t = find(d.tasks, id);
  check(manual || scheduled(t, date), "今天没有这项任务");
  const existing = slots(d, t, date);
  check(existing.length < t.limit, "请先处理已有任务名额");
  const e: Entry = {
    id: uid(),
    taskId: id,
    name: t.name,
    category: find(d.groups, t.group).name,
    standard: t.standard,
    points: t.points,
    date,
    created: at,
    state: "待确认",
    manual,
    reason: "",
    events: [{ at, status: "待确认", reason: "" }],
  };
  d.entries.push(e);
  if (manual) review(d, e.id, "已完成", at);
}
export function review(
  d: Data,
  id: string,
  state: Entry["state"],
  at: number,
  reason = "",
) {
  const e = find(d.entries, id);
  if (state === "待确认") {
    check(["已撤回", "再完善一下"].includes(e.state), "已处理，请刷新");
    delete e.reviewed;
  } else {
    check(e.state === "待确认", "已处理，请刷新");
    if (state === "再完善一下") check(reason.trim(), "请说明需要完善的地方");
    if (state !== "已撤回") e.reviewed = at;
    if (state === "已完成")
      post(d, e.manual ? "补记" : "任务", e.points, e.name, e.id, at);
  }
  e.state = state;
  e.reason = reason;
  e.events.push({ at, status: state, reason });
}
