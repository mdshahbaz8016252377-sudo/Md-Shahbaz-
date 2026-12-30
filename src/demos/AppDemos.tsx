import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Circle,
  Flame,
  ListTodo,
  Pin,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  Wallet,
} from "lucide-react";
import { formatINR } from "../lib/format";
import { DemoCredit } from "./DemoCredit";

interface AppDemoRunnerProps {
  demoKey: string;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`stl_demo_app_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, val: T): void {
  try {
    window.localStorage.setItem(`stl_demo_app_${key}`, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

// ── 1. TASK & SPRINT TRACKER APP ─────────────────────────────────────────────
interface DemoTask {
  id: string;
  title: string;
  priority: "HIGH" | "MED" | "LOW";
  done: boolean;
}

const DEFAULT_TASKS: DemoTask[] = [
  { id: "t1", title: "Review homepage mobile spacing", priority: "HIGH", done: false },
  { id: "t2", title: "Confirm bilingual EN/HI copy", priority: "MED", done: true },
  { id: "t3", title: "Prepare client feedback notes", priority: "LOW", done: false },
];

function TasksApp() {
  const [tab, setTab] = useState<"all" | "active" | "stats">("all");
  const [tasks, setTasks] = useState<DemoTask[]>(() => loadJson("tasks", DEFAULT_TASKS));
  const [text, setText] = useState("");
  const [priority, setPriority] = useState<DemoTask["priority"]>("MED");

  useEffect(() => saveJson("tasks", tasks), [tasks]);

  const add = () => {
    if (!text.trim()) return;
    setTasks((prev) => [{ id: String(Date.now()), title: text.trim(), priority, done: false }, ...prev]);
    setText("");
  };

  const doneCount = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const visible = tab === "active" ? tasks.filter((t) => !t.done) : tasks;
  const badgeColor = (p: DemoTask["priority"]) =>
    p === "HIGH"
      ? "bg-rose-100 text-rose-700"
      : p === "MED"
        ? "bg-amber-100 text-amber-700"
        : "bg-sky-100 text-sky-700";

  return (
    <div className="flex min-h-[520px] flex-col justify-between bg-slate-50 text-slate-900">
      <div>
        <div className="flex items-center justify-between px-4 py-4 text-white" style={{ background: "linear-gradient(135deg, #0284C7 0%, #0EA5E9 100%)" }}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-sky-100">Concept Demo App</p>
            <h2 className="font-display text-lg font-extrabold">Sprint Tasks</h2>
          </div>
          {/* Circular completion ring */}
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-white/20 font-mono text-xs font-extrabold">
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90 h-full w-full">
              <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="3" />
              <circle cx="18" cy="18" r="15" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeDasharray={`${pct * 0.94} 100`} strokeLinecap="round" />
            </svg>
            <span>{pct}%</span>
          </div>
        </div>

        <div className="space-y-3 p-4">
          {tab !== "stats" ? (
            <>
              <div className="flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New task..." className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400" />
                <select value={priority} onChange={(e) => setPriority(e.target.value as DemoTask["priority"])} className="rounded-xl border border-slate-300 bg-white px-2 text-xs text-slate-800">
                  <option value="HIGH">High</option>
                  <option value="MED">Med</option>
                  <option value="LOW">Low</option>
                </select>
                <button type="button" onClick={add} className="cursor-pointer rounded-xl bg-sky-600 p-2 text-white shadow" aria-label="Add task"><Plus className="h-4 w-4" /></button>
              </div>
              <div className="space-y-2">
                {visible.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-sm">
                    <button type="button" onClick={() => setTasks((p) => p.map((x) => x.id === t.id ? { ...x, done: !x.done } : x))} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
                      {t.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="h-4 w-4 shrink-0 text-sky-400" />}
                      <span className={t.done ? "line-through text-slate-400" : "font-medium text-slate-800"}>{t.title}</span>
                    </button>
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${badgeColor(t.priority)}`}>{t.priority}</span>
                    <button type="button" onClick={() => setTasks((p) => p.filter((x) => x.id !== t.id))} className="cursor-pointer text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-sm">
              <p className="font-semibold text-slate-500">Completion Rate</p>
              <p className="font-mono text-4xl font-extrabold text-sky-600">{pct}%</p>
              <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-sky-500" style={{ width: `${pct}%` }} /></div>
              <p className="text-slate-600">{doneCount} of {tasks.length} tasks completed</p>
              <button type="button" onClick={() => setTasks(DEFAULT_TASKS)} className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700">
                <RotateCcw className="h-3 w-3" /> Reset Sample Tasks
              </button>
            </div>
          )}
        </div>
      </div>

      <nav className="grid grid-cols-3 border-t border-slate-200 bg-white text-[11px] font-semibold">
        <button type="button" onClick={() => setTab("all")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "all" ? "text-sky-600" : "text-slate-400"}`}><ListTodo className="h-4 w-4" />All</button>
        <button type="button" onClick={() => setTab("active")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "active" ? "text-sky-600" : "text-slate-400"}`}><Circle className="h-4 w-4" />Active</button>
        <button type="button" onClick={() => setTab("stats")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "stats" ? "text-sky-600" : "text-slate-400"}`}><BarChart3 className="h-4 w-4" />Stats</button>
      </nav>
    </div>
  );
}

// ── 2. INR EXPENSE & BUDGET WALLET ───────────────────────────────────────────
interface DemoExpense {
  id: string;
  label: string;
  cat: string;
  amount: number;
  kind: "EXPENSE" | "INCOME";
}

const DEFAULT_EXPENSES: DemoExpense[] = [
  { id: "x1", label: "Sample Client Retainer", cat: "Income", amount: 25000, kind: "INCOME" },
  { id: "x2", label: "Cloud Hosting (Demo)", cat: "Infra", amount: 1800, kind: "EXPENSE" },
  { id: "x3", label: "Design Assets (Demo)", cat: "Tools", amount: 1200, kind: "EXPENSE" },
];

function ExpensesApp() {
  const [tab, setTab] = useState<"ledger" | "add" | "summary">("ledger");
  const [entries, setEntries] = useState<DemoExpense[]>(() => loadJson("expenses", DEFAULT_EXPENSES));
  const [budget, setBudget] = useState(15000);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState("Tools");
  const [kind, setKind] = useState<"EXPENSE" | "INCOME">("EXPENSE");

  useEffect(() => saveJson("expenses", entries), [entries]);

  const totalIn = entries.filter((e) => e.kind === "INCOME").reduce((s, e) => s + e.amount, 0);
  const totalOut = entries.filter((e) => e.kind === "EXPENSE").reduce((s, e) => s + e.amount, 0);

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of entries.filter((x) => x.kind === "EXPENSE")) {
      map[e.cat] = (map[e.cat] || 0) + e.amount;
    }
    return Object.entries(map);
  }, [entries]);

  const submitEntry = () => {
    const amt = Math.max(0, Number(amount) || 0);
    if (!label.trim() || amt <= 0) return;
    setEntries((prev) => [{ id: String(Date.now()), label: label.trim(), cat, amount: amt, kind }, ...prev]);
    setLabel("");
    setAmount("");
    setTab("ledger");
  };

  return (
    <div className="flex min-h-[520px] flex-col justify-between bg-slate-50 text-slate-900">
      <div>
        <div className="p-4 text-white" style={{ background: "linear-gradient(135deg, #059669 0%, #10B981 100%)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">INR Wallet · Demo</p>
          <p className="font-mono mt-1 text-3xl font-extrabold">{formatINR(totalIn - totalOut)}</p>
          <div className="mt-3 flex gap-3 text-[11px] font-mono font-bold">
            <span className="rounded-lg bg-white/20 px-2.5 py-1">+ {formatINR(totalIn)}</span>
            <span className="rounded-lg bg-black/20 px-2.5 py-1">- {formatINR(totalOut)}</span>
          </div>
          {/* Mini activity bar chart */}
          <div className="mt-3 flex h-10 items-end gap-1.5">
            {[40, 68, 52, 85, 62, 95, 72].map((h, i) => (
              <div key={i} className="flex-1 rounded-t bg-white/35" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>

        <div className="space-y-3 p-4">
          {tab === "ledger" && (
            <div className="space-y-2">
              {entries.map((e) => (
                <div key={e.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-sm">
                  <div>
                    <p className="font-bold text-slate-800">{e.label}</p>
                    <p className="text-[10px] text-slate-500">{e.cat}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-extrabold ${e.kind === "INCOME" ? "text-emerald-600" : "text-rose-600"}`}>
                      {e.kind === "INCOME" ? "+" : "-"}{formatINR(e.amount)}
                    </span>
                    <button type="button" onClick={() => setEntries((p) => p.filter((x) => x.id !== e.id))} className="cursor-pointer text-slate-400 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "add" && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setKind("EXPENSE")} className={`cursor-pointer rounded-lg py-2 font-bold ${kind === "EXPENSE" ? "bg-rose-500 text-white" : "border border-slate-200 text-slate-600"}`}>Expense</button>
                <button type="button" onClick={() => setKind("INCOME")} className={`cursor-pointer rounded-lg py-2 font-bold ${kind === "INCOME" ? "bg-emerald-500 text-white" : "border border-slate-200 text-slate-600"}`}>Income</button>
              </div>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900" />
              <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (INR)" className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900" />
              <select value={cat} onChange={(e) => setCat(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900">
                <option>Tools</option>
                <option>Infra</option>
                <option>Food</option>
                <option>Travel</option>
                <option>Income</option>
              </select>
              <button type="button" onClick={submitEntry} className="w-full cursor-pointer rounded-lg bg-emerald-600 py-2 font-bold text-white shadow">Save Entry</button>
            </div>
          )}

          {tab === "summary" && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
              <label className="block">
                <span className="text-slate-600">Monthly Expense Cap: <strong className="font-mono text-slate-900">{formatINR(budget)}</strong></span>
                <input type="range" min={5000} max={50000} step={1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-2 w-full" />
              </label>
              <div className="space-y-2.5">
                {byCategory.map(([k, v]) => (
                  <div key={k} className="space-y-1">
                    <div className="flex justify-between font-semibold"><span>{k}</span><span className="font-mono">{formatINR(v)}</span></div>
                    <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((v / Math.max(totalOut, 1)) * 100))}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <nav className="grid grid-cols-3 border-t border-slate-200 bg-white text-[11px] font-semibold">
        <button type="button" onClick={() => setTab("ledger")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "ledger" ? "text-emerald-600" : "text-slate-400"}`}><Wallet className="h-4 w-4" />Ledger</button>
        <button type="button" onClick={() => setTab("add")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "add" ? "text-emerald-600" : "text-slate-400"}`}><Plus className="h-4 w-4" />Add</button>
        <button type="button" onClick={() => setTab("summary")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "summary" ? "text-emerald-600" : "text-slate-400"}`}><BarChart3 className="h-4 w-4" />Budget</button>
      </nav>
    </div>
  );
}

// ── 3. DAILY HABIT STREAK COMPANION ──────────────────────────────────────────
interface DemoHabit {
  id: string;
  name: string;
  days: boolean[];
}

const DEFAULT_HABITS: DemoHabit[] = [
  { id: "h1", name: "Deep coding block (60m)", days: [true, true, true, false, true, true, false] },
  { id: "h2", name: "Walk / stretch break", days: [true, false, true, true, true, false, false] },
  { id: "h3", name: "Read docs / learning", days: [false, true, true, true, false, true, false] },
];

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

function HabitsApp() {
  const [habits, setHabits] = useState<DemoHabit[]>(() => loadJson("habits", DEFAULT_HABITS));
  const [newName, setNewName] = useState("");
  useEffect(() => saveJson("habits", habits), [habits]);

  const toggleDay = (id: string, dayIdx: number) => {
    setHabits((prev) =>
      prev.map((h) => h.id === id ? { ...h, days: h.days.map((d, i) => i === dayIdx ? !d : d) } : h)
    );
  };

  const addHabit = () => {
    if (!newName.trim()) return;
    setHabits((prev) => [...prev, { id: String(Date.now()), name: newName.trim(), days: Array(7).fill(false) }]);
    setNewName("");
  };

  const totalChecked = habits.reduce((s, h) => s + h.days.filter(Boolean).length, 0);
  const totalSlots = habits.length * 7;

  return (
    <div className="min-h-[520px] bg-violet-50/60 text-slate-900">
      <div className="flex items-center justify-between px-4 py-4 text-white" style={{ background: "linear-gradient(135deg, #7C3AED 0%, #A855F7 100%)" }}>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-100">Concept Demo App</p>
          <h2 className="font-display text-lg font-extrabold">7-Day Habit Grid</h2>
        </div>
        <div className="rounded-xl bg-white/20 px-3 py-1.5 text-center font-mono">
          <p className="text-[9px] text-violet-100">WEEK</p>
          <p className="text-sm font-extrabold">{totalChecked}/{totalSlots}</p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex gap-2">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add habit..." className="min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs text-slate-900" />
          <button type="button" onClick={addHabit} className="cursor-pointer rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow">Add</button>
        </div>
        <div className="space-y-3">
          {habits.map((h) => {
            const streak = h.days.filter(Boolean).length;
            return (
              <div key={h.id} className="rounded-2xl border border-violet-200 bg-white p-3.5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">{h.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-700"><Flame className="h-3 w-3" />{streak}/7</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {DAY_LABELS.map((dl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleDay(h.id, idx)}
                      className={`cursor-pointer rounded-lg py-2 text-[10px] font-extrabold transition-all ${
                        h.days[idx]
                          ? "bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-sm"
                          : "bg-slate-100 text-slate-500 hover:bg-violet-100"
                      }`}
                    >
                      {dl}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── 4. PINNED NOTES & TAGS APP ───────────────────────────────────────────────
interface DemoNote {
  id: string;
  title: string;
  body: string;
  tag: string;
  pinned: boolean;
}

const DEFAULT_NOTES: DemoNote[] = [
  { id: "n1", title: "Release Checklist", body: "Verify responsive viewports, bilingual text, and backup export.", tag: "Work", pinned: true },
  { id: "n2", title: "Color Palette Idea", body: "Crisp light canvas with vibrant amber, sky & emerald accents.", tag: "Design", pinned: false },
];

function NotesApp() {
  const [notes, setNotes] = useState<DemoNote[]>(() => loadJson("notes", DEFAULT_NOTES));
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState("Work");

  useEffect(() => saveJson("notes", notes), [notes]);

  const add = () => {
    if (!title.trim() && !body.trim()) return;
    setNotes((prev) => [{ id: String(Date.now()), title: title.trim() || "Untitled Note", body: body.trim(), tag, pinned: false }, ...prev]);
    setTitle("");
    setBody("");
  };

  const filtered = [...notes]
    .filter((n) => `${n.title} ${n.body} ${n.tag}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const cardBg = (t: string) =>
    t === "Design"
      ? "border-sky-200 bg-sky-50"
      : t === "Idea"
        ? "border-rose-200 bg-rose-50"
        : "border-amber-200 bg-amber-50";

  return (
    <div className="min-h-[520px] bg-amber-50/40 text-slate-900">
      <div className="flex items-center justify-between px-4 py-4 text-white" style={{ background: "linear-gradient(135deg, #D97706 0%, #F59E0B 100%)" }}>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-100">Concept Demo App</p>
          <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-1.5"><StickyNote className="h-4 w-4" /> Quick Notes</h2>
        </div>
        <span className="rounded-lg bg-white/25 px-2.5 py-1 font-mono text-xs font-bold">{notes.length} notes</span>
      </div>

      <div className="space-y-3 p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes or tags..." className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs text-slate-900" />
        <div className="space-y-2 rounded-2xl border border-amber-200 bg-white p-3 shadow-sm">
          <div className="flex gap-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note title" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900" />
            <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-800"><option>Work</option><option>Design</option><option>Idea</option></select>
          </div>
          <textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write note..." className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900" />
          <button type="button" onClick={add} className="cursor-pointer rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-sm">Save Note</button>
        </div>
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div key={n.id} className={`rounded-2xl border p-3.5 text-xs shadow-sm ${cardBg(n.tag)}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-slate-900">{n.title} <span className="ml-1 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">#{n.tag}</span></p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setNotes((p) => p.map((x) => x.id === n.id ? { ...x, pinned: !x.pinned } : x))} className={`cursor-pointer ${n.pinned ? "text-amber-600" : "text-slate-400"}`}><Pin className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => setNotes((p) => p.filter((x) => x.id !== n.id))} className="cursor-pointer text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
              <p className="mt-1.5 text-slate-700 leading-relaxed">{n.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 5. INDIA GST & LOAN EMI TOOLBOX ──────────────────────────────────────────
function GstCalcApp() {
  const [tab, setTab] = useState<"gst" | "emi" | "unit">("gst");
  const [amount, setAmount] = useState(10000);
  const [gstRate, setGstRate] = useState(18);
  const [inclusive, setInclusive] = useState(false);

  const [loan, setLoan] = useState(500000);
  const [rate, setRate] = useState(9.5);
  const [months, setMonths] = useState(36);

  const [km, setKm] = useState(10);

  const baseAmt = inclusive ? Math.round((amount * 100) / (100 + gstRate)) : amount;
  const gstAmt = inclusive ? amount - baseAmt : Math.round((amount * gstRate) / 100);
  const totalGst = baseAmt + gstAmt;
  const baseShare = totalGst > 0 ? Math.round((baseAmt / totalGst) * 100) : 100;

  const r = rate / 12 / 100;
  const emi = r > 0 ? Math.round((loan * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)) : Math.round(loan / Math.max(months, 1));

  return (
    <div className="flex min-h-[520px] flex-col justify-between bg-slate-50 text-slate-900">
      <div>
        <div className="flex items-center justify-between px-4 py-4 text-white" style={{ background: "linear-gradient(135deg, #2563EB 0%, #4F46E5 100%)" }}>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-100">Concept Demo Utility</p>
            <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-1.5"><Calculator className="h-4 w-4" /> INR Toolbox</h2>
          </div>
          <span className="rounded-lg bg-white/20 px-2.5 py-1 font-mono text-xs font-bold">{gstRate}% GST</span>
        </div>

        <div className="p-4">
          {tab === "gst" && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
              <label className="block">
                <span className="font-semibold text-slate-600">Amount (INR)</span>
                <input type="number" value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm font-bold text-slate-900" />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[5, 12, 18, 28].map((slab) => (
                  <button key={slab} type="button" onClick={() => setGstRate(slab)} className={`cursor-pointer rounded-lg px-3.5 py-1.5 font-mono font-bold ${gstRate === slab ? "bg-blue-600 text-white shadow" : "border border-slate-200 bg-slate-50 text-slate-700"}`}>{slab}%</button>
                ))}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input type="checkbox" checked={inclusive} onChange={(e) => setInclusive(e.target.checked)} />
                Tax already included in amount
              </label>

              {/* Visual Base vs GST split bar */}
              <div className="space-y-1">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="bg-blue-600" style={{ width: `${baseShare}%` }} />
                  <div className="bg-cyan-400" style={{ width: `${100 - baseShare}%` }} />
                </div>
                <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                  <span>Base {baseShare}%</span>
                  <span>GST {100 - baseShare}%</span>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-3 font-mono">
                <div className="flex justify-between text-slate-600"><span>Base Value</span><span>{formatINR(baseAmt)}</span></div>
                <div className="flex justify-between text-slate-600"><span>CGST ({gstRate / 2}%)</span><span>{formatINR(Math.round(gstAmt / 2))}</span></div>
                <div className="flex justify-between text-slate-600"><span>SGST ({gstRate / 2}%)</span><span>{formatINR(Math.round(gstAmt / 2))}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-blue-700"><span>Total</span><span>{formatINR(totalGst)}</span></div>
              </div>
            </div>
          )}

          {tab === "emi" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
              <label className="block"><span className="font-semibold text-slate-600">Principal (INR)</span><input type="number" value={loan} onChange={(e) => setLoan(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900" /></label>
              <label className="block"><span className="font-semibold text-slate-600">Rate % p.a.</span><input type="number" step="0.1" value={rate} onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900" /></label>
              <label className="block"><span className="font-semibold text-slate-600">Months</span><input type="number" value={months} onChange={(e) => setMonths(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900" /></label>
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 mt-2">
                <p className="text-blue-600 font-semibold">Monthly EMI</p>
                <p className="font-mono text-3xl font-extrabold text-blue-700">{formatINR(emi)}</p>
              </div>
            </div>
          )}

          {tab === "unit" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
              <label className="block"><span className="font-semibold text-slate-600">Kilometers</span><input type="number" value={km} onChange={(e) => setKm(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900" /></label>
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4">
                <p className="font-mono text-lg font-extrabold text-indigo-700">{(km * 0.621371).toFixed(2)} Miles</p>
                <p className="font-mono text-sm font-bold text-blue-600 mt-1">{(km * 1000).toLocaleString("en-IN")} Meters</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <nav className="grid grid-cols-3 border-t border-slate-200 bg-white text-[11px] font-bold">
        <button type="button" onClick={() => setTab("gst")} className={`cursor-pointer py-3 ${tab === "gst" ? "text-blue-600" : "text-slate-400"}`}>GST (INR)</button>
        <button type="button" onClick={() => setTab("emi")} className={`cursor-pointer py-3 ${tab === "emi" ? "text-blue-600" : "text-slate-400"}`}>EMI</button>
        <button type="button" onClick={() => setTab("unit")} className={`cursor-pointer py-3 ${tab === "unit" ? "text-blue-600" : "text-slate-400"}`}>Units</button>
      </nav>
    </div>
  );
}

// ── 6. BILINGUAL TECH FLASHCARDS APP ─────────────────────────────────────────
interface Flashcard {
  id: string;
  front: string;
  back: string;
  mastered: boolean;
}

const DEFAULT_CARDS: Flashcard[] = [
  { id: "fc1", front: "REST API", back: "Stateless HTTP interface connecting frontend and backend (REST एपीआई).", mastered: false },
  { id: "fc2", front: "RBAC", back: "Role-Based Access Control restricting Admin vs Client routes.", mastered: true },
  { id: "fc3", front: "scrypt", back: "Memory-hard password hashing algorithm built into Node.js.", mastered: false },
];

function FlashcardsApp() {
  const [cards, setCards] = useState<Flashcard[]>(() => loadJson("flashcards", DEFAULT_CARDS));
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [frontIn, setFrontIn] = useState("");
  const [backIn, setBackIn] = useState("");

  useEffect(() => saveJson("flashcards", cards), [cards]);

  const current = cards[idx] || cards[0];
  const masteredCount = cards.filter((c) => c.mastered).length;
  const pct = cards.length ? Math.round((masteredCount / cards.length) * 100) : 0;

  const addCard = () => {
    if (!frontIn.trim() || !backIn.trim()) return;
    setCards((p) => [...p, { id: String(Date.now()), front: frontIn.trim(), back: backIn.trim(), mastered: false }]);
    setFrontIn("");
    setBackIn("");
  };

  return (
    <div className="min-h-[520px] bg-pink-50/50 text-slate-900">
      <div className="flex items-center justify-between px-4 py-4 text-white" style={{ background: "linear-gradient(135deg, #DB2777 0%, #9333EA 100%)" }}>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-pink-100">Concept Demo App</p>
          <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4" /> Tech Flashcards</h2>
        </div>
        <span className="rounded-lg bg-white/25 px-2.5 py-1 font-mono text-xs font-bold">{masteredCount}/{cards.length}</span>
      </div>

      <div className="space-y-4 p-4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-pink-200/70">
          <div className="h-full bg-gradient-to-r from-pink-500 to-violet-600 transition-all" style={{ width: `${pct}%` }} />
        </div>

        {current && (
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[168px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl p-6 text-center text-white shadow-xl transition-transform active:scale-[0.98]"
            style={{
              background: flipped
                ? "linear-gradient(135deg, #059669 0%, #0D9488 100%)"
                : "linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)",
            }}
          >
            <p className="rounded-full bg-white/20 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              {flipped ? "Answer · Tap to flip" : "Term · Tap to reveal"}
            </p>
            <p className="mt-3 text-lg font-extrabold leading-snug">{flipped ? current.back : current.front}</p>
          </button>
        )}

        {current && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <button type="button" onClick={() => { setIdx((i) => (i - 1 + cards.length) % cards.length); setFlipped(false); }} className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-700">Prev</button>
            <button
              type="button"
              onClick={() => setCards((p) => p.map((c) => c.id === current.id ? { ...c, mastered: !c.mastered } : c))}
              className={`cursor-pointer rounded-xl px-4 py-2 font-bold shadow-sm ${current.mastered ? "bg-emerald-500 text-white" : "bg-pink-600 text-white"}`}
            >
              {current.mastered ? "Mastered ✓" : "Mark Mastered"}
            </button>
            <button type="button" onClick={() => { setIdx((i) => (i + 1) % cards.length); setFlipped(false); }} className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-700">Next</button>
          </div>
        )}

        <div className="space-y-2 rounded-2xl border border-pink-200 bg-white p-3 text-xs shadow-sm">
          <p className="font-bold text-slate-800">Add Custom Card</p>
          <input value={frontIn} onChange={(e) => setFrontIn(e.target.value)} placeholder="Front term" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900" />
          <input value={backIn} onChange={(e) => setBackIn(e.target.value)} placeholder="Back definition (EN/HI)" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900" />
          <button type="button" onClick={addCard} className="cursor-pointer rounded-lg bg-pink-600 px-3.5 py-1.5 font-bold text-white shadow-sm">Add Card</button>
        </div>
      </div>
    </div>
  );
}

export function AppDemoRunner({ demoKey }: AppDemoRunnerProps) {
  return (
    <div
      className="min-h-[560px] py-7 px-3 text-white"
      style={{ background: "linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #172554 100%)" }}
    >
      <div className="mx-auto max-w-[400px] overflow-hidden rounded-[30px] border-[6px] border-slate-800 bg-white shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between bg-slate-900 px-5 py-2 text-[10px] font-mono text-slate-200">
          <span>9:41</span>
          <span className="h-3 w-14 rounded-full bg-slate-800 border border-slate-700" aria-hidden="true" />
          <span className="text-emerald-300 font-bold">100%</span>
        </div>
        {demoKey === "tasks" && <TasksApp />}
        {demoKey === "expenses" && <ExpensesApp />}
        {demoKey === "habits" && <HabitsApp />}
        {demoKey === "notes" && <NotesApp />}
        {demoKey === "gstcalc" && <GstCalcApp />}
        {demoKey === "flashcards" && <FlashcardsApp />}
      </div>
      <footer className="mx-auto mt-5 max-w-[400px] space-y-2 border-t border-white/15 pt-3.5 text-center">
        <p className="text-[11px] text-slate-300">
          Interactive app data persists locally in your browser via localStorage.
        </p>
        <DemoCredit tone="dark" compact />
      </footer>
    </div>
  );
}
