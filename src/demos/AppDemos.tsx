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
  const visible = tab === "active" ? tasks.filter((t) => !t.done) : tasks;

  return (
    <div className="flex min-h-[520px] flex-col justify-between">
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#00D4FF]">Concept Demo App</p>
            <h2 className="font-display text-lg font-bold">Sprint Tasks</h2>
          </div>
          <span className="font-mono text-xs text-[#98A0B8]">{doneCount}/{tasks.length} done</span>
        </div>

        {tab !== "stats" ? (
          <>
            <div className="flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New task..." className="flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-[#F4F6FB]" />
              <select value={priority} onChange={(e) => setPriority(e.target.value as DemoTask["priority"])} className="rounded-lg border border-white/15 bg-[#0C0E18] px-2 text-xs">
                <option value="HIGH">High</option>
                <option value="MED">Med</option>
                <option value="LOW">Low</option>
              </select>
              <button type="button" onClick={add} className="cursor-pointer rounded-lg bg-[#00D4FF] p-2 text-[#05050A]" aria-label="Add task"><Plus className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2">
              {visible.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0C0E18] px-3 py-2.5 text-xs">
                  <button type="button" onClick={() => setTasks((p) => p.map((x) => x.id === t.id ? { ...x, done: !x.done } : x))} className="flex flex-1 cursor-pointer items-center gap-2 text-left">
                    {t.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="h-4 w-4 shrink-0 text-[#98A0B8]" />}
                    <span className={t.done ? "line-through text-[#98A0B8]" : "text-[#F4F6FB]"}>{t.title}</span>
                  </button>
                  <span className="font-mono text-[10px] text-[#98A0B8]">{t.priority}</span>
                  <button type="button" onClick={() => setTasks((p) => p.filter((x) => x.id !== t.id))} className="cursor-pointer text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0C0E18] p-5 text-xs">
            <p className="text-[#98A0B8]">Completion Rate</p>
            <p className="font-mono text-3xl font-bold text-[#00D4FF]">{tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0}%</p>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[#00D4FF]" style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }} /></div>
            <button type="button" onClick={() => setTasks(DEFAULT_TASKS)} className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5">
              <RotateCcw className="h-3 w-3" /> Reset Sample Tasks
            </button>
          </div>
        )}
      </div>

      <nav className="grid grid-cols-3 border-t border-white/10 bg-[#0C0E18] text-[11px]">
        <button type="button" onClick={() => setTab("all")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "all" ? "text-[#00D4FF]" : "text-[#98A0B8]"}`}><ListTodo className="h-4 w-4" />All</button>
        <button type="button" onClick={() => setTab("active")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "active" ? "text-[#00D4FF]" : "text-[#98A0B8]"}`}><Circle className="h-4 w-4" />Active</button>
        <button type="button" onClick={() => setTab("stats")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "stats" ? "text-[#00D4FF]" : "text-[#98A0B8]"}`}><BarChart3 className="h-4 w-4" />Stats</button>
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
    <div className="flex min-h-[520px] flex-col justify-between">
      <div className="space-y-4 p-4">
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
          <p className="text-[10px] uppercase tracking-wider text-emerald-300">Sample Balance (INR)</p>
          <p className="font-mono mt-1 text-2xl font-bold text-[#F4F6FB]">{formatINR(totalIn - totalOut)}</p>
          <div className="mt-2 flex gap-4 text-[11px] font-mono">
            <span className="text-emerald-300">+ {formatINR(totalIn)}</span>
            <span className="text-rose-300">- {formatINR(totalOut)}</span>
          </div>
        </div>

        {tab === "ledger" && (
          <div className="space-y-2">
            {entries.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0C0E18] px-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-[#F4F6FB]">{e.label}</p>
                  <p className="text-[10px] text-[#98A0B8]">{e.cat}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-mono font-bold ${e.kind === "INCOME" ? "text-emerald-400" : "text-rose-300"}`}>
                    {e.kind === "INCOME" ? "+" : "-"}{formatINR(e.amount)}
                  </span>
                  <button type="button" onClick={() => setEntries((p) => p.filter((x) => x.id !== e.id))} className="cursor-pointer text-[#98A0B8] hover:text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "add" && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setKind("EXPENSE")} className={`cursor-pointer rounded-lg py-2 font-semibold ${kind === "EXPENSE" ? "bg-rose-500/30 text-rose-200 border border-rose-400/50" : "border border-white/10 text-[#98A0B8]"}`}>Expense</button>
              <button type="button" onClick={() => setKind("INCOME")} className={`cursor-pointer rounded-lg py-2 font-semibold ${kind === "INCOME" ? "bg-emerald-500/30 text-emerald-200 border border-emerald-400/50" : "border border-white/10 text-[#98A0B8]"}`}>Income</button>
            </div>
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-[#F4F6FB]" />
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (INR)" className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-[#F4F6FB]" />
            <select value={cat} onChange={(e) => setCat(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs">
              <option>Tools</option>
              <option>Infra</option>
              <option>Food</option>
              <option>Travel</option>
              <option>Income</option>
            </select>
            <button type="button" onClick={submitEntry} className="w-full cursor-pointer rounded-lg bg-[#10B981] py-2 font-semibold text-[#05050A]">Save Entry</button>
          </div>
        )}

        {tab === "summary" && (
          <div className="space-y-4 rounded-xl border border-white/10 bg-[#0C0E18] p-4 text-xs">
            <label className="block">
              <span className="text-[#98A0B8]">Monthly Expense Cap: <strong className="font-mono text-[#F4F6FB]">{formatINR(budget)}</strong></span>
              <input type="range" min={5000} max={50000} step={1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-2 w-full" />
            </label>
            <div className="space-y-2">
              {byCategory.map(([k, v]) => (
                <div key={k} className="space-y-1">
                  <div className="flex justify-between"><span>{k}</span><span className="font-mono">{formatINR(v)}</span></div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-[#10B981]" style={{ width: `${Math.min(100, Math.round((v / Math.max(totalOut, 1)) * 100))}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <nav className="grid grid-cols-3 border-t border-white/10 bg-[#0C0E18] text-[11px]">
        <button type="button" onClick={() => setTab("ledger")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "ledger" ? "text-[#10B981]" : "text-[#98A0B8]"}`}><Wallet className="h-4 w-4" />Ledger</button>
        <button type="button" onClick={() => setTab("add")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "add" ? "text-[#10B981]" : "text-[#98A0B8]"}`}><Plus className="h-4 w-4" />Add</button>
        <button type="button" onClick={() => setTab("summary")} className={`flex cursor-pointer flex-col items-center gap-1 py-2.5 ${tab === "summary" ? "text-[#10B981]" : "text-[#98A0B8]"}`}><BarChart3 className="h-4 w-4" />Budget</button>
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

  return (
    <div className="space-y-4 p-4">
      <div>
        <p className="text-[10px] uppercase tracking-wider text-[#C4B5FD]">Concept Demo App</p>
        <h2 className="font-display text-lg font-bold">7-Day Habit Grid</h2>
      </div>
      <div className="flex gap-2">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add habit..." className="flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-[#F4F6FB]" />
        <button type="button" onClick={addHabit} className="cursor-pointer rounded-lg bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white">Add</button>
      </div>
      <div className="space-y-3">
        {habits.map((h) => {
          const streak = h.days.filter(Boolean).length;
          return (
            <div key={h.id} className="rounded-xl border border-white/10 bg-[#0C0E18] p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F4F6FB]">{h.name}</span>
                <span className="inline-flex items-center gap-1 font-mono text-amber-300"><Flame className="h-3.5 w-3.5" />{streak}/7</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_LABELS.map((dl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleDay(h.id, idx)}
                    className={`cursor-pointer rounded-lg py-2 text-[10px] font-bold transition-colors ${h.days[idx] ? "bg-[#8B5CF6] text-white" : "bg-white/5 text-[#98A0B8]"}`}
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
  { id: "n2", title: "Color Palette Idea", body: "Obsidian dark canvas with electric cyan & subtle violet accents.", tag: "Design", pinned: false },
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

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-amber-300">Concept Demo App</p>
          <h2 className="font-display text-lg font-bold inline-flex items-center gap-1.5"><StickyNote className="h-4 w-4 text-amber-300" /> Quick Notes</h2>
        </div>
        <span className="font-mono text-xs text-[#98A0B8]">{notes.length} notes</span>
      </div>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes or tags..." className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-[#F4F6FB]" />
      <div className="space-y-2 rounded-xl border border-white/10 bg-[#0C0E18] p-3">
        <div className="flex gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Note title" className="flex-1 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs text-[#F4F6FB]" />
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="rounded-lg border border-white/15 bg-[#05050A] px-2 text-xs"><option>Work</option><option>Design</option><option>Idea</option></select>
        </div>
        <textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write note..." className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs text-[#F4F6FB]" />
        <button type="button" onClick={add} className="cursor-pointer rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-semibold text-[#05050A]">Save Note</button>
      </div>
      <div className="space-y-2.5">
        {filtered.map((n) => (
          <div key={n.id} className={`rounded-xl border p-3.5 text-xs ${n.pinned ? "border-amber-400/40 bg-amber-500/5" : "border-white/10 bg-[#0C0E18]"}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-[#F4F6FB]">{n.title} <span className="ml-1 text-[10px] font-normal text-[#98A0B8]">#{n.tag}</span></p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setNotes((p) => p.map((x) => x.id === n.id ? { ...x, pinned: !x.pinned } : x))} className={`cursor-pointer ${n.pinned ? "text-amber-300" : "text-[#98A0B8]"}`}><Pin className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => setNotes((p) => p.filter((x) => x.id !== n.id))} className="cursor-pointer text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <p className="mt-1.5 text-[#98A0B8]">{n.body}</p>
          </div>
        ))}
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

  const r = rate / 12 / 100;
  const emi = r > 0 ? Math.round((loan * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)) : Math.round(loan / Math.max(months, 1));

  return (
    <div className="flex min-h-[520px] flex-col justify-between">
      <div className="space-y-4 p-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[#38BDF8]">Concept Demo Utility</p>
          <h2 className="font-display text-lg font-bold inline-flex items-center gap-1.5"><Calculator className="h-4 w-4 text-[#38BDF8]" /> INR Toolbox</h2>
        </div>

        {tab === "gst" && (
          <div className="space-y-4 rounded-xl border border-white/10 bg-[#0C0E18] p-4 text-xs">
            <label className="block">
              <span className="text-[#98A0B8]">Amount (INR)</span>
              <input type="number" value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm text-[#F4F6FB]" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[5, 12, 18, 28].map((slab) => (
                <button key={slab} type="button" onClick={() => setGstRate(slab)} className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono font-semibold ${gstRate === slab ? "bg-[#38BDF8] text-[#05050A]" : "border border-white/15 text-[#98A0B8]"}`}>{slab}%</button>
              ))}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={inclusive} onChange={(e) => setInclusive(e.target.checked)} />
              Tax already included in amount
            </label>
            <div className="space-y-1.5 border-t border-white/10 pt-3 font-mono">
              <div className="flex justify-between text-[#98A0B8]"><span>Base Value</span><span>{formatINR(baseAmt)}</span></div>
              <div className="flex justify-between text-[#98A0B8]"><span>CGST ({gstRate / 2}%)</span><span>{formatINR(Math.round(gstAmt / 2))}</span></div>
              <div className="flex justify-between text-[#98A0B8]"><span>SGST ({gstRate / 2}%)</span><span>{formatINR(Math.round(gstAmt / 2))}</span></div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-[#38BDF8]"><span>Total</span><span>{formatINR(totalGst)}</span></div>
            </div>
          </div>
        )}

        {tab === "emi" && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 text-xs">
            <label className="block"><span className="text-[#98A0B8]">Principal (INR)</span><input type="number" value={loan} onChange={(e) => setLoan(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm" /></label>
            <label className="block"><span className="text-[#98A0B8]">Rate % p.a.</span><input type="number" step="0.1" value={rate} onChange={(e) => setRate(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm" /></label>
            <label className="block"><span className="text-[#98A0B8]">Months</span><input type="number" value={months} onChange={(e) => setMonths(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm" /></label>
            <div className="border-t border-white/10 pt-3">
              <p className="text-[#98A0B8]">Monthly EMI</p>
              <p className="font-mono text-3xl font-bold text-[#38BDF8]">{formatINR(emi)}</p>
            </div>
          </div>
        )}

        {tab === "unit" && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 text-xs">
            <label className="block"><span className="text-[#98A0B8]">Kilometers</span><input type="number" value={km} onChange={(e) => setKm(Number(e.target.value) || 0)} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm" /></label>
            <p className="font-mono text-lg font-bold text-[#38BDF8]">{(km * 0.621371).toFixed(2)} Miles · {(km * 1000).toLocaleString("en-IN")} Meters</p>
          </div>
        )}
      </div>

      <nav className="grid grid-cols-3 border-t border-white/10 bg-[#0C0E18] text-[11px]">
        <button type="button" onClick={() => setTab("gst")} className={`cursor-pointer py-3 font-medium ${tab === "gst" ? "text-[#38BDF8]" : "text-[#98A0B8]"}`}>GST (INR)</button>
        <button type="button" onClick={() => setTab("emi")} className={`cursor-pointer py-3 font-medium ${tab === "emi" ? "text-[#38BDF8]" : "text-[#98A0B8]"}`}>EMI</button>
        <button type="button" onClick={() => setTab("unit")} className={`cursor-pointer py-3 font-medium ${tab === "unit" ? "text-[#38BDF8]" : "text-[#98A0B8]"}`}>Units</button>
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

  const addCard = () => {
    if (!frontIn.trim() || !backIn.trim()) return;
    setCards((p) => [...p, { id: String(Date.now()), front: frontIn.trim(), back: backIn.trim(), mastered: false }]);
    setFrontIn("");
    setBackIn("");
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-pink-300">Concept Demo App</p>
          <h2 className="font-display text-lg font-bold inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4 text-pink-300" /> Tech Flashcards</h2>
        </div>
        <span className="font-mono text-xs text-emerald-300">{masteredCount}/{cards.length} mastered</span>
      </div>

      {current && (
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="flex min-h-[170px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border border-pink-400/30 bg-[#1B1020] p-6 text-center"
        >
          <p className="text-[10px] uppercase tracking-wider text-pink-300">{flipped ? "Answer (Tap to flip)" : "Term (Tap to reveal)"}</p>
          <p className="mt-3 text-base font-bold text-[#F4F6FB]">{flipped ? current.back : current.front}</p>
        </button>
      )}

      {current && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <button type="button" onClick={() => { setIdx((i) => (i - 1 + cards.length) % cards.length); setFlipped(false); }} className="cursor-pointer rounded-lg border border-white/15 px-3 py-2">Prev</button>
          <button
            type="button"
            onClick={() => setCards((p) => p.map((c) => c.id === current.id ? { ...c, mastered: !c.mastered } : c))}
            className={`cursor-pointer rounded-lg px-3 py-2 font-semibold ${current.mastered ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40" : "bg-[#EC4899] text-white"}`}
          >
            {current.mastered ? "Mastered ✓" : "Mark Mastered"}
          </button>
          <button type="button" onClick={() => { setIdx((i) => (i + 1) % cards.length); setFlipped(false); }} className="cursor-pointer rounded-lg border border-white/15 px-3 py-2">Next</button>
        </div>
      )}

      <div className="space-y-2 rounded-xl border border-white/10 bg-[#0C0E18] p-3 text-xs">
        <p className="font-semibold text-[#F4F6FB]">Add Custom Card</p>
        <input value={frontIn} onChange={(e) => setFrontIn(e.target.value)} placeholder="Front term" className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5" />
        <input value={backIn} onChange={(e) => setBackIn(e.target.value)} placeholder="Back definition (EN/HI)" className="w-full rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5" />
        <button type="button" onClick={addCard} className="cursor-pointer rounded-lg bg-[#EC4899] px-3 py-1.5 font-semibold text-white">Add Card</button>
      </div>
    </div>
  );
}

export function AppDemoRunner({ demoKey }: AppDemoRunnerProps) {
  return (
    <div className="min-h-full bg-[#05050A] py-6 px-3 text-[#F4F6FB]">
      <div className="mx-auto max-w-[420px] overflow-hidden rounded-[28px] border border-white/15 bg-[#080A12] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0C0E18] px-5 py-2 text-[10px] font-mono text-[#98A0B8]">
          <span>9:41</span>
          <span className="text-[#00D4FF]">CONCEPT DEMO</span>
          <span>100%</span>
        </div>
        {demoKey === "tasks" && <TasksApp />}
        {demoKey === "expenses" && <ExpensesApp />}
        {demoKey === "habits" && <HabitsApp />}
        {demoKey === "notes" && <NotesApp />}
        {demoKey === "gstcalc" && <GstCalcApp />}
        {demoKey === "flashcards" && <FlashcardsApp />}
      </div>
      <p className="mt-4 text-center text-[11px] text-[#98A0B8]">
        Interactive app data persists locally in your browser via localStorage.
      </p>
    </div>
  );
}
