import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { avatars, type Data } from "./model";
import { type Action } from "./rules";
export type Run = (action: Action, msg?: string) => Promise<boolean>;
export type Props = { d: Data; run: Run; today: string };
export const stamp = (at: number) =>
  new Date(at).toLocaleString("zh-CN", { hour12: false });
export const dateLabel = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });
export function Points({ n }: { n: number }) {
  return (
    <span className="points">
      <img src="./gem.png" alt="" />
      {n} 积分
    </span>
  );
}
export function Item({ icon }: { icon: string }) {
  const index = [
    "📚",
    "✏️",
    "🎒",
    "🍽️",
    "⚽",
    "🌻",
    "🏃",
    "🌙",
    "🧹",
    "🚲",
    "🎨",
    "🎮",
    "📺",
    "🪙",
    "🍪",
    "🧱",
    "🚀",
    "⭐",
    "🎁",
  ].indexOf(icon === "📝" ? "✏️" : icon);
  return (
    <span className="item">
      {index < 0 ? icon : <img src={"./item" + index + ".png"} alt="" />}
    </span>
  );
}
export function Face({ index }: { index: number }) {
  return (
    <img
      className={"face f" + index}
      src={"./face" + index + ".png"}
      alt={avatars[index]}
    />
  );
}
export function Profile({
  value,
  set,
}: {
  value: Data["profile"];
  set: (v: Data["profile"]) => void;
}) {
  return (
    <>
      <label>
        孩子昵称
        <input
          required
          maxLength={20}
          value={value.name}
          onChange={(e) => set({ ...value, name: e.target.value })}
          placeholder="给探险家起个名字"
        />
      </label>
      <fieldset>
        <legend>选择头像</legend>
        <div className="avatars">
          {avatars.map((a, i) => (
            <button
              type="button"
              aria-label={a}
              key={a}
              aria-pressed={value.avatar === i}
              onClick={() => set({ ...value, avatar: i })}
            >
              <Face index={i} />
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );
}
export function Pin({
  label = "家长 PIN",
  name = "pin",
}: {
  label?: string;
  name?: string;
}) {
  return (
    <label>
      {label}
      <input
        type="password"
        inputMode="numeric"
        autoComplete="new-password"
        required
        pattern="[0-9]{6}"
        name={name}
        maxLength={6}
        placeholder="6 位数字"
      />
    </label>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    const key = crypto.getRandomValues(new Uint32Array(1))[0];
    history.pushState({ dialog: key }, "");
    const back = () =>
      el.dispatchEvent(new Event("cancel", { cancelable: true }));
    window.addEventListener("popstate", back, { once: true });
    return () => {
      window.removeEventListener("popstate", back);
      el.close();
      if (history.state?.dialog === key) history.back();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button aria-label="关闭" className="plain" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <img src="./face1.png" alt="" />
      {children}
    </div>
  );
}
export function message(e: unknown) {
  if (e instanceof DOMException)
    return "本机保存失败，请检查浏览器存储权限和剩余空间后重试。";
  if (e instanceof Error && e.name !== "ZodError") return e.message;
  return "请检查名称、日期、积分范围和必填项后重试。";
}
export function Reason({
  title,
  close,
  onSave,
}: {
  title: string;
  close: () => void;
  onSave: (reason: string) => Promise<boolean>;
}) {
  return (
    <Modal title={title} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await onSave(
              String(new FormData(e.currentTarget).get("reason")).trim(),
            )
          )
            close();
        }}
      >
        <label>
          原因
          <textarea required name="reason" maxLength={240} />
        </label>
        <button className="primary">确认{title}</button>
      </form>
    </Modal>
  );
}
