import { check, find, latest, type Preset, type Data } from "./model";
import { post, totals } from "./ledger";
export type Adjustment =
  | { op: "preset"; value: Preset }
  | {
      op: "deduct";
      id: string;
      preset?: string;
      reason: string;
      points: number;
      group?: string;
      note: string;
    }
  | { op: "undoPenalty"; id: string; reason: string }
  | {
      op: "contribute";
      id: string;
      version: number;
      reason: string;
      points: number;
    }
  | { op: "withdrawContribution"; id: string; version: number }
  | {
      op: "decide";
      id: string;
      version: number;
      decision: "退回补充" | "不予加分" | "已批准";
      note: string;
      points?: number;
      group?: string;
    }
  | { op: "recategorize"; id: string; group: string };

function amount(n?: number): asserts n is number {
  check(
    n && Number.isInteger(n) && n > 0 && n <= 99999,
    "请填写 1 到 99999 的整数",
  );
}
export function adjust(d: Data, a: Adjustment, at: number, date: string) {
  const category = (id = "g3") => find(d.groups, id).name;
  const changed = "申请状态或版本已更新，请核对后重试";
  switch (a.op) {
    case "preset": {
      category(a.value.group);
      const i = d.presets.findIndex((r) => r.id === a.value.id);
      d.presets[i < 0 ? d.presets.length : i] = a.value;
      return;
    }
    case "deduct": {
      amount(a.points);
      const rule = a.preset ? find(d.presets, a.preset) : undefined;
      check(!rule || rule.status === "启用", "该规则未启用");
      const { id, points, note } = a,
        reason = rule?.name ?? a.reason.trim();
      check(!d.penalties.some((p) => p.id === id), "本次扣分已记录");
      const { available } = totals(d);
      check(points <= available, "当前最多可扣 " + available + " 分");
      const group = category(rule?.group ?? a.group);
      post(d, "扣分", -points, reason, id, at);
      d.penalties.push({
        id,
        ...(rule ? { preset: rule.id } : {}),
        points,
        note,
        reason,
        category: group,
        at,
      });
      return;
    }
    case "undoPenalty": {
      const p = find(d.penalties, a.id);
      check(!p.undo, "本次扣分已撤销");
      post(d, "扣分返还", p.points, a.reason, p.id, at);
      p.undo = { at, reason: a.reason };
      return;
    }
    case "contribute": {
      amount(a.points);
      const old = d.contributions.find((c) => c.id === a.id);
      check(
        old
          ? old.versions.length === a.version &&
              ["已撤回", "退回补充"].includes(latest(old).state)
          : a.version === 0,
        changed,
      );
      const c = old ?? { id: a.id, versions: [] };
      c.versions.push({
        at,
        date,
        reason: a.reason.trim(),
        points: a.points,
        note: "",
        state: "待确认",
      });
      if (!old) d.contributions.push(c);
      return;
    }
    case "recategorize": {
      const v = latest(find(d.contributions, a.id));
      check(v.state === "已批准", changed);
      v.category = category(a.group);
      return;
    }
    case "withdrawContribution":
    case "decide": {
      const c = find(d.contributions, a.id),
        v = latest(c);
      check(c.versions.length === a.version && v.state === "待确认", changed);
      if (a.op === "withdrawContribution") {
        v.state = "已撤回";
        v.reviewed = at;
        return;
      }
      if (a.decision === "已批准") {
        amount(a.points);
        const group = category(a.group);
        post(d, "额外加分", a.points, v.reason, c.id, at);
        v.granted = a.points;
        v.category = group;
      } else check(a.note.trim(), "请填写原因");
      v.state = a.decision;
      v.note = a.note;
      v.reviewed = at;
      return;
    }
    default:
      throw Error("未知操作");
  }
}
