import { Item } from "./common";
import { Extras, ExtraForm } from "./Extras";
import { latest } from "./model";
import { isIncome } from "./ledger";
import { useState } from "react";
import { Ticket, Check, Star } from "lucide-react";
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
export function Sidebar({
  d,
  shop,
  run,
}: {
  d: Data;
  run: Run;
  shop?: () => void;
}) {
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
          <img className="glyph" src="./nav1.png" alt="" />
          当前愿望
        </h3>
        {target ? (
          <>
            <strong>
              <Item icon={target.icon} /> {target.name}
            </strong>
            <progress
              value={order ? target.price : Math.min(n.available, target.price)}
              max={target.price}
            />
            <small>
              {order ? target.price : Math.min(n.available, target.price)} /{" "}
              {target.price} 分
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
        {shop && (
          <button onClick={shop}>{target ? "去愿望小铺" : "选择愿望"}</button>
        )}
        {w && (
          <button
            className="plain"
            onClick={() =>
              run(
                { op: "clearWish", id: w.rewardId },
                "已取消愿望，兑换记录不变",
              )
            }
          >
            取消愿望
          </button>
        )}
      </section>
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
  const openExtras = d.contributions.filter((c) =>
    ["待确认", "退回补充", "已撤回"].includes(latest(c).state),
  ).length;
  const [extra, show] = useState(false);
  const all = d.tasks.filter(
    (t) =>
      scheduled(t, today) &&
      !(
        t.repeat === "一次性" &&
        slots(d, t, today).some(
          (e) => e.date !== today && e.state === "已完成",
        ) &&
        slots(d, t, today).filter((e) => e.state === "已完成").length >= t.limit
      ),
  );
  const list = all.filter((t) => !group || t.group === group);
  const past = d.entries.filter(
    (e) =>
      ["待确认", "再完善一下", "已撤回"].includes(e.state) &&
      !list.some((t) => slots(d, t, today).includes(e)),
  );
  const done = all.filter((t) =>
    slots(d, t, today).some((e) => e.state === "已完成"),
  ).length;
  const added = d.contributions.filter(
    (c) =>
      !c.reversed && latest(c).state === "已批准" && latest(c).date === today,
  ).length;
  const corrections = new Set(
    d.ledger.filter((x) => x.type === "冲正").map((x) => x.ref),
  );
  const daily = d.ledger
    .filter(
      (l) =>
        isIncome(l) && day(new Date(l.at)) === today && !corrections.has(l.id),
    )
    .reduce((sum, l) => sum + l.value, 0);
  return (
    <>
      <header className="board">
        <div>
          <h2>
            今日任务{" "}
            <em>
              {done}/{all.length}
            </em>
          </h2>
          <small>
            {dateLabel(today)} · 今日得分 {daily} · 额外贡献 {added} 项
          </small>
        </div>
        <div className="buttons">
          {openExtras > 0 && (
            <button
              onClick={() =>
                document.getElementById("extra-records")?.scrollIntoView()
              }
            >
              查看申请 ({openExtras})
            </button>
          )}
          <button className="add" onClick={() => show(true)}>
            ＋我还做了这些 <span>申请额外加分</span>
          </button>
        </div>
      </header>
      {extra && <ExtraForm run={run} close={() => show(false)} />}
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
      <div className="task-list">
        {list.map((t) => {
          const records = slots(d, t, today),
            done = records.filter((e) => e.state === "已完成").length;
          const single =
            records.length === 1 && t.limit === 1 ? records[0] : undefined;
          const changed =
            single &&
            (single.date !== today ||
              single.name !== t.name ||
              single.standard !== t.standard ||
              single.points !== t.points);
          return (
            <article key={t.id} className="task-row" data-state={single?.state}>
              <div className="task-main">
                <Item icon={t.icon} />
                <div className="desc">
                  <h3>
                    {t.name}{" "}
                    {t.limit > 1 && (
                      <small>
                        完成 {done}/{t.limit} 次
                      </small>
                    )}
                  </h3>
                  <p>{t.standard || "完成和家长约定的内容"}</p>
                  {changed && (
                    <p>
                      提交时 · {single.date} · {single.name} · {single.standard}
                    </p>
                  )}
                  {single?.reason && (
                    <p className="hint">家长提醒 · {single.reason}</p>
                  )}
                </div>
                <Points n={single?.points ?? t.points} />
                <div className="action">
                  {single && (
                    <div className="status">
                      <b>{single.state}</b>
                      {single.state === "待确认" ? (
                        <button
                          onClick={() =>
                            run({ op: "withdraw", id: single.id }, "已撤回")
                          }
                        >
                          撤回
                        </button>
                      ) : single.state !== "已完成" ? (
                        <button
                          onClick={() =>
                            run(
                              { op: "retry", id: single.id },
                              "已提交，等待家长确认",
                            )
                          }
                        >
                          重新提交
                        </button>
                      ) : (
                        <Check />
                      )}
                    </div>
                  )}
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
                </div>
              </div>
              {!single &&
                records.map((e) => (
                  <div key={e.id}>
                    <small>
                      {e.date} · {e.name} · {e.standard}
                    </small>
                    <EntryActions e={e} run={run} />
                  </div>
                ))}
            </article>
          );
        })}
      </div>
      <Extras d={d} today={today} run={run} />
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
        <button
          onClick={() => {
            setHistory(!history);
            window.scrollTo(0, 0);
          }}
        >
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
                    <Item icon={o.icon} /> {o.name}
                  </h3>
                  <b>{ticketText(o)}</b>
                </header>
                <p>
                  {o.amount} · {o.price} 分 · {o.condition}
                </p>
                <small>
                  申请于 {stamp(o.created)}{" "}
                  {o.ticket?.used && " · 兑现于 " + stamp(o.ticket.used)}
                  {o.ticket?.cancelled && " · 奖励券已作废，已退款"}
                </small>
                {o.state === "已批准" && (
                  <p>已批准，尚未兑现。需要取消请找家长。</p>
                )}
                {o.state === "待批准" && (
                  <button
                    onClick={() =>
                      run({ op: "cancel", id: o.id }, "已取消，预留积分已释放")
                    }
                  >
                    撤销申请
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
                <article
                  className={chosen ? "chosen stock" : "stock"}
                  key={v.id}
                >
                  <header>
                    <Item icon={v.icon} />
                    {chosen && <b className="tag">当前愿望</b>}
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
                      onClick={() =>
                        run(
                          { op: chosen ? "clearWish" : "wish", id: v.id },
                          chosen
                            ? "已取消愿望，兑换记录不变"
                            : "已设为当前愿望",
                        )
                      }
                    >
                      {chosen ? "取消愿望" : "设为愿望"}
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
          <button onClick={() => setId("")}>取消</button>{" "}
          <button
            className="primary"
            disabled={!!blocked(d, r, today)}
            onClick={async () => {
              if (await run({ op: "request", id }, "已申请，等待家长批准")) {
                setId("");
                setHistory(true);
                window.scrollTo(0, 0);
              }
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
          const penalty =
            l.type === "扣分" || l.type === "扣分返还"
              ? find(d.penalties, l.ref)
              : null;
          const original = l.type === "冲正" ? find(d.ledger, l.ref) : null;
          const reversed = d.ledger.some(
            (k) => k.type === "冲正" && k.ref === l.id,
          );
          return (
            <div className="line" key={l.id}>
              <div>
                <strong>
                  {l.type === "额外加分" ? "孩子申请额外加分" : l.type} ·{" "}
                  {l.reason}
                </strong>
                {penalty && (
                  <p>
                    {penalty.category} ·{" "}
                    {l.type === "扣分返还"
                      ? "原扣分 " + penalty.reason
                      : penalty.undo
                        ? "已撤销"
                        : "已记录"}{" "}
                    {penalty.note}
                  </p>
                )}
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
              {run && !reversed && isIncome(l) && (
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
      <img className="home" src="./base.png" alt="我的方块家园" />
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
      <Extras d={d} today={today} run={run} history />
      <details>
        <summary>家庭约定</summary>
        {!d.presets.some((p) => p.status === "启用") && <p>暂时没有约定</p>}
        {d.presets
          .filter((p) => p.status === "启用")
          .map((p) => (
            <p key={p.id}>
              {p.name} · 扣 {p.points} 分 · {p.trigger}
            </p>
          ))}
      </details>
      <Ledger d={d} />
    </>
  );
}
