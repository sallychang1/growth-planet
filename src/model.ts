import { z } from "zod";
export function check(ok: unknown, msg = "数据不完整或关联错误"): asserts ok {
  if (!ok) throw new Error(msg);
}
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function weekday(date: string) {
  return new Date(date + "T12:00:00").getDay() || 7;
}
export function monday(date: string) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() - weekday(date) + 1);
  return day(d);
}
export const kinds = [
  "游戏时间",
  "视频时间",
  "零钱",
  "零食",
  "礼物",
  "活动",
  "自定义",
] as const;
export const avatars = ["宇航员", "小机器人", "太空猫", "小恐龙"];
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const name = z
  .string()
  .max(50)
  .refine((v) => !!v.trim());
const label = z.string().max(240);
const pos = z.int().min(1).max(99999);
const date = z.iso.date();
const time = z.int().positive().max(8640000000000000);
const base = {
  id,
  name,
  icon: z.string().min(1).max(16),
  status: z.enum(["启用", "暂停", "归档"]),
};
const profile = z.strictObject({ name, avatar: z.int().min(0).max(3) });
const group = z.strictObject({ id, name });
const task = z
  .strictObject({
    ...base,
    group: id,
    standard: label,
    points: pos,
    repeat: z.enum(["每天", "指定星期", "一次性"]),
    days: z.array(z.int().min(1).max(7)).max(7),
    limit: z.int().min(1).max(99),
  })
  .refine(
    (t) => t.repeat !== "指定星期" || t.days.length > 0,
    "请至少选择一天",
  );
const reward = z.strictObject({
  ...base,
  kind: z.enum(kinds),
  amount: label.min(1),
  price: pos,
  condition: label,
  daily: z.int().min(0).max(99),
  weekly: z.int().min(0).max(999),
});
const state = z.enum(["待确认", "已完成", "再完善一下", "已撤回", "已冲正"]);
const entry = z.strictObject({
  id,
  taskId: id,
  name,
  standard: label,
  category: name,
  points: pos,
  date,
  created: time,
  state,
  reviewed: time.optional(),
  reason: label,
  manual: z.boolean(),
  events: z
    .array(z.strictObject({ at: time, status: state, reason: label }))
    .min(1),
});
const order = z.strictObject({
  id,
  rewardId: id,
  name,
  price: pos,
  amount: label,
  condition: label,
  kind: z.enum(kinds),
  icon: base.icon,
  date,
  created: time,
  state: z.enum(["待批准", "未获批准", "已取消", "已批准", "已兑现"]),
  reviewed: time.optional(),
  ticket: z
    .strictObject({
      id,
      issued: time,
      used: time.optional(),
      cancelled: time.optional(),
    })
    .optional(),
});
const line = z.strictObject({
  id,
  at: time,
  type: z.enum([
    "任务",
    "补记",
    "加分",
    "兑换",
    "退款",
    "冲正",
    "扣分",
    "扣分返还",
    "额外加分",
  ]),
  value: z
    .int()
    .min(-99999)
    .max(99999)
    .refine((v) => v !== 0),
  ref: id,
  reason: label.refine((v) => !!v.trim()),
});
const preset = z.strictObject({
  id,
  name,
  group: id,
  points: pos,
  trigger: label,
  status: z.enum(["启用", "停用", "归档"]),
});
const requiredText = label.refine((v) => !!v.trim());
const penalty = z.strictObject({
  id,
  preset: id.optional(),
  reason: requiredText,
  points: pos,
  category: name,
  note: label,
  at: time,
  undo: z.strictObject({ reason: requiredText, at: time }).optional(),
});
const version = z.strictObject({
  reason: requiredText,
  points: pos,
  date,
  at: time,
  state: z.enum(["待确认", "已撤回", "退回补充", "不予加分", "已批准"]),
  reviewed: time.optional(),
  note: label,
  granted: pos.optional(),
  category: name.optional(),
});
const contribution = z.strictObject({
  id,
  versions: z.array(version).min(1),
  reversed: z.literal(true).optional(),
});
export type Preset = z.infer<typeof preset>;
export type Contribution = z.infer<typeof contribution>;
export const latest = (c: Contribution) => c.versions[c.versions.length - 1];
export const dataSchema = z.strictObject({
  schemaVersion: z.literal(3),
  presets: z.array(preset),
  penalties: z.array(penalty),
  contributions: z.array(contribution),
  profile,
  groups: z.array(group),
  tasks: z.array(task),
  rewards: z.array(reward),
  entries: z.array(entry),
  orders: z.array(order),
  ledger: z.array(line),
  wish: z.strictObject({ rewardId: id, orderId: id.optional() }).nullable(),
});
export type Data = z.infer<typeof dataSchema>;
export type Task = z.infer<typeof task>;
export type Reward = z.infer<typeof reward>;
export type Entry = z.infer<typeof entry>;
export type Order = z.infer<typeof order>;
export type Line = z.infer<typeof line>;
export function find<T extends { id: string }>(items: T[], id: string): T {
  const item = items.find((v) => v.id === id);
  check(item, "记录不存在，请刷新后重试");
  return item;
}
export function initial(name: string, avatar: number, samples: boolean): Data {
  const groups = ["学习", "家务", "运动", "其他"].map((name, i) => ({
    name,
    id: "g" + i,
  }));
  const tasks = [
    ["自主阅读", "📚", "g0", "阅读 20 分钟", 5],
    ["完成约定的学习任务", "✏️", "g0", "完成当天与家长约定的内容", 10],
    ["整理书桌", "🎒", "g1", "书本和文具归位，桌面整洁", 3],
    ["帮忙收拾餐具", "🍽️", "g1", "完成与家长约定的收拾工作", 3],
    ["完成运动计划", "⚽", "g2", "完成当天约定的运动内容", 5],
  ].map(([name, icon, group, standard, points]) => ({
    id: uid(),
    name,
    icon,
    group,
    standard,
    points,
    status: "启用",
    repeat: "每天",
    days: [],
    limit: 1,
  }));
  const rewards = [
    ["我的世界游戏时间", "🎮", "20 分钟", 30],
    ["视频时间", "📺", "15 分钟", 20],
    ["零钱奖励", "🪙", "5 元", 100],
    ["一份喜欢的零食", "🍪", "由家长确认具体内容", 30],
    ["小型积木礼物", "🧱", "与家长提前约定的积木", 200],
    ["一次亲子积木搭建活动", "🚀", "一次约定的活动", 20],
  ].map(([name, icon, amount, price], i) => ({
    id: uid(),
    name,
    icon,
    amount,
    price,
    kind: kinds[i],
    status: "启用",
    daily: 0,
    weekly: 0,
    condition: "使用前和家长约好时间",
  }));
  return dataSchema.parse({
    schemaVersion: 3,
    presets: [],
    penalties: [],
    contributions: [],
    profile: { name, avatar },
    groups,
    tasks: samples ? tasks : [],
    rewards: samples ? rewards : [],
    entries: [],
    orders: [],
    ledger: [],
    wish: null,
  });
}
