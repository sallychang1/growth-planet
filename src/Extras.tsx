import { useState } from "react";
import {
  latest,
  uid,
  type Data,
  type Contribution,
  type Preset,
} from "./model";
import { Modal, Reason, stamp, type Props, type Run } from "./common";
import { totals } from "./ledger";
import { scheduled } from "./tasks";
function Group({ d, group = "g3" }: { d: Data; group?: string }) {
  return (
    <label>
      所属分类
      <select name="group" defaultValue={group}>
        {d.groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
function Score({ label, value }: { label: string; value?: number }) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        name="points"
        required
        min="1"
        max="99999"
        defaultValue={value}
      />
    </label>
  );
}
export function ExtraForm({
  c,
  run,
  close,
}: {
  c?: Contribution;
  run: Run;
  close: () => void;
}) {
  const [id] = useState(() => c?.id ?? uid()),
    v = c && latest(c);
  return (
    <Modal title="申请额外加分" close={close}>
      {v?.note && <p className="warn">家长提醒 · {v.note}</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await run(
              {
                op: "contribute",
                id,
                version: c?.versions.length ?? 0,
                reason: String(f.get("reason")),
                points: Number(f.get("points")),
              },
              "已提交，等待家长确认",
            )
          )
            close();
        }}
      >
        <label>
          我做了什么
          <textarea
            required
            maxLength={240}
            name="reason"
            placeholder="比如，帮邻居给花浇了水"
            defaultValue={v?.reason}
          />
        </label>
        <Score label="希望获得多少积分" value={v?.points} />
        <small>最终积分由家长确认</small>
        <button className="primary">{c ? "重新提交" : "提交申请"}</button>
      </form>
    </Modal>
  );
}
function Versions({ c }: { c: Contribution }) {
  return (
    <details>
      <summary>提交与审核记录 · {c.versions.length} 版</summary>
      {c.versions.map((v, i) => (
        <p key={i}>
          第 {i + 1} 版 · {stamp(v.at)} · {v.reason} · 申请 {v.points} 分<br />
          {v.reviewed && stamp(v.reviewed)} {v.state}{" "}
          {v.granted && " · 核定 " + v.granted + " 分"} {v.note}
        </p>
      ))}
    </details>
  );
}
export function Extras({
  d,
  run,
  today,
  history = false,
}: {
  d: Data;
  run: Run;
  today: string;
  history?: boolean;
}) {
  const [edit, set] = useState<Contribution>();
  const list = d.contributions
    .filter(
      (c) =>
        history ||
        latest(c).date === today ||
        ["待确认", "退回补充", "已撤回"].includes(latest(c).state),
    )
    .reverse();
  if (!list.length) return null;
  return (
    <section id="extra-records">
      <h3>额外加分申请 · {list.length}</h3>
      {list.map((c) => {
        const v = latest(c);
        return (
          <article key={c.id}>
            <header>
              <strong>{v.reason}</strong>
              <b>
                {c.reversed
                  ? "已冲正"
                  : v.state === "待确认"
                    ? "等待家长确认"
                    : v.state}
              </b>
            </header>
            <p>
              {v.date} · 申请 {v.points} 分{" "}
              {v.granted && " · 核定 " + v.granted + " 分 · " + v.category}
            </p>
            {v.note && <p>家长说明 · {v.note}</p>}
            {v.state === "待确认" && (
              <button
                onClick={() =>
                  run(
                    {
                      op: "withdrawContribution",
                      id: c.id,
                      version: c.versions.length,
                    },
                    "已撤回",
                  )
                }
              >
                撤回申请
              </button>
            )}
            {["已撤回", "退回补充"].includes(v.state) && (
              <button onClick={() => set(c)}>修改后重提</button>
            )}
            {history && <Versions c={c} />}
          </article>
        );
      })}
      {edit && <ExtraForm c={edit} run={run} close={() => set(undefined)} />}
    </section>
  );
}
export function ReviewExtra({
  d,
  run,
  c,
}: {
  d: Data;
  run: Run;
  c: Contribution;
}) {
  const v = latest(c),
    version = c.versions.length,
    id = c.id;
  const [decision, set] = useState<"退回补充" | "不予加分">(),
    [points, score] = useState(String(v.points));
  return (
    <article>
      <header>
        <strong>
          <span className="tag">额外加分</span> {v.reason}
        </strong>
        <b>申请 {v.points} 积分</b>
      </header>
      <small>
        {stamp(v.at)} · 第 {version} 版
      </small>
      <details>
        <summary>核对当天任务与其他申请</summary>
        {d.tasks
          .filter((t) => scheduled(t, v.date))
          .map((t) => (
            <p key={t.id}>
              {t.name} ·{" "}
              {d.entries
                .filter((e) => e.taskId === t.id && e.date === v.date)
                .map((e) => e.state)
                .join("、") || "未提交"}
            </p>
          ))}
        {d.entries
          .filter(
            (e) =>
              e.date === v.date &&
              !d.tasks.some((t) => t.id === e.taskId && scheduled(t, v.date)),
          )
          .map((e) => (
            <p key={e.id}>
              {e.name} · {e.state}
            </p>
          ))}
        {d.contributions
          .filter((x) => x.id !== id)
          .flatMap((x) =>
            x.versions
              .filter((w) => w.date === v.date)
              .map((w, i) => (
                <p key={x.id + "-" + i}>
                  额外 · {w.reason} · {w.state}
                </p>
              )),
          )}
      </details>
      {version > 1 && <Versions c={c} />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(
            {
              op: "decide",
              id,
              version,
              points: Number(points),
              decision: "已批准",
              note: String(f.get("note")).trim(),
              group: String(f.get("group")),
            },
            "额外加分已到账",
          );
        }}
      >
        <div className="pair">
          <label>
            本次核定积分
            <input
              type="number"
              min="1"
              max="99999"
              required
              name="points"
              value={points}
              onChange={(e) => score(e.target.value)}
            />
          </label>
          <Group d={d} />
        </div>
        <label>
          家长说明（可选）
          <input
            name="note"
            maxLength={240}
            placeholder={
              Number(points) !== v.points
                ? "分值有调整，可以告诉孩子原因"
                : "给孩子留一句话"
            }
          />
        </label>
        <div className="buttons">
          <button type="button" onClick={() => set("退回补充")}>
            退回补充
          </button>
          <button type="button" onClick={() => set("不予加分")}>
            不予加分
          </button>
          <button className="primary">批准加分</button>
        </div>
      </form>
      {decision && (
        <Reason
          title={decision}
          close={() => set(undefined)}
          onSave={(note) => run({ op: "decide", id, version, decision, note })}
        />
      )}
    </article>
  );
}
export function ReviewHistory({ d, run }: { d: Data; run: Run }) {
  if (!d.contributions.length) return null;
  return (
    <details>
      <summary>孩子申请额外加分 · 审核记录与分类</summary>
      {d.contributions
        .slice()
        .reverse()
        .map((c) => {
          const v = latest(c);
          return (
            <article key={c.id}>
              <strong>
                {v.reason} · {c.reversed ? "已冲正" : v.state} {v.category}
              </strong>
              <Versions c={c} />
              {v.granted && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(
                      {
                        op: "recategorize",
                        id: c.id,
                        group: String(
                          new FormData(e.currentTarget).get("group"),
                        ),
                      },
                      "分类已修改，积分不变",
                    );
                  }}
                >
                  <Group
                    d={d}
                    group={d.groups.find((g) => g.name === v.category)?.id}
                  />
                  <button>修改分类</button>
                </form>
              )}
            </article>
          );
        })}
    </details>
  );
}
function RuleForm({
  d,
  run,
  r,
  close,
}: {
  d: Data;
  run: Run;
  r: Preset;
  close: () => void;
}) {
  return (
    <Modal title="编辑扣分规则" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            await run({
              op: "preset",
              value: {
                ...r,
                name: String(f.get("name")).trim(),
                trigger: String(f.get("trigger")).trim(),
                points: Number(f.get("points")),
                group: String(f.get("group")),
              },
            })
          )
            close();
        }}
      >
        <label>
          规则名称
          <input name="name" maxLength={50} required defaultValue={r.name} />
        </label>
        <div className="pair">
          <Group d={d} group={r.group} />
          <Score label="默认扣分值" value={r.points} />
        </div>
        <label>
          触发说明
          <textarea name="trigger" maxLength={240} defaultValue={r.trigger} />
        </label>
        <button className="primary">保存规则</button>
      </form>
    </Modal>
  );
}
export function Deductions({ d, run }: Props) {
  const [edit, setEdit] = useState<Preset>(),
    [preset, choose] = useState(""),
    [points, score] = useState(""),
    [id, renew] = useState(uid),
    [undo, setUndo] = useState("");
  const rules = d.presets.filter((p) => p.status === "启用"),
    r = rules.find((p) => p.id === preset);
  const { available } = totals(d),
    n = Number(points),
    valid = Number.isInteger(n) && n > 0 && n <= 99999 && n <= available;
  return (
    <>
      <div className="grid">
        <article>
          <h3>记录扣分</h3>
          <form
            key={id}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (!valid) return;
              if (
                await run(
                  {
                    op: "deduct",
                    id,
                    points: n,
                    preset: r?.id,
                    reason: String(f.get("reason") || ""),
                    group: r?.group ?? String(f.get("group")),
                    note: String(f.get("note")).trim(),
                  },
                  "已扣除 " + n + " 分",
                )
              ) {
                renew(uid());
                choose("");
                score("");
              }
            }}
          >
            <label>
              选择扣分方式
              <select
                value={r?.id || ""}
                onChange={(e) => {
                  const id = e.target.value;
                  choose(id);
                  score(String(rules.find((p) => p.id === id)?.points || ""));
                }}
              >
                <option value="">临时扣分</option>
                {rules.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.points} 分
                  </option>
                ))}
              </select>
            </label>
            {r ? (
              <p>
                {d.groups.find((g) => g.id === r.group)?.name} · {r.name}{" "}
                {r.trigger}
              </p>
            ) : (
              <>
                <label>
                  扣分原因
                  <input maxLength={240} name="reason" required />
                </label>
                <Group d={d} />
              </>
            )}
            <label>
              本次扣分值
              <input
                name="points"
                type="number"
                inputMode="numeric"
                required
                min="1"
                max="99999"
                value={points}
                onChange={(e) => score(e.target.value)}
              />
            </label>
            <label>
              具体说明（可选）
              <input name="note" maxLength={240} />
            </label>
            <p className="summary">
              当前可用 {available} 分　扣分后可用 {valid ? available - n : "—"}{" "}
              分
            </p>
            {n > available ? (
              <strong className="error">当前最多可扣 {available} 分</strong>
            ) : (
              points &&
              !valid && (
                <strong className="error">请填写 1 到 99999 的整数</strong>
              )
            )}
            <button className="danger" disabled={!valid}>
              确认扣除 {valid ? n : "—"} 分
            </button>
          </form>
        </article>
        <article>
          <header>
            <h3>扣分规则</h3>
            <button
              onClick={() =>
                setEdit({
                  id: uid(),
                  name: "",
                  status: "启用",
                  points: 3,
                  trigger: "",
                  group: "g3",
                })
              }
            >
              新增规则
            </button>
          </header>
          <p>只在家长确认后扣分，规则不会自动执行。</p>
          {d.presets.map((p) => (
            <section key={p.id}>
              <strong>
                {p.name} · {p.points} 分 · {p.status}
              </strong>
              <p>
                {d.groups.find((g) => g.id === p.group)?.name} {p.trigger}
              </p>
              <div className="buttons">
                <button onClick={() => setEdit(p)}>修改</button>
                {(["启用", "停用", "归档"] as const)
                  .filter((s) => p.status !== s)
                  .map((status) => (
                    <button
                      key={status}
                      onClick={async () => {
                        if (
                          (await run({
                            op: "preset",
                            value: { ...p, status },
                          })) &&
                          preset === p.id
                        ) {
                          choose("");
                          score("");
                        }
                      }}
                    >
                      {status}
                    </button>
                  ))}
              </div>
            </section>
          ))}
        </article>
      </div>
      <h3>扣分记录 · {d.penalties.length}</h3>
      {d.penalties
        .slice()
        .reverse()
        .map((p) => (
          <div className="line" key={p.id}>
            <div>
              <strong>
                {p.reason} · −{p.points} 分
              </strong>
              <p>
                {stamp(p.at)} · {p.category} {p.note}
              </p>
            </div>
            {p.undo ? (
              <p>
                已撤销 · {p.undo.reason} · {stamp(p.undo.at)}
              </p>
            ) : (
              <button onClick={() => setUndo(p.id)}>撤销本次扣分</button>
            )}
          </div>
        ))}
      {edit && (
        <RuleForm d={d} run={run} r={edit} close={() => setEdit(undefined)} />
      )}
      {undo && (
        <Reason
          title="撤销本次扣分"
          close={() => setUndo("")}
          onSave={(reason) =>
            run({ op: "undoPenalty", id: undo, reason }, "扣分已返还")
          }
        />
      )}
    </>
  );
}
