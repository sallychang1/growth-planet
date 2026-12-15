import { ScoreInput, ScoreForm, scoreValue } from "./ScoreForm";
import { useState } from "react";
import { find, kinds, uid, type Task, type Reward } from "./model";
import { Item, Modal, type Props } from "./common";
type Table = "tasks" | "rewards" | "groups";
const titles = { tasks: "任务", rewards: "奖励", groups: "分类" };
export function Manage({ d, run, table }: Props & { table: Table }) {
  const [quick, adjust] = useState("");
  const [editing, set] = useState(""),
    [remove, ask] = useState(""),
    [repeat, choose] = useState("每天");
  const list = d[table],
    title = titles[table],
    group = table === "groups";
  const task =
    table === "tasks" ? d.tasks.find((t) => t.id === editing) : undefined;
  const reward =
    table === "rewards" ? d.rewards.find((r) => r.id === editing) : undefined;
  const row = task || reward,
    original = list.find((x) => x.id === editing);
  function move(id: string, direction: 1 | -1) {
    if (table !== "rewards") run({ op: "move", table, id, direction });
  }
  return (
    <>
      <button
        className="primary"
        onClick={() => {
          choose("每天");
          set("new");
        }}
      >
        新增{title}
      </button>
      {list.length === 0 && <p>还没有{title}</p>}
      {list.map((v, i) => (
        <div className="line" key={v.id}>
          <div>
            <strong>
              {"icon" in v ? <Item icon={v.icon} /> : ""} {v.name}
            </strong>
            {"points" in v && (
              <small>
                {find(d.groups, v.group).name} · {v.points} 分 · {v.repeat} ·{" "}
                {v.limit} 次 · {v.status}
              </small>
            )}
            {"price" in v && (
              <small>
                {v.amount} · {v.price} 分 ·{" "}
                {v.status === "归档"
                  ? "归档"
                  : v.status === "启用"
                    ? "上架"
                    : "下架"}
              </small>
            )}
          </div>
          {table !== "rewards" && (
            <>
              <button disabled={!i} onClick={() => move(v.id, -1)}>
                上移
              </button>
              <button
                disabled={i === list.length - 1}
                onClick={() => move(v.id, 1)}
              >
                下移
              </button>
            </>
          )}
          {"icon" in v && (
            <button
              onClick={() => adjust(quick === v.id ? "" : v.id)}
              aria-expanded={quick === v.id}
            >
              改积分
            </button>
          )}
          <button
            onClick={() => {
              adjust("");
              choose("repeat" in v ? v.repeat : "每天");
              set(v.id);
            }}
          >
            编辑
          </button>
          {quick === v.id && "icon" in v && (
            <ScoreForm
              className="quick-score"
              onSubmit={async (e) => {
                const points = scoreValue(
                  String(new FormData(e.currentTarget).get("points")),
                );
                const ok = await run(
                  "points" in v
                    ? { op: "task", value: { ...v, points } }
                    : { op: "reward", value: { ...v, price: points } },
                  v.name + "已保存为 " + points + " 分，已有记录保持原分值",
                );
                if (ok) adjust("");
              }}
            >
              <label>
                {"points" in v ? "获得积分" : "所需积分"}
                <ScoreInput initial={"points" in v ? v.points : v.price} />
              </label>
              <div className="buttons">
                <button type="button" onClick={() => adjust("")}>
                  取消
                </button>
                <button className="primary" type="submit">
                  确认保存
                </button>
              </div>
            </ScoreForm>
          )}
          {group && v.id !== "g3" && (
            <button onClick={() => ask(v.id)}>删除</button>
          )}
        </div>
      ))}
      {remove && (
        <Modal title="删除分类" close={() => ask("")}>
          <p>
            该分类下的任务和扣分规则将移到「{find(d.groups, "g3").name}
            」，历史记录保留。
          </p>
          <button
            onClick={async () => {
              if (await run({ op: "removeGroup", id: remove })) ask("");
            }}
          >
            确认删除
          </button>
        </Modal>
      )}
      {editing && (
        <Modal
          title={(original ? "编辑" : "新增") + title}
          close={() => set("")}
        >
          <ScoreForm
            className="editor"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const str = (k: string) => String(f.get(k) || "").trim();
              const num = (k: string) =>
                k === "points" ? scoreValue(str(k)) : Number(str(k));
              const basic = { id: original?.id || uid(), name: str("name") };
              const base = {
                ...basic,
                icon: str("icon") || (table === "tasks" ? "📝" : "🎁"),
                status: str("status") as Task["status"],
              };
              const ok = await run(
                group
                  ? { op: "group", value: basic }
                  : table === "tasks"
                    ? {
                        op: "task",
                        value: {
                          ...base,
                          points: num("points"),
                          standard: str("standard") || "完成和家长约定的内容",
                          group: str("group"),
                          repeat: repeat as Task["repeat"],
                          days: Array.from(
                            e.currentTarget.querySelectorAll<HTMLInputElement>(
                              'input[name="days"]:checked',
                            ),
                            (box) => Number(box.value),
                          ),
                          limit: num("limit"),
                        },
                      }
                    : {
                        op: "reward",
                        value: {
                          ...base,
                          price: num("points"),
                          kind: str("kind") as Reward["kind"],
                          amount: str("amount") || "1 份",
                          condition: str("condition"),
                          daily: num("daily"),
                          weekly: num("weekly"),
                        },
                      },
                group
                  ? "分类已保存"
                  : str("name") +
                      "已保存为 " +
                      num("points") +
                      " 分，已有记录保持原分值",
              );
              if (ok) set("");
            }}
          >
            <label>
              名称
              <input
                required
                maxLength={50}
                name="name"
                defaultValue={original?.name}
              />
            </label>
            {!group && (
              <>
                <div className="pair">
                  <label>
                    图标
                    <input
                      maxLength={16}
                      name="icon"
                      defaultValue={
                        row?.icon || (task || table === "tasks" ? "📝" : "🎁")
                      }
                    />
                  </label>
                  <label>
                    {table === "tasks" ? "获得" : "所需"}积分
                    <ScoreInput initial={task?.points ?? reward?.price} />
                  </label>
                </div>
                {table === "tasks" ? (
                  <>
                    <label>
                      分类
                      <select name="group" defaultValue={task?.group}>
                        {d.groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      完成标准
                      <input
                        name="standard"
                        maxLength={240}
                        defaultValue={task?.standard}
                        placeholder="完成和家长约定的内容"
                      />
                    </label>
                    <div className="pair">
                      <label>
                        重复规则
                        <select
                          value={repeat}
                          onChange={(e) => choose(e.target.value)}
                        >
                          {["每天", "指定星期", "一次性"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {repeat === "一次性" ? "总次数" : "每日次数"}
                        <input
                          name="limit"
                          type="number"
                          required
                          min={1}
                          max={99}
                          defaultValue={task?.limit || 1}
                        />
                      </label>
                    </div>
                    {repeat === "指定星期" && (
                      <div className="tabs">
                        {Array.from("一二三四五六日").map((v, i) => (
                          <label className="inline" key={v}>
                            <input
                              type="checkbox"
                              name="days"
                              value={i + 1}
                              defaultChecked={task?.days.includes(i + 1)}
                            />
                            周{v}
                          </label>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <label>
                      类型
                      <select
                        name="kind"
                        defaultValue={reward?.kind || "自定义"}
                      >
                        {kinds.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      数量、时长或金额
                      <input
                        name="amount"
                        maxLength={240}
                        defaultValue={reward?.amount || "1 份"}
                      />
                    </label>
                    <label>
                      使用条件
                      <input
                        name="condition"
                        maxLength={240}
                        defaultValue={reward?.condition}
                      />
                    </label>
                    <div className="pair">
                      <label>
                        每日上限
                        <input
                          type="number"
                          name="daily"
                          min={0}
                          max={99}
                          defaultValue={reward?.daily || 0}
                        />
                      </label>
                      <label>
                        每周上限
                        <input
                          name="weekly"
                          type="number"
                          min={0}
                          max={999}
                          defaultValue={reward?.weekly || 0}
                        />
                      </label>
                    </div>
                    <small>0 表示不限次数</small>
                  </>
                )}
                <label>
                  状态
                  <select name="status" defaultValue={row?.status}>
                    <option value="启用">
                      {table === "tasks" ? "启用" : "上架"}
                    </option>
                    <option value="暂停">
                      {table === "tasks" ? "暂停" : "下架"}
                    </option>
                    <option>归档</option>
                  </select>
                </label>
              </>
            )}
            <div className="savebar">
              <button type="submit" className="primary">
                保存
              </button>
            </div>
          </ScoreForm>
        </Modal>
      )}
    </>
  );
}
