import { useEffect, useRef, useState, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import {
  LockKeyhole,
  Orbit,
  ListChecks,
  Store,
  ChartNoAxesColumn,
} from "lucide-react";
import { day } from "./model";
import { lock, locked, read, save, touch, type View } from "./store";
import { message } from "./common";
import { Setup, Unlock } from "./Setup";
import { Tasks, Shop, Growth, Sidebar } from "./Child";
import { Parent } from "./Parent";
import "./style.css";
import "./space.css";
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("growth-planet")
    : undefined;
function FlyingStar() {
  const star = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const target = document
      .querySelector(".parent-balance")
      ?.getBoundingClientRect();
    if (!target || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    star.current?.animate(
      [
        { left: "50vw", top: "54vh", transform: "scale(1.8)" },
        {
          left: target.left - 28 + "px",
          top: target.top + "px",
          opacity: 1,
          offset: 0.85,
        },
        { left: target.left + "px", top: target.top + "px", opacity: 0 },
      ],
      { duration: 800, fill: "forwards" },
    );
  }, []);
  return (
    <i className="flying" ref={star}>
      ⭐
    </i>
  );
}
function App() {
  const [view, update] = useState<View | null>(),
    [parent, admin] = useState(false),
    [unlock, ask] = useState(false),
    [page, set] = useState(0),
    [today, date] = useState(day()),
    [offline, ready] = useState(false);
  const [notice, show] = useState({ text: "", error: false }),
    busy = useRef(false),
    timer = useRef<number>(0);
  const lastRevision = useRef("");
  const [fatal, fail] = useState(""),
    [epoch, reset] = useState(0);
  function notify(text: string, error = false) {
    show({ text, error });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => show({ text: "", error: false }),
      error ? 5500 : 2500,
    );
  }
  function exit() {
    lock();
    window.scrollTo(0, 0);
    admin(false);
    ask(false);
    set(0);
  }
  async function sync() {
    date(day());
    try {
      const v = await read();
      if (!busy.current) {
        if (lastRevision.current && v?.rev !== lastRevision.current) {
          reset((i) => i + 1);
          notify("其他窗口已更新状态，请核对最新记录");
        }
        lastRevision.current = v?.rev || "";
        update(v);
        fail("");
      }
    } catch (error) {
      fail(
        error instanceof Error && error.message.includes("需要核对")
          ? error.message
          : "无法读取本机数据，请检查浏览器存储权限后重试。",
      );
    }
  }
  useEffect(() => {
    sync();
    const tick = () => {
      date(day());
      if (locked()) admin(false);
    };
    const activity = () => {
      tick();
      touch();
    };
    const interval = setInterval(tick, 1000);
    const changed = (e: MessageEvent) => {
      if (e.data === "lock") exit();
      sync();
    };
    const resume = () => {
      tick();
      sync();
    };
    channel?.addEventListener("message", changed);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("pagehide", exit);
    document.addEventListener("visibilitychange", resume);
    const events = ["pointerdown", "keydown", "scroll", "input", "touchstart"];
    events.forEach((k) => document.addEventListener(k, activity, true));
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      const status = () =>
        navigator.serviceWorker.controller?.postMessage("check");
      const receive = (e: MessageEvent) => {
        if (e.data?.app === "growth-planet") ready(e.data.cached);
      };
      navigator.serviceWorker.addEventListener("message", receive);
      navigator.serviceWorker.addEventListener("controllerchange", status);
      navigator.serviceWorker
        .register("./sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(status)
        .catch(() => ready(false));
      window.addEventListener("focus", status);
    }
    return () => {
      clearInterval(interval);
      events.forEach((k) => document.removeEventListener(k, activity, true));
      channel?.removeEventListener("message", changed);
    };
  }, []);
  async function commit(a: Parameters<typeof save>[1], msg = "已保存") {
    if (!view || busy.current) return false;
    busy.current = true;
    try {
      const v = await save(view.rev, a, today);
      lastRevision.current = v.rev;
      update(v);
      const secure = a.op === "restore" || a.op === "changePin";
      if (secure) exit();
      channel?.postMessage(secure ? "lock" : "update");
      notify(msg);
      return true;
    } catch (err) {
      notify(message(err), true);
      busy.current = false;
      await sync();
      return false;
    } finally {
      busy.current = false;
    }
  }
  if (fatal)
    return (
      <div className="card fatal">
        {fatal}
        <button onClick={sync}>重试</button>
      </div>
    );
  if (view === undefined) return <div className="fatal">正在进入成长星球…</div>;
  if (!view)
    return (
      <Setup
        done={(v) => {
          update(v);
          channel?.postMessage("update");
        }}
      />
    );
  const p = { d: view.data, today, run: commit };
  const go = (i: number) => {
    set(i);
    window.scrollTo(0, 0);
  };
  const Main = [Tasks, Shop, Growth][page];
  const target = document.querySelector("dialog[open]");
  const toast = (
    <div role="status" className={"toast " + (notice.error ? "bad" : "")}>
      {notice.text}
    </div>
  );
  return (
    <div className="app">
      <nav>
        <div className="brand">
          <Orbit />
          成长<span>星球</span>
        </div>
        {!parent && (
          <div className="navlinks">
            {["今日任务", "愿望小铺", "我的成长"].map((label, i) => {
              const Icon = [ListChecks, Store, ChartNoAxesColumn][i];
              return (
                <button aria-pressed={page === i} key={i} onClick={() => go(i)}>
                  <Icon />
                  {label}
                </button>
              );
            })}
          </div>
        )}
        <button className="lock" onClick={parent ? exit : () => ask(true)}>
          <LockKeyhole size={18} />
          {parent ? "返回孩子模式" : "家长管理"}
        </button>
      </nav>
      <main key={epoch} className={parent ? "admin" : "child"}>
        {!parent && (
          <Sidebar
            today={page === 0 ? today : undefined}
            d={p.d}
            run={commit}
            shop={page === 1 ? undefined : () => go(1)}
          />
        )}
        <section className="panel card">
          {parent ? (
            <Parent {...p} view={view} offline={offline} commit={commit} />
          ) : (
            <Main {...p} />
          )}
        </section>
      </main>
      {unlock && (
        <Unlock
          close={() => ask(false)}
          done={async () => {
            ask(false);
            await sync();
            admin(true);
            window.scrollTo(0, 0);
            channel?.postMessage("update");
          }}
        />
      )}
      {notice.text.includes("到账") && <FlyingStar />}
      {notice.text &&
        (target && notice.error ? createPortal(toast, target) : toast)}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
