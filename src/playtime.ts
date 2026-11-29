/** Tracks real time spent with the started game visible and online. */
export const PLAYTIME_KEY = "fufu-foreground-play-v1";
export const ACTIVE_PLAYTIME_KEY = "fufu-active-play-v1";
const IDLE_LIMIT = 30_000;
const STEP = 2000;
const MAX_GAP = 15000;

interface ClockRecord {
  milliseconds: number;
  through: number;
  epoch: string;
}
export function readClock(raw: string | null, now = Date.now()): ClockRecord {
  try {
    const record = JSON.parse(raw ?? "null") as ClockRecord | null;
    if (record && typeof record.epoch === "string") {
      const sane = (n: number, limit = now) => Number.isSafeInteger(n) && n >= 0 && n <= limit;
      return { milliseconds: sane(record.milliseconds) ? record.milliseconds : 0,
        through: sane(record.through, now + STEP) ? record.through : 0, epoch: record.epoch };
    }
  } catch { /* Missing or damaged clock starts at zero. */ }
  return { milliseconds: 0, through: 0, epoch: "" };
}

export function addForegroundTime(record: ClockRecord, from: number, until: number, maxGap = MAX_GAP): ClockRecord {
  if (until <= from || until - from > maxGap) return record;
  const duration = until - Math.max(from, record.through);
  return duration > 0 ? { ...record, milliseconds: record.milliseconds + duration, through: until } : record;
}

export class ForegroundPlayClock {
  private storage: Storage | null = null;
  private record: ClockRecord;
  private started = false;
  private lastInput = 0;
  private readonly key: string;
  private readonly mode: "foreground" | "active";
  private away = false;
  private previous = 0;
  private timer?: ReturnType<typeof setInterval>;
  private pending?: AbortController;
  private release?: () => void;

  private readonly onChange: () => void;
  private readonly onSharedReset: () => void;

  constructor(onChange: () => void = () => {}, onSharedReset: () => void = () => {}, mode: "foreground" | "active" = "foreground") {
    this.mode = mode;
    this.key = mode === "active" ? ACTIVE_PLAYTIME_KEY : PLAYTIME_KEY;
    this.onChange = onChange;
    this.onSharedReset = onSharedReset;
    try { this.storage = window.localStorage; } catch { /* Play in memory. */ }
    this.record = this.read();
    if (mode === "active") {
      for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "click"]) {
        window.addEventListener(type, () => this.noteInput(), { capture: true, passive: true });
      }
      window.addEventListener("focus", () => this.sync());
      window.addEventListener("blur", () => this.stopSampling());
    }
    document.addEventListener("visibilitychange", () => this.sync());
    window.addEventListener("offline", () => this.sync());
    window.addEventListener("online", () => this.sync());
    window.addEventListener("pagehide", () => { this.away = true; this.sync(); });
    window.addEventListener("pageshow", () => { this.away = false; this.sync(); });
    window.addEventListener("storage", e => {
      if (e.key !== this.key && e.key !== null) return;
      const next = this.read();
      if (next.epoch !== this.record.epoch) {
        this.acceptReset(next);
        return;
      }
      this.record = next;
      this.onChange();
    });
  }
  get seconds() { return Math.floor(this.record.milliseconds / 1000); }
  get status() {
    if (!this.started) return "等待开始";
    if (this.away || document.hidden || !document.hasFocus()) return "窗口未聚焦";
    return this.idle ? "已暂停 · 30 秒无操作" : "计时中";
  }
  private get idle() { return this.mode === "active" && this.now() >= this.lastInput + IDLE_LIMIT; }
  private noteInput() {
    if (!this.started || this.away || document.hidden || !document.hasFocus()) return;
    if (this.idle) this.stopSampling();
    this.lastInput = this.now();
    if (this.timer === undefined && !this.pending) this.sync();
  }
  start() { this.started = true; this.lastInput = this.now(); this.sync(); }
  reset(started: boolean) {
    this.started = false;
    this.sync();
    this.write({ milliseconds: 0, through: 0, epoch: crypto.randomUUID?.() ?? String(Date.now()) });
    if (started) this.start();
  }
  private now() { return Math.floor(performance.timeOrigin + performance.now()); }
  private read(): ClockRecord {
    try { if (this.storage) return readClock(this.storage.getItem(this.key), this.now()); } catch { this.storage = null; }
    return this.record ?? readClock(null);
  }
  private write(next: ClockRecord) {
    this.record = next;
    try { this.storage?.setItem(this.key, JSON.stringify(next)); } catch { this.storage = null; }
  }
  private acceptReset(next: ClockRecord) {
    clearInterval(this.timer);
    this.timer = undefined;
    this.record = next;
    this.started = false;
    this.sync();
    this.onSharedReset();
  }
  private sample() {
    const now = this.now(), shared = this.read();
    // Another tab may have reset the game before its storage event gets delivered.
    if (shared.epoch !== this.record.epoch) { this.acceptReset(shared); return; }
    const until = this.mode === "active" ? Math.min(now, this.lastInput + IDLE_LIMIT) : now;
    const next = addForegroundTime(shared, this.previous, until, this.mode === "active" ? IDLE_LIMIT : MAX_GAP);
    this.previous = now;
    if (next !== shared) this.write(next);
    else this.record = shared;
    this.onChange();
  }
  private beginSampling() {
    this.record = this.read();
    this.previous = this.now();
    this.timer = setInterval(() => this.idle ? this.stopSampling() : this.sample(), STEP);
    if (this.mode === "active") this.onChange();
  }
  private stopSampling() {
    if (this.timer !== undefined) { clearInterval(this.timer); this.timer = undefined; this.sample(); }
    else if (this.mode === "active") this.onChange();
    this.pending?.abort();
    this.pending = undefined;
    this.release?.();
    this.release = undefined;
  }
  private sync() {
    const unavailable = this.mode === "active" ? !document.hasFocus() || this.idle : !navigator.onLine;
    if (!this.started || this.away || document.hidden || unavailable) {
      this.stopSampling();
      return;
    }
    if (this.timer !== undefined || this.pending) return;
    if (!navigator.locks) { this.beginSampling(); return; }
    // Two visible windows share one stopwatch. Queued tabs take over on hide or exit.
    const request = new AbortController();
    this.pending = request;
    void navigator.locks.request(this.key, { signal: request.signal }, async () => {
      if (request.signal.aborted) return;
      this.beginSampling();
      await new Promise<void>(done => { this.release = done; });
    }).catch(() => {
      if (request.signal.aborted) return;
      this.pending = undefined;
      this.beginSampling();
    });
  }
}
