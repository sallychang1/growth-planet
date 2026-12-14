import { useState } from "react";
import { CalendarDays, Heart, Ticket, Check, Star } from "lucide-react";
import { day, weekday, find, type Data, type Order, type Entry } from "./model";
import { scheduled, slots } from "./tasks";
import { blocked } from "./rewards";
import { totals } from "./ledger";
import {
  dateLabel,
  stamp,
  Empty,
  Face,
  Modal,
  Points,
  Reason,
  type Props,
  type Run,
} from "./common";
export function Sidebar({ d, shop }: { d: Data; shop: () => void }) {
  const n = totals(d),
    w = d.wish,
    r = w && find(d.rewards, w.rewardId),
    order = w?.orderId && find(d.orders, w.orderId);
  const target = order || r;
  return (
    <aside>
      <section className="card wallet">
        <div className="who">
          <Face index={d.profile.avatar} />
          <strong>{d.profile.name}</strong>
        </div>
        <div className="balance">
          <small>可用积分</small>
          <Points n={n.available} />
        </div>
        <p>
          待确认任务 <b>+{n.pending} 分</b>
        </p>
        {n.reserved > 0 && (
          <p>
            兑换已预留 <b>{n.reserved} 分</b>
          </p>
        )}
      </section>
      <section className="card wish">
        <h3>
          <Heart fill="#ff8293" color="#e85472" />
          当前愿望
        </h3>
        {target ? (
          <>
            <strong>
              {target.icon} {target.name}
            </strong>
            <progress
              value={
                order && order.state !== "待批准"
                  ? target.price
                  : Math.min(n.available, target.price)
              }
              max={target.price}
            />
            <small>
              {n.available} / {target.price} 分
            </small>
            <p>
              {order
                ? order.state === "待批准"
                  ? "等待家长批准"
                  : "愿望已达成！"
                : r?.status !== "启用"
                  ? "已下架，请重新选择"
                  : n.available >= target.price
                    ? "可以申请兑换啦！"
                    : "还差 " + (target.price - n.available) + " 分"}
            </p>
          </>
        ) : (
          <p>选一个想要的奖励吧！</p>
        )}
        <button onClick={shop}>{target ? "去愿望小铺" : "选择愿望"}</button>
      </section>
      <img className="mini" src="./base.png" alt="太空伙伴" />
    </aside>
  );
}
function EntryActions({ e, run }: { e: Entry; run: Run }) {
  return (
    <div className="record">
      <div>
        {e.state} · {e.points} 分{e.reason && <p>{e.reason}</p>}
      </div>
      {e.state === "待确认" ? (
        <button onClick={() => run({ op: "withdraw", id: e.id }, "已撤回")}>
          撤回
        </button>
      ) : ["再完善一下", "已撤回"].includes(e.state) ? (
        <button
          className="primary"
          onClick={() => run({ op: "retry", id: e.id }, "已提交，等待家长确认")}
        >
          重新提交
        </button>
      ) : null}
    </div>
  );
}
export function Tasks({ d, today, run }: Props) {
  const [group, setGroup] = useState("");
  const list = d.tasks.filter(
    (t) =>
      (!group || t.group === group) &&
      scheduled(t, today) &&
      !(
        t.repeat === "一次性" &&
        slots(d, t, today).some(
          (e) => e.date !== today && e.state === "已完成",
        ) &&
        slots(d, t, today).filter((e) => e.state === "已完成").length >= t.limit
      ),
  );
  const past = d.entries.filter(
    (e) =>
      ["待确认", "再完善一下", "已撤回"].includes(e.state) &&
      !list.some((t) => slots(d, t, today).includes(e)),
  );
  return (
    <>
      <header>
        <h2>今日任务</h2>
        <span>
          <CalendarDays size={18} />
          {dateLabel(today)}
        </span>
      </header>
      <div className="tabs">
        {[{ id: "", name: "全部" }, ...d.groups].map((g) => (
          <button
            key={g.id}
            aria-pressed={group === g.id}
            onClick={() => setGroup(g.id)}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div className="grid">
        {list.map((t) => {
          const records = slots(d, t, today),
            done = records.filter((e) => e.state === "已完成").length;
          return (
            <article key={t.id}>
              <header>
                <span className="emoji">{t.icon}</span>
                <Points n={t.points} />
              </header>
              <h3>{t.name}</h3>
              <p>{t.standard || "完成和家长约定的内容"}</p>
              <small>
                {find(d.groups, t.group).name} ·{" "}
                {t.limit > 1
                  ? "已完成 " + done + " / " + t.limit + " 次"
                  : !records.length
                    ? "未完成"
                    : t.repeat}
              </small>
              {records.map((e) => (
                <div key={e.id}>
                  {(e.date !== today ||
                    e.name !== t.name ||
                    e.standard !== t.standard ||
                    e.points !== t.points) && (
                    <p>
                      {e.date} · {e.name} · {e.standard}
                    </p>
                  )}
                  <EntryActions e={e} run={run} />
                </div>
              ))}
              {records.length < t.limit && (
                <button
                  className="primary"
                  onClick={() =>
                    run({ op: "submit", id: t.id }, "已提交，等待家长确认")
                  }
                >
                  <Check size={19} />
                  我完成了
                </button>
              )}
            </article>
          );
        })}
      </div>
      {!list.length && <Empty>今天这里没有任务</Empty>}
      {!group && past.length > 0 && (
        <>
          <h3>其他提交</h3>
          {past.map((e) => (
            <article key={e.id}>
              {e.date} · {e.name} · {e.standard}
              <EntryActions e={e} run={run} />
            </article>
          ))}
        </>
      )}
    </>
  );
}
export function ticketText(o: Order) {
  const verb =
    o.kind === "零钱"
      ? "发放"
      : ["礼物", "零食"].includes(o.kind)
        ? "领取"
        : "使用";
  if (o.state === "已兑现") return "已兑现 · 已" + verb;
  return o.state === "已批准"
    ? "待" + verb
    : o.state === "待批准"
      ? "等待家长批准"
      : o.state;
}
export function Shop({ d, today, run }: Props) {
  const [history, setHistory] = useState(false),
    [id, setId] = useState("");
  const r = d.rewards.find((v) => v.id === id),
    list = d.rewards.filter((v) => v.status === "启用");
  return (
    <>
      <header>
        <h2>愿望小铺</h2>
        <button onClick={() => setHistory(!history)}>
          <Ticket />
          {history ? "全部奖励" : "兑换记录与奖励券"}
        </button>
      </header>
      {history ? (
        <>
          {!d.orders.length && <Empty>还没有兑换记录</Empty>}
          {d.orders
            .slice()
            .reverse()
            .map((o) => (
              <article key={o.id}>
                <header>
                  <h3>
                    {o.icon} {o.name}
                  </h3>
                  <b>{ticketText(o)}</b>
                </header>
                <p>
                  {o.amount} · {o.price} 分 · {o.condition}
                </p>
                <small>
                  申请于 {stamp(o.created)}{" "}
                  {o.ticket?.used && " · 兑现于 " + stamp(o.ticket.used)}
                  {o.ticket?.cancelled && " · 已退款"}
                </small>
                {o.state === "待批准" && (
                  <button
                    onClick={() =>
                      run({ op: "cancel", id: o.id }, "已取消，预留积分已释放")
                    }
                  >
                    取消申请
                  </button>
                )}
              </article>
            ))}
        </>
      ) : (
        <>
          {!list.length && <Empty>还没有上架的奖励</Empty>}
          <div className="grid">
            {list.map((v) => {
              const reason = blocked(d, v, today),
                chosen = d.wish?.rewardId === v.id;
              return (
                <article key={v.id}>
                  <header>
                    <span className="emoji">{v.icon}</span>
                    <Points n={v.price} />
                  </header>
                  <h3>{v.name}</h3>
                  <strong>
                    {v.kind} · {v.amount}
                  </strong>
                  <p>{v.condition || "无额外条件"}</p>
                  <small>
                    {v.daily ? "每天最多 " + v.daily + " 次 " : ""}
                    {v.weekly ? "每周最多 " + v.weekly + " 次" : ""}
                  </small>
                  <div className="buttons">
                    <button
                      aria-label={chosen ? "当前愿望" : "设为愿望"}
                      title="设为愿望"
                      disabled={chosen}
                      onClick={() =>
                        run({ op: "wish", id: v.id }, "已设为当前愿望")
                      }
                    >
                      <Heart fill={chosen ? "#ff8197" : "none"} />
                      {chosen ? "当前" : "许愿"}
                    </button>
                    <button
                      disabled={!!reason}
                      className="primary"
                      onClick={() => setId(v.id)}
                    >
                      {reason || "申请兑换"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {r && (
        <Modal title="确认申请兑换" close={() => setId("")}>
          <h3>
            {r.icon} {r.name} · {r.amount}
          </h3>
          <p>{r.condition}</p>
          <p>申请后预留 {r.price} 分，家长批准后扣除。</p>
          <button
            className="primary"
            disabled={!!blocked(d, r, today)}
            onClick={async () => {
              if (await run({ op: "request", id }, "已申请，等待家长批准"))
                setId("");
            }}
          >
            {blocked(d, r, today) || "确认申请"}
          </button>
        </Modal>
      )}
    </>
  );
}
export function Ledger({ d, run }: { d: Data; run?: Run }) {
  const [id, setId] = useState("");
  const n = totals(d);
  return (
    <>
      <h3>积分明细</h3>
      <p>
        账面余额 {n.balance} 分 · 兑换预留 {n.reserved} 分 · 可用 {n.available}{" "}
        分
      </p>
      {!d.ledger.length && <Empty>还没有积分变动</Empty>}
      {d.ledger
        .slice()
        .reverse()
        .map((l) => {
          const original = l.type === "冲正" ? find(d.ledger, l.ref) : null;
          const reversed = d.ledger.some(
            (k) => k.type === "冲正" && k.ref === l.id,
          );
          return (
            <div className="line" key={l.id}>
              <div>
                <strong>
                  {l.type} · {l.reason}
                </strong>
                {original && (
                  <p>
                    原记录 {original.reason} · {stamp(original.at)}
                  </p>
                )}
                <small>
                  {stamp(l.at)} {reversed ? " · 已冲正" : ""}
                </small>
              </div>
              <b>
                {l.value > 0 ? "+" : ""}
                {l.value}
              </b>
              {run &&
                !reversed &&
                ["任务", "加分", "补记"].includes(l.type) && (
                  <button onClick={() => setId(l.id)}>撤销入账</button>
                )}
            </div>
          );
        })}
      {id && run && (
        <Reason
          title="撤销入账"
          close={() => setId("")}
          onSave={(reason) =>
            run({ op: "reverse", id, reason }, "已追加冲正记录")
          }
        />
      )}
    </>
  );
}
export function Growth({ d, today, run }: Props) {
  const [offset, setOffset] = useState(0),
    [date, setDate] = useState("");
  const first = new Date(today + "T12:00:00");
  first.setDate(1);
  first.setMonth(first.getMonth() + offset);
  const month = day(first).slice(0, 7);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const completed = d.entries.filter((e) => e.state === "已完成");
  const rows = d.entries.filter((e) => !date || e.date === date).reverse();
  return (
    <>
      <h2>我的成长</h2>
      <div className="stats">
        <strong>
          累计获得 <Points n={totals(d).earned} />
        </strong>
        <strong>已完成 {completed.length} 次</strong>
      </div>
      <header>
        <button
          onClick={() => {
            setOffset(offset - 1);
            setDate("");
          }}
        >
          上月
        </button>
        <b>{month} 完成日历</b>
        <button
          disabled={!offset}
          onClick={() => {
            setOffset(offset + 1);
            setDate("");
          }}
        >
          下月
        </button>
      </header>
      <div className="calendar">
        {Array.from("一二三四五六日").map((v) => (
          <b key={v}>{v}</b>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = month + "-" + String(i + 1).padStart(2, "0");
          const count = completed.filter((e) => e.date === key).length;
          return (
            <button
              key={key}
              style={{ gridColumn: i ? undefined : weekday(key) }}
              aria-pressed={key === date}
              onClick={() => setDate(key === date ? "" : key)}
            >
              {i + 1}
              {count > 0 && <Star size={15} fill="#ffcf3a" color="#d88900" />}
            </button>
          );
        })}
      </div>
      <h3>
        {date || "最近"}任务记录{" "}
        {date && <button onClick={() => setDate("")}>全部</button>}
      </h3>
      {!rows.length && <Empty>还没有任务记录</Empty>}
      {(date ? rows : rows.slice(0, 15)).map((e) => (
        <details key={e.id}>
          <summary>
            {e.date} · {e.name} · {e.state}
          </summary>
          <p>
            {e.category} · {e.standard} · {e.points} 分
          </p>
          {e.events.map((v, i) => (
            <small key={i}>
              {stamp(v.at)} · {v.status} {v.reason}
            </small>
          ))}
          {["待确认", "再完善一下", "已撤回"].includes(e.state) && (
            <EntryActions e={e} run={run} />
          )}
        </details>
      ))}
      <Ledger d={d} />
    </>
  );
}
