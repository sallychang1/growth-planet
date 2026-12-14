import { useState } from "react";
import { Check, ShieldCheck, LockKeyhole, Info } from "lucide-react";
import { recoveryCode, setup, verify, type View } from "./store";
import { Profile, Pin, message, Modal } from "./common";
export function Setup({ done }: { done: (v: View) => void }) {
  const [step, setStep] = useState(0),
    [profile, setProfile] = useState({ name: "小小探险家", avatar: 0 }),
    [samples, setSamples] = useState(true);
  const [code] = useState(recoveryCode),
    [pin, setPin] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="welcome">
      <section className="scene">
        <h1>
          成长<span>星球</span>
        </h1>
        <p>完成任务，积攒积分，兑换心愿！</p>
        <img src="./base.png" alt="草地上的方块小屋和树林" />
      </section>
      <section className="setup card">
        <div className="steps">
          {["探险家", "家长 PIN", "恢复码"].map((v, i) => (
            <div className={step >= i ? "active" : ""} key={i}>
              <b>{step > i ? <Check size={15} /> : i + 1}</b>
              {v}
            </div>
          ))}
        </div>
        <h2>{["创建探险家", "设置家长 PIN", "保存恢复码"][step]}</h2>
        <form
          key={step}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setError("");
            const f = new FormData(e.currentTarget);
            if (!step) {
              if (!profile.name.trim()) return setError("请输入昵称");
              setStep(1);
              return;
            }
            if (step === 1) {
              if (f.get("pin") !== f.get("again"))
                return setError("两次 PIN 不一致");
              setPin(String(f.get("pin")));
              setStep(2);
              return;
            }
            setBusy(true);
            try {
              done(
                await setup(
                  profile.name.trim(),
                  profile.avatar,
                  samples,
                  pin,
                  code,
                ),
              );
            } catch (e) {
              setError(message(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {!step ? (
            <>
              <Profile value={profile} set={setProfile} />
              <label className="inline">
                <input
                  type="checkbox"
                  checked={samples}
                  onChange={(e) => setSamples(e.target.checked)}
                />
                载入示例任务和奖励
              </label>
            </>
          ) : step === 1 ? (
            <>
              <p>请家长输入 6 位数字，审核任务和兑换时使用。</p>
              <Pin />
              <Pin name="again" label="再次输入 PIN" />
            </>
          ) : (
            <>
              <p>
                请家长单独保存这串恢复码。忘记 PIN
                时需要用它重设，之后无法再次查看。
              </p>
              <strong className="code">{code}</strong>
              <label className="inline">
                <input type="checkbox" required />
                我已单独保存恢复码
              </label>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="buttons">
            {step > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep(step - 1);
                  setError("");
                }}
              >
                上一步
              </button>
            )}
            <button className="primary big" disabled={busy}>
              {step === 2 ? "进入成长星球" : "下一步"}
            </button>
          </div>
        </form>
        <div className="note">
          <Info size={17} />
          数据只保存在本机当前浏览器，不同设备和浏览器不会同步。请固定使用同一入口和网址，换设备、换入口或清理网站数据前先导出备份。
        </div>
      </section>
    </main>
  );
}
export function Unlock({
  close,
  done,
}: {
  close: () => void;
  done: () => void;
}) {
  const [reset, setReset] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal title={reset ? "用恢复码重设 PIN" : "进入家长模式"} close={close}>
      <form
        key={String(reset)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          const f = new FormData(e.currentTarget);
          try {
            if (reset && f.get("again") !== f.get("pin"))
              throw new Error("两次 PIN 不一致");
            await verify(
              String(f.get(reset ? "code" : "pin")),
              reset ? String(f.get("pin")) : undefined,
            );
            done();
          } catch (err) {
            setError(message(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {reset && (
          <label>
            恢复码
            <input required name="code" type="password" autoComplete="off" />
          </label>
        )}
        <Pin label={reset ? "新 PIN" : "家长 PIN"} />
        {reset && <Pin label="再次输入新 PIN" name="again" />}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          <ShieldCheck />
          {reset ? "重设并进入" : "解锁"}
        </button>
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={() => {
            setReset(!reset);
            setError("");
          }}
        >
          <LockKeyhole size={16} />
          {reset ? "返回 PIN 解锁" : "忘记 PIN？使用恢复码"}
        </button>
      </form>
    </Modal>
  );
}
