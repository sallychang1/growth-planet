import { useState } from "react";
import { Star, Wallet, ShoppingBag } from "lucide-react";
import { day, type Data, type Line } from "./model";
import { isIncome, statement } from "./ledger";
import { Empty, Reason, stamp, type Run } from "./common";
import "./statement.css";

export function PointSummary({ d }: { d: Data }) {
  const n = statement(d);
  return (
    <section className="point-summary" aria-label="全部积分统计">
      <div className="point-cards">
        <div>
          <span>
            <Star fill="#ffd64f" />
            累计获得
          </span>
          <strong>
            {n.earned} <small>分</small>
          </strong>
        </div>
        <div>
          <span>
            <ShoppingBag />
            累计消耗
          </span>
          <strong>
            {n.consumed} <small>分</small>
          </strong>
        </div>
        <div>
          <span>
            <Wallet />
            当前可用
          </span>
          <strong>
            {n.available} <small>分</small>
          </strong>
        </div>
      </div>
      <div className="breakdown">
        <p>
          <b>消耗明细</b> 兑换奖励 {n.exchanged} 分 · 家长扣分 {n.deducted} 分
        </p>
        <p>
          <b>账面余额 {n.balance} 分</b> · 兑换预留 {n.reserved} 分
        </p>
      </div>
      <small>
        退款和扣分返还已从消耗中减去。
        {n.reserved > 0 && "待审批的兑换只预留积分，批准后才计入消耗。"}
      </small>
    </section>
  );
}

function isDeduction(l: Line) {
  return l.type === "扣分" || l.type === "扣分返还";
}
export function DailyDeductions({ d, today }: { d: Data; today: string }) {
  const changes = d.ledger
    .filter((l) => isDeduction(l) && day(new Date(l.at)) === today)
    .reverse();
  if (!changes.length) return null;
  return (
    <details className="today-deductions">
      <summary>今日扣分记录 · {changes.length} 笔</summary>
      {changes.map((l) => (
        <div key={l.id}>
          <strong>
            {l.type === "扣分" ? "家长扣分" : "扣分返还"}{" "}
            {l.value > 0 ? "+" : ""}
            {l.value} 分
          </strong>
          <small>{l.reason}</small>
        </div>
      ))}
      <small>更多详情见「我的成长」</small>
    </details>
  );
}

const filters = ["全部", "获得", "兑换", "家长扣分"] as const;
type Filter = (typeof filters)[number];
function category(l: Line): Filter {
  if (isDeduction(l)) return "家长扣分";
  if (l.type === "退款" || l.type === "兑换") return "兑换";
  return "获得";
}
const labels: Partial<Record<Line["type"], string>> = {
  额外加分: "孩子申请额外加分",
  加分: "家长加分",
  扣分: "家长扣分",
  冲正: "撤销入账",
  退款: "兑换退款",
};
export function Ledger({ d, run }: { d: Data; run?: Run }) {
  const [id, setId] = useState("");
  const [filter, select] = useState<Filter>("全部");
  const initial = run ? 10 : 3;
  const [limit, setLimit] = useState(initial);
  const penalties = new Map(d.penalties.map((p) => [p.id, p]));
  const lines = new Map(d.ledger.map((l) => [l.id, l]));
  const corrections = new Set(
    d.ledger.filter((l) => l.type === "冲正").map((l) => l.ref),
  );
  const refunds = new Set(
    d.ledger.filter((l) => l.type === "退款").map((l) => l.ref),
  );
  const rows = d.ledger
    .filter((l) => filter === "全部" || category(l) === filter)
    .reverse();
  return (
    <section className="statement" aria-label="积分明细">
      <header>
        <h3>积分明细</h3>
        <small>共 {rows.length} 笔</small>
      </header>
      <div className="tabs" role="group" aria-label="筛选积分记录">
        {filters.map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              select(f);
              setLimit(initial);
            }}
          >
            {f}
          </button>
        ))}
      </div>
      {!rows.length && (
        <Empty>
          {filter === "全部" ? "还没有积分变动" : "暂无" + filter + "记录"}
        </Empty>
      )}
      {rows.slice(0, limit).map((l) => {
        const penalty = isDeduction(l) ? penalties.get(l.ref) : undefined;
        const original = l.type === "冲正" ? lines.get(l.ref) : undefined;
        const reversed = corrections.has(l.id);
        const status = reversed
          ? "已冲正"
          : l.type === "扣分" && penalty?.undo
            ? "已撤销"
            : l.type === "兑换" && refunds.has(l.ref)
              ? "已退款"
              : "";
        return (
          <div className="line entry-line" key={l.id}>
            <div>
              <strong>
                {labels[l.type] ?? l.type} · {l.reason}
              </strong>
              {status && <span className="entry-status">{status}</span>}
              {penalty && (
                <p>
                  {penalty.category}
                  {l.type === "扣分返还" && " · 原扣分 " + penalty.reason}
                  {penalty.note && " · 家长说明 · " + penalty.note}
                </p>
              )}
              {original && (
                <p>
                  原记录 {original.reason} · {stamp(original.at)}
                </p>
              )}
              <small>{stamp(l.at)}</small>
            </div>
            <b className={l.value > 0 ? "credit" : "debit"}>
              {l.value > 0 ? "+" : ""}
              {l.value} 分
            </b>
            {run && !reversed && isIncome(l) && (
              <button onClick={() => setId(l.id)}>撤销入账</button>
            )}
          </div>
        );
      })}
      {rows.length > limit && (
        <button onClick={() => setLimit(limit + 20)}>查看更多记录</button>
      )}
      {limit > initial && (
        <button className="plain" onClick={() => setLimit(initial)}>
          收起记录
        </button>
      )}
      {id && run && (
        <Reason
          title="撤销入账"
          close={() => setId("")}
          onSave={(reason) =>
            run({ op: "reverse", id, reason }, "已追加冲正记录")
          }
        />
      )}
    </section>
  );
}
