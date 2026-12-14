import { openDB } from "idb";
import { check, day, initial, uid, type Data } from "./model";
import { apply, type Action } from "./rules";
import { backup, validate, parseBackup } from "./backup";
interface Secret {
  salt: string;
  hash: string;
}
interface Auth {
  pin: Secret;
  recovery: Secret;
  failures: number;
  until: number;
}
interface State {
  auth: Auth;
  data: Data;
  rev: string;
  lastExport?: number;
}
export type View = Omit<State, "auth">;
const db = () =>
  openDB("growth-planet", 1, {
    upgrade(database) {
      database.createObjectStore("family");
    },
  });
let connection: ReturnType<typeof db> | undefined;
function getDB() {
  return (connection ??= db());
}
function audit(data: unknown) {
  try {
    return validate(data);
  } catch {
    throw Error(
      "本机历史数据需要核对，原记录已保留。请勿清除网站数据。请检查备份版本、兑换记录、奖励券和积分流水。",
    );
  }
}
const view = ({ data, rev, lastExport }: State): View => ({
  data: audit(data),
  rev,
  lastExport,
});
export async function read(): Promise<View | null> {
  const s = await (await getDB()).get("family", 1);
  return s ? view(s) : null;
}
let unlocked = "",
  expires = 0;
export function locked() {
  return !unlocked || Date.now() >= expires;
}
export function lock() {
  unlocked = "";
  expires = 0;
}
export function touch() {
  if (!locked()) expires = Date.now() + 120000;
}
function authorized(s: State) {
  return !locked() && unlocked === s.auth.pin.hash;
}
function guard(s: State) {
  check(authorized(s), "家长模式已锁定，请重新进入");
}
async function transaction<T>(change: (s: State | undefined) => [State, T]) {
  const tx = (await getDB()).transaction("family", "readwrite");
  try {
    const old: State | undefined = await tx.store.get(1);
    const [next, result] = change(old);
    await tx.store.put(next, 1);
    await tx.done;
    return result;
  } catch (err) {
    try {
      tx.abort();
    } catch {}
    await tx.done.catch(() => {});
    throw err;
  }
}
async function secret(value: string, salt = uid()): Promise<Secret> {
  check(crypto.subtle, "请通过 HTTPS 或 localhost 访问以使用本机 PIN");
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const raw = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: bytes.encode(salt),
      hash: "SHA-256",
      iterations: 310000,
    },
    key,
    256,
  );
  return { salt, hash: Array.from(new Uint8Array(raw)).join("-") };
}
function pinCheck(pin: string) {
  check(/^\d{6}$/.test(pin), "请输入 6 位数字 PIN");
}
export function recoveryCode() {
  return uid().toUpperCase().match(/.{4}/g)!.join("-");
}
export async function setup(
  name: string,
  avatar: number,
  samples: boolean,
  pin: string,
  code: string,
) {
  pinCheck(pin);
  check(/^[A-F0-9]{4}(-[A-F0-9]{4}){7}$/.test(code));
  const auth = {
    pin: await secret(pin),
    recovery: await secret(code.replaceAll("-", "")),
    failures: 0,
    until: 0,
  };
  const s = { auth, data: initial(name, avatar, samples), rev: uid() };
  return transaction((old) => {
    check(!old, "已完成设置，请刷新");
    return [s, view(s)];
  });
}
function allowed(a: Auth) {
  check(
    Date.now() >= a.until,
    "尝试过多，请在 " + Math.ceil((a.until - Date.now()) / 1000) + " 秒后重试",
  );
}
export async function verify(value: string, newPin?: string) {
  const reset = newPin !== undefined;
  if (reset) pinCheck(newPin);
  const field = reset ? "recovery" : "pin";
  const old: State = await (await getDB()).get("family", 1);
  allowed(old.auth);
  const derived = await secret(
    reset ? value.toUpperCase().replace(/[-\s]/g, "") : value,
    old.auth[field].salt,
  );
  const next = reset ? await secret(newPin) : null;
  const hash = await transaction<string>((s) => {
    check(s && s.auth.pin.hash === old.auth.pin.hash, "凭据已更新，请重试");
    const a = s.auth;
    allowed(a);
    if (derived.hash !== a[field].hash) {
      if (++a.failures >= 5) {
        a.until = Date.now() + 30000;
        a.failures = 0;
      }
      return [s, ""];
    }
    a.failures = a.until = 0;
    if (next) {
      a.pin = next;
      s.rev = uid();
    }
    return [s, a.pin.hash];
  });
  check(hash, reset ? "恢复码不正确" : "PIN 不正确");
  unlocked = hash;
  expires = Date.now() + 120000;
}
type Command =
  | Action
  | { op: "restore"; text: string }
  | { op: "changePin"; pin: string }
  | { op: "exported" };
export async function save(rev: string, command: Command, today = day()) {
  const next =
    command.op === "changePin"
      ? (pinCheck(command.pin), await secret(command.pin))
      : null;
  const result = await transaction<View>((s) => {
    check(s && s.rev === rev, "内容已在其他窗口更新，请核对后重试");
    s.data = audit(s.data);
    if (command.op === "restore") {
      guard(s);
      s.data = parseBackup(command.text).data;
      delete s.lastExport;
    } else if (command.op === "changePin") {
      guard(s);
      s.auth.pin = next!;
    } else if (command.op === "exported") {
      guard(s);
      s.lastExport = Date.now();
    } else {
      check(today === day(), "日期已变化，请重新操作");
      s.data = apply(s.data, command, authorized(s));
    }
    s.rev = uid();
    return [s, view(s)];
  });
  if (next || command.op === "restore") lock();
  return result;
}
export async function exportFile(rev: string) {
  const s: State = await (await getDB()).get("family", 1);
  guard(s);
  check(s.rev === rev, "数据已更新，请重试");
  return JSON.stringify(backup(s.data));
}
