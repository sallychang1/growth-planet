import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { message } from "./common";

// Numeric keyboards can commit full-width digits. Keep the original text until
// we can validate the entire value, including leading signs and decimals.
function digits(text: string) {
  return text
    .trim()
    .replace(/[０-９]/g, (c) => String(c.charCodeAt(0) - 0xff10));
}
export function scoreValue(text: string) {
  const clean = digits(text);
  return /^[0-9]+$/.test(clean) ? Number(clean) : NaN;
}
export function ScoreInput({
  initial,
  value,
  onChange,
}: {
  initial?: number;
  value?: string;
  onChange?: (v: string) => void;
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      name="points"
      required
      defaultValue={initial}
      value={value}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      onFocus={(e) => e.currentTarget.select()}
    />
  );
}

function problem(form: HTMLFormElement) {
  const labels: Record<string, string> = {
    points: "积分",
    limit: "任务次数",
    daily: "每日上限",
    weekly: "每周上限",
    reason: "原因",
    name: "名称",
  };
  const fields = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input,textarea",
  );
  for (const input of fields) {
    const label = labels[input.name] || "内容";
    if (
      input.name === "points" ||
      (input instanceof HTMLInputElement && input.type === "number")
    ) {
      const low =
        input.name === "points" ? 1 : Number(input.getAttribute("min"));
      const high =
        input.name === "points" ? 99999 : Number(input.getAttribute("max"));
      if (!input.required && !input.value && input.validity.valid) continue;
      const n = scoreValue(input.value);
      if (!Number.isInteger(n) || n < low || n > high)
        return {
          input,
          text: label + "请填写 " + low + " 到 " + high + " 的整数",
        };
    } else if (input.required && !input.value.trim())
      return { input, text: "请填写" + label };
  }
  const day = form.querySelector<HTMLInputElement>('input[name="days"]');
  if (day && !form.querySelector('input[name="days"]:checked'))
    return { input: day, text: "请至少选择一个星期几" };
}

// Show validation in the page even if the browser suppresses native hints.
export function ScoreForm({
  children,
  onSubmit,
  className,
}: {
  children: ReactNode;
  className?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const busy = useRef(false);
  return (
    <form
      className={className}
      noValidate
      onInput={() => setError("")}
      aria-busy={saving}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy.current) return;
        const issue = problem(e.currentTarget);
        if (issue) {
          setError(issue.text);
          issue.input.focus();
          issue.input.scrollIntoView({ block: "center", inline: "nearest" });
          return;
        }
        busy.current = true;
        setSaving(true);
        setError("");
        try {
          await onSubmit(e);
        } catch (err) {
          setError(message(err));
        } finally {
          busy.current = false;
          setSaving(false);
        }
      }}
    >
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {children}
      {saving && <small role="status">正在保存…</small>}
    </form>
  );
}
