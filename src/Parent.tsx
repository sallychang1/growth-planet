import { ScoreInput, ScoreForm, scoreValue } from "./ScoreForm";
import { ReviewExtra, ReviewHistory, Deductions } from "./Extras";
import { latest } from "./model";
import { Item } from "./common";
import { useState } from "react";
import { Ledger, PointSummary } from "./Statement";
import { ticketText } from "./Child";
import { Manage } from "./Manage";
import {
  Profile,
  Pin,
  Empty,
  Modal,
  Reason,
  stamp,
  message,
  type Props,
} from "./common";
import { parseBackup } from "./backup";
import { exportFile, type View, type save } from "./store";
import { totals } from "./ledger";
import { type Order, day } from "./model";
type AdminProps = Props & {
  view: View;
  offline: boolean;
  commit: (a: Parameters<typeof save>[1], msg?: string) => Promise<boolean>;
};
function Inbox({ d, run }: Props) {
  const [selected, select] = useState<string[]>([]),
    [returnId, setReturn] = useState("");
  const [dialog, setDialog] = useState<{
    o: Order;
    op: "redeem" | "refund" | "reject";
  }>();
  const extras = d.contributions.filter((c) => latest(c).state === "待确认");
  const pending = d.entries.filter((e) => e.state === "待确认");
  const ids = pending.map((e) => e.id).filter((id) => selected.includes(id));
  const approve = (ids: string[]) =>
    run({ op: "confirm", ids }, "任务已批准，积分到账！");
  return (
    <>
      <header>
        <h3>待确认任务 · {pending.length}</h3>
        {pending.length > 0 && (
          <div className="buttons">
            <button
              onClick={() =>
                select(
                  ids.length === pending.length ? [] : pending.map((v) => v.id),
                )
              }
            >
              {ids.length === pending.length ? "取消全选" : "全选"}
            </button>
            <button
              className="primary"
              disabled={!ids.length}
              onClick={() => approve(ids)}
            >
              批量批准 ({ids.length})
            </button>
          </div>
        )}
      </header>
      {!pending.length && <Empty>没有待确认的任务</Empty>}
      {pending.map((e) => (
        <article key={e.id}>
          <label className="inline">
            <input
              type="checkbox"
              checked={ids.includes(e.id)}
              onChange={(ev) =>
                select(
                  ev.target.checked
                    ? [...ids, e.id]
                    : ids.filter((v) => v !== e.id),
                )
              }
            />
            {e.name} · +{e.points} 分
          </label>
          <p>
            {e.date} · {e.category} · {e.standard}
          </p>
          <div className="buttons">
            <button onClick={() => setReturn(e.id)}>退回</button>
            <button className="primary" onClick={() => approve([e.id])}>
              批准任务
            </button>
          </div>
        </article>
      ))}
      <h3>额外加分 · {extras.length}</h3>
      {extras.map((c) => (
        <ReviewExtra
          key={c.id + "-" + c.versions.length}
          d={d}
          run={run}
          c={c}
        />
      ))}
      {returnId && (
        <Reason
          title="退回任务"
          close={() => setReturn("")}
          onSave={(reason) =>
            run({ op: "return", id: returnId, reason }, "已退回")
          }
        />
      )}
      {["待批准", "已批准"].map((s, i) => {
        const list = d.orders.filter((o) => o.state === s);
        return (
          <section key={s}>
            <h3>
              {i ? "待兑现奖励" : "待批准兑换"} · {list.length}
            </h3>
            {!list.length && <p>暂无待处理记录</p>}
            {list.map((o) => (
              <article key={o.id}>
                <strong>
                  <Item icon={o.icon} /> {o.name} · {o.amount} · {o.price} 分
                </strong>
                <p>
                  {stamp(o.created)} · {ticketText(o)} · {o.condition}
                </p>
                <div className="buttons">
                  {i ? (
                    <>
                      <button onClick={() => setDialog({ o, op: "refund" })}>
                        取消兑换并退回积分
                      </button>
                      <button
                        className="primary"
                        onClick={() => setDialog({ o, op: "redeem" })}
                      >
                        核销奖励券
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() =>
                          run(
                            { op: "cancel", id: o.id },
                            "申请已取消，预留积分已释放",
                          )
                        }
                      >
                        撤销申请
                      </button>
                      <button onClick={() => setDialog({ o, op: "reject" })}>
                        拒绝
                      </button>
                      <button
                        className="primary"
                        onClick={() =>
                          run(
                            { op: "approve", id: o.id },
                            "已批准，获得一张奖励券！",
                          )
                        }
                      >
                        批准兑换
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </section>
        );
      })}
      <details>
        <summary>已结束的兑换</summary>
        {d.orders
          .filter((o) => !["待批准", "已批准"].includes(o.state))
          .reverse()
          .map((o) => (
            <p key={o.id}>
              {o.name} · {ticketText(o)} ·{" "}
              {stamp(o.ticket?.used ?? o.ticket?.cancelled ?? o.reviewed!)}{" "}
              {o.ticket?.cancelled && "· 已退款"}
            </p>
          ))}
      </details>
      {dialog && (
        <Modal
          title={
            dialog.op === "refund"
              ? "作废奖励券并退还 " + dialog.o.price + " 分？"
              : dialog.op === "redeem"
                ? "确认已实际兑现？"
                : "拒绝这次申请？"
          }
          close={() => setDialog(undefined)}
        >
          <p>
            {dialog.o.name} · {dialog.o.amount} · {dialog.o.condition}
          </p>
          <button
            className="primary"
            onClick={async () => {
              if (await run({ op: dialog.op, id: dialog.o.id }))
                setDialog(undefined);
            }}
          >
            确认操作
          </button>
        </Modal>
      )}
    </>
  );
}
function Credits({ d, today, run }: Props) {
  return (
    <>
      <PointSummary d={d} />
      <div className="grid">
        <article>
          <h3>临时加分</h3>
          <ScoreForm
            onSubmit={async (e) => {
              e.preventDefault();
              const el = e.currentTarget,
                f = new FormData(el);
              if (
                await run(
                  {
                    op: "bonus",
                    points: scoreValue(String(f.get("points"))),
                    reason: String(f.get("reason")).trim(),
                  },
                  "加分已到账",
                )
              )
                el.reset();
            }}
          >
            <label>
              积分
              <ScoreInput />
            </label>
            <label>
              原因
              <input name="reason" maxLength={240} required />
            </label>
            <button className="primary">确认加分</button>
          </ScoreForm>
        </article>
        <article>
          <h3>补记任务</h3>
          {d.tasks.length ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(
                  {
                    op: "extra",
                    id: String(f.get("id")),
                    date: String(f.get("date")),
                  },
                  "补记已到账",
                );
              }}
            >
              <label>
                任务
                <select name="id">
                  {d.tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.points} 分
                    </option>
                  ))}
                </select>
              </label>
              <label>
                实际日期
                <input
                  type="date"
                  max={today}
                  defaultValue={today}
                  name="date"
                  required
                />
              </label>
              <button className="primary">确认补记</button>
            </form>
          ) : (
            <p>请先创建任务</p>
          )}
        </article>
      </div>
      <ReviewHistory d={d} run={run} />
      <Ledger d={d} run={run} />
    </>
  );
}
function Settings({ view, d, commit, offline }: AdminProps) {
  const [profile, set] = useState(d.profile),
    [err, error] = useState(""),
    [file, preview] = useState<{
      text: string;
      parsed: ReturnType<typeof parseBackup>;
    }>();
  async function download() {
    error("");
    try {
      const text = await exportFile(view.rev);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      a.download = "成长星球-" + day() + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      await commit({ op: "exported" }, "已请求下载，请检查文件是否保存");
    } catch (e) {
      error(message(e));
    }
  }
  return (
    <>
      <article>
        <h3>数据备份与恢复</h3>
        <p>
          {offline
            ? "本机已缓存，可离线打开"
            : "离线缓存尚未就绪或浏览器不支持"}
        </p>
        <p>
          最近导出请求 · {view.lastExport ? stamp(view.lastExport) : "从未导出"}
        </p>
        {(!view.lastExport || Date.now() - view.lastExport > 7 * 86400000) && (
          <p className="warn">
            建议每 7 天备份一次。更换网址、设备、浏览器或清理数据前请先备份。
          </p>
        )}
        <button className="primary" onClick={download}>
          导出备份
        </button>
        <label>
          导入恢复
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const input = e.currentTarget,
                f = input.files?.[0];
              input.value = "";
              error("");
              if (!f) return;
              try {
                if (!/\.json$/i.test(f.name))
                  throw new Error("请选择 JSON 文件");
                const text = await f.text();
                preview({ text, parsed: parseBackup(text) });
              } catch (e) {
                error(message(e));
              }
            }}
          />
        </label>
        {err && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
      </article>
      {file && (
        <Modal title="确认整体替换本机数据？" close={() => preview(undefined)}>
          <p>
            {stamp(Date.parse(file.parsed.exported))} ·{" "}
            {file.parsed.data.profile.name}
          </p>
          <p>
            任务规则 {file.parsed.data.tasks.length}，奖励规则{" "}
            {file.parsed.data.rewards.length}，提交{" "}
            {file.parsed.data.entries.length}，兑换{" "}
            {file.parsed.data.orders.length}，额外申请{" "}
            {file.parsed.data.contributions.length}，扣分{" "}
            {file.parsed.data.penalties.length}，流水{" "}
            {file.parsed.data.ledger.length}，可用{" "}
            {totals(file.parsed.data).available} 分。
          </p>
          <p>
            当前业务数据将被完整替换，保留本机 PIN
            和恢复码。恢复后回到孩子模式。
          </p>
          <button
            className="primary"
            onClick={() =>
              commit({ op: "restore", text: file.text }, "已恢复备份")
            }
          >
            确认替换
          </button>
        </Modal>
      )}
      <article>
        <h3>孩子资料</h3>
        <Profile value={profile} set={set} />
        <button
          className="primary"
          onClick={() =>
            commit({
              op: "profile",
              value: { ...profile, name: profile.name.trim() },
            })
          }
        >
          保存资料
        </button>
      </article>
      <article>
        <h3>修改家长 PIN</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (f.get("pin") !== f.get("again")) {
              error("两次 PIN 不一致");
              return;
            }
            commit(
              { op: "changePin", pin: String(f.get("pin")) },
              "PIN 已修改，请重新解锁",
            );
          }}
        >
          <Pin label="新 PIN" />
          <Pin label="再次输入" name="again" />
          {err === "两次 PIN 不一致" && <p className="error">{err}</p>}
          <button>修改并锁定</button>
        </form>
      </article>
    </>
  );
}
export function Parent(p: AdminProps) {
  const [tab, set] = useState(0);
  const count =
    p.d.entries.filter((e) => e.state === "待确认").length +
    p.d.contributions.filter((c) => latest(c).state === "待确认").length +
    p.d.orders.filter((o) => o.state === "待批准" || o.state === "已批准")
      .length;
  return (
    <>
      <header>
        <h2>家长管理</h2>
        <span className="parent-balance">可用积分 {totals(p.d).available}</span>
      </header>
      <div className="tabs">
        {[
          "待处理",
          "任务管理",
          "奖励管理",
          "分类管理",
          "加分与明细",
          "设置与备份",
          "记录扣分",
        ].map((v, i) => (
          <button key={v} aria-pressed={i === tab} onClick={() => set(i)}>
            {v}
            {!i && <span aria-hidden="true"> {count}</span>}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (!p.view.lastExport || Date.now() - p.view.lastExport > 604800000) && (
          <small className="warn">
            请到「设置与备份」导出数据，建议每周保存一份。
          </small>
        )}
      {tab === 0 ? (
        <Inbox {...p} />
      ) : tab === 6 ? (
        <Deductions {...p} />
      ) : tab === 4 ? (
        <Credits {...p} />
      ) : tab === 5 ? (
        <Settings {...p} />
      ) : (
        <Manage
          key={tab}
          {...p}
          table={tab === 1 ? "tasks" : tab === 2 ? "rewards" : "groups"}
        />
      )}
    </>
  );
}
