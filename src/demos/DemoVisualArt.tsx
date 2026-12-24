import React from "react";

interface DemoVisualArtProps {
  demoKey: string;
  demoType: "WEBSITE" | "GAME" | "APP";
  accentHex?: string;
  brandTag?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Self-contained bespoke vector + CSS visual scenes for all 32 Concept Demos.
 * Guarantees vivid, rich, unmistakable graphics instantly on every device
 * with zero risk of broken external images or blank/black screens.
 */
export function DemoVisualArt({
  demoKey,
  demoType,
  accentHex = "#00D4FF",
  brandTag,
  className = "",
  compact = false,
}: DemoVisualArtProps) {
  const key = (demoKey || "").toLowerCase();

  // ── 6 PLAYABLE GAMES ────────────────────────────────────────────────────────
  if (demoType === "GAME") {
    if (key === "snake") {
      return (
        <div
          className={`relative h-full w-full overflow-hidden ${className}`}
          style={{ background: "linear-gradient(135deg, #0B2545 0%, #134074 55%, #0B132B 100%)" }}
        >
          <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <linearGradient id="snkBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
            {/* Bright arcade checkerboard */}
            {Array.from({ length: 10 }).map((_, c) =>
              Array.from({ length: 6 }).map((__, r) => (
                <rect
                  key={`${c}-${r}`}
                  x={20 + c * 28}
                  y={16 + r * 28}
                  width="26"
                  height="26"
                  rx="4"
                  fill={(c + r) % 2 === 0 ? "rgba(56,189,248,0.18)" : "rgba(16,185,129,0.12)"}
                />
              ))
            )}
            {/* Glowing snake body */}
            <path
              d="M 61 113 L 117 113 L 117 85 L 173 85 L 173 57 L 201 57"
              fill="none"
              stroke="url(#snkBody)"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Snake head with eyes */}
            <circle cx="201" cy="57" r="12" fill="#22D3EE" />
            <circle cx="205" cy="53" r="3" fill="#0F172A" />
            <circle cx="205" cy="61" r="3" fill="#0F172A" />
            <circle cx="206" cy="52" r="1" fill="#FFFFFF" />
            <circle cx="206" cy="60" r="1" fill="#FFFFFF" />
            {/* Apple food */}
            <circle cx="257" cy="113" r="11" fill="#F59E0B" />
            <circle cx="257" cy="113" r="15" fill="none" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="2" />
            <path d="M257 102 Q262 94 268 97" stroke="#22C55E" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* HUD pill */}
            {!compact && (
              <g>
                <rect x="20" y="16" width="84" height="22" rx="6" fill="rgba(15,23,42,0.75)" />
                <text x="32" y="31" fill="#22D3EE" fontSize="11" fontWeight="700" fontFamily="monospace">SCORE 140</text>
              </g>
            )}
          </svg>
        </div>
      );
    }

    if (key === "memory") {
      const tiles = [
        { x: 48, y: 26, bg: "#7C3AED", face: "⚡" },
        { x: 108, y: 26, bg: "#EC4899", face: "💎" },
        { x: 168, y: 26, bg: "#334155", face: "?" },
        { x: 228, y: 26, bg: "#10B981", face: "🚀" },
        { x: 48, y: 98, bg: "#334155", face: "?" },
        { x: 108, y: 98, bg: "#7C3AED", face: "⚡" },
        { x: 168, y: 98, bg: "#F59E0B", face: "🎯" },
        { x: 228, y: 98, bg: "#10B981", face: "🚀" },
      ];
      return (
        <div
          className={`relative h-full w-full overflow-hidden ${className}`}
          style={{ background: "linear-gradient(135deg, #2E1065 0%, #4C1D95 50%, #1E1B4B 100%)" }}
        >
          <svg viewBox="0 0 320 196" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <circle cx="280" cy="30" r="70" fill="#EC4899" fillOpacity="0.22" />
            <circle cx="30" cy="170" r="65" fill="#38BDF8" fillOpacity="0.2" />
            {tiles.map((t, i) => (
              <g key={i}>
                <rect x={t.x} y={t.y} width="50" height="62" rx="10" fill={t.bg} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
                <text x={t.x + 25} y={t.y + 39} textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="700">
                  {t.face}
                </text>
              </g>
            ))}
          </svg>
        </div>
      );
    }

    if (key === "tictactoe") {
      return (
        <div
          className={`relative h-full w-full overflow-hidden ${className}`}
          style={{ background: "linear-gradient(135deg, #064E3B 0%, #0F766E 55%, #0F172A 100%)" }}
        >
          <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <rect x="85" y="25" width="150" height="150" rx="16" fill="rgba(15,23,42,0.55)" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
            <line x1="135" y1="35" x2="135" y2="165" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
            <line x1="185" y1="35" x2="185" y2="165" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
            <line x1="95" y1="75" x2="225" y2="75" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
            <line x1="95" y1="125" x2="225" y2="125" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
            {/* Winning diagonal line */}
            <line x1="100" y1="40" x2="220" y2="160" stroke="#34D399" strokeWidth="6" strokeOpacity="0.65" strokeLinecap="round" />
            {/* X marks */}
            <text x="110" y="61" textAnchor="middle" fill="#38BDF8" fontSize="30" fontWeight="800">X</text>
            <text x="160" y="111" textAnchor="middle" fill="#38BDF8" fontSize="30" fontWeight="800">X</text>
            <text x="210" y="161" textAnchor="middle" fill="#38BDF8" fontSize="30" fontWeight="800">X</text>
            {/* O marks */}
            <text x="210" y="61" textAnchor="middle" fill="#FBBF24" fontSize="30" fontWeight="800">O</text>
            <text x="110" y="161" textAnchor="middle" fill="#FBBF24" fontSize="30" fontWeight="800">O</text>
          </svg>
        </div>
      );
    }

    if (key === "game2048") {
      const cells = [
        { v: "2", bg: "#EEE4DA", c: "#776E65" },
        { v: "4", bg: "#EDE0C8", c: "#776E65" },
        { v: "16", bg: "#F59563", c: "#FFFFFF" },
        { v: "64", bg: "#F65E3B", c: "#FFFFFF" },
        { v: "8", bg: "#F2B179", c: "#FFFFFF" },
        { v: "32", bg: "#F67C5F", c: "#FFFFFF" },
        { v: "128", bg: "#EDCF72", c: "#FFFFFF" },
        { v: "256", bg: "#EDCC61", c: "#FFFFFF" },
        { v: "512", bg: "#EDC850", c: "#FFFFFF" },
        { v: "1024", bg: "#0EA5E9", c: "#FFFFFF" },
        { v: "2048", bg: "#8B5CF6", c: "#FFFFFF" },
        { v: "", bg: "#CDC1B4", c: "#776E65" },
      ];
      return (
        <div
          className={`relative h-full w-full overflow-hidden ${className}`}
          style={{ background: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 50%, #FDBA74 100%)" }}
        >
          <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <rect x="64" y="16" width="192" height="168" rx="14" fill="#BBADA0" />
            {cells.map((cell, i) => {
              const col = i % 4;
              const row = Math.floor(i / 4);
              const x = 74 + col * 44;
              const y = 26 + row * 50;
              return (
                <g key={i}>
                  <rect x={x} y={y} width="38" height="42" rx="7" fill={cell.bg} />
                  {cell.v && (
                    <text
                      x={x + 19}
                      y={y + 26}
                      textAnchor="middle"
                      fill={cell.c}
                      fontSize={cell.v.length >= 4 ? "10" : cell.v.length === 3 ? "12" : "15"}
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {cell.v}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      );
    }

    if (key === "reaction") {
      return (
        <div
          className={`relative h-full w-full overflow-hidden ${className}`}
          style={{ background: "linear-gradient(135deg, #065F46 0%, #10B981 55%, #0D9488 100%)" }}
        >
          <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
            <circle cx="160" cy="100" r="88" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
            <circle cx="160" cy="100" r="64" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
            <circle cx="160" cy="100" r="40" fill="#FFFFFF" fillOpacity="0.95" />
            <text x="160" y="96" textAnchor="middle" fill="#065F46" fontSize="18" fontWeight="900" fontFamily="monospace">214ms</text>
            <text x="160" y="114" textAnchor="middle" fill="#059669" fontSize="10" fontWeight="700">TAP NOW!</text>
          </svg>
        </div>
      );
    }

    // meteordodge
    return (
      <div
        className={`relative h-full w-full overflow-hidden ${className}`}
        style={{ background: "linear-gradient(180deg, #1E1B4B 0%, #312E81 48%, #0C4A6E 100%)" }}
      >
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* Glowing stars */}
          {[
            [28, 30], [72, 18], [134, 42], [210, 22], [285, 36], [50, 88],
            [260, 92], [115, 130], [220, 148], [300, 160], [18, 150],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={idx % 3 === 0 ? 2.6 : 1.5} fill="#FFFFFF" fillOpacity="0.85" />
          ))}
          {/* Planet horizon */}
          <circle cx="270" cy="215" r="76" fill="#0284C7" fillOpacity="0.45" />
          {/* Meteors with fire trails */}
          <g>
            <path d="M 88 22 L 70 62" stroke="#FB923C" strokeWidth="8" strokeLinecap="round" strokeOpacity="0.6" />
            <circle cx="70" cy="62" r="14" fill="#F59E0B" />
            <circle cx="66" cy="58" r="4" fill="#FEF08A" />
          </g>
          <g>
            <path d="M 225 42 L 204 92" stroke="#F43F5E" strokeWidth="10" strokeLinecap="round" strokeOpacity="0.65" />
            <circle cx="204" cy="92" r="18" fill="#EA580C" />
            <circle cx="198" cy="86" r="5" fill="#FDE047" />
          </g>
          {/* Spaceship with thruster flame */}
          <polygon points="150,154 143,178 157,178" fill="#F59E0B" />
          <polygon points="150,124 134,158 166,158" fill="#38BDF8" />
          <polygon points="150,130 144,152 156,152" fill="#E0F2FE" />
        </svg>
      </div>
    );
  }

  // ── 6 INTERACTIVE APPS ──────────────────────────────────────────────────────
  if (demoType === "APP") {
    const appThemes: Record<string, { bg: string; bar: string; chips: string[]; title: string }> = {
      tasks: {
        bg: "linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 55%, #EFF6FF 100%)",
        bar: "#0284C7",
        chips: ["#0EA5E9", "#10B981", "#F59E0B"],
        title: "Sprint Tasks",
      },
      expenses: {
        bg: "linear-gradient(135deg, #DCFCE7 0%, #A7F3D0 55%, #ECFDF5 100%)",
        bar: "#059669",
        chips: ["#10B981", "#0D9488", "#F43F5E"],
        title: "INR Wallet",
      },
      habits: {
        bg: "linear-gradient(135deg, #F3E8FF 0%, #DDD6FE 55%, #FAF5FF 100%)",
        bar: "#7C3AED",
        chips: ["#8B5CF6", "#A855F7", "#EC4899"],
        title: "Habit Streaks",
      },
      notes: {
        bg: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 55%, #FFFBEB 100%)",
        bar: "#D97706",
        chips: ["#F59E0B", "#FB923C", "#38BDF8"],
        title: "Quick Notes",
      },
      gstcalc: {
        bg: "linear-gradient(135deg, #E0F2FE 0%, #C7D2FE 55%, #EEF2FF 100%)",
        bar: "#2563EB",
        chips: ["#3B82F6", "#06B6D4", "#6366F1"],
        title: "GST & EMI",
      },
      flashcards: {
        bg: "linear-gradient(135deg, #FCE7F3 0%, #FBCFE8 55%, #FFF1F2 100%)",
        bar: "#DB2777",
        chips: ["#EC4899", "#F43F5E", "#8B5CF6"],
        title: "Flashcards",
      },
    };
    const t = appThemes[key] || appThemes.tasks;

    return (
      <div className={`relative flex h-full w-full items-center justify-center overflow-hidden p-3 ${className}`} style={{ background: t.bg }}>
        {/* Crisp mini smartphone mockup */}
        <div className="flex h-[92%] w-[158px] flex-col overflow-hidden rounded-[22px] border-[3px] border-slate-900/90 bg-white shadow-xl">
          <div className="flex items-center justify-between px-3 py-1.5 text-[9px] font-bold text-white" style={{ backgroundColor: t.bar }}>
            <span>9:41</span>
            <span className="truncate">{t.title}</span>
            <span>●</span>
          </div>
          <div className="flex-1 space-y-2 p-2.5">
            {key === "expenses" && (
              <>
                <div className="rounded-xl p-2 text-white" style={{ backgroundColor: t.bar }}>
                  <div className="text-[7px] opacity-80">BALANCE</div>
                  <div className="font-mono text-xs font-extrabold">₹22,000</div>
                </div>
                <div className="flex items-end gap-1.5 h-10 pt-1">
                  {[38, 65, 48, 82, 58, 92].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, backgroundColor: i % 2 === 0 ? "#10B981" : "#34D399" }} />
                  ))}
                </div>
                <div className="h-2.5 w-full rounded bg-slate-100" />
              </>
            )}
            {key === "habits" && (
              <div className="space-y-2 pt-1">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="space-y-1">
                    <div className="h-2 w-20 rounded bg-slate-200" />
                    <div className="grid grid-cols-7 gap-0.5">
                      {[1, 1, 0, 1, 1, 1, 0].map((on, col) => (
                        <div
                          key={col}
                          className="h-3.5 rounded-[3px]"
                          style={{ backgroundColor: on ? t.chips[(row + col) % 3] : "#E2E8F0" }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {key === "notes" && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <div className="rounded-lg bg-amber-100 p-2 border border-amber-200 space-y-1">
                  <div className="h-1.5 w-8 rounded bg-amber-500" />
                  <div className="h-1 w-full rounded bg-amber-300" />
                  <div className="h-1 w-3/4 rounded bg-amber-300" />
                </div>
                <div className="rounded-lg bg-sky-100 p-2 border border-sky-200 space-y-1">
                  <div className="h-1.5 w-10 rounded bg-sky-500" />
                  <div className="h-1 w-full rounded bg-sky-300" />
                  <div className="h-1 w-2/3 rounded bg-sky-300" />
                </div>
                <div className="col-span-2 rounded-lg bg-rose-100 p-2 border border-rose-200 space-y-1">
                  <div className="h-1.5 w-14 rounded bg-rose-500" />
                  <div className="h-1 w-full rounded bg-rose-300" />
                </div>
              </div>
            )}
            {key === "gstcalc" && (
              <div className="space-y-1.5 pt-1">
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-2 text-center">
                  <div className="font-mono text-xs font-extrabold text-blue-700">₹11,800</div>
                  <div className="text-[7px] text-blue-500">18% GST INCLUDED</div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {["5%", "12%", "18%", "28%"].map((s, i) => (
                    <div key={s} className="rounded py-1 text-center text-[7px] font-bold" style={{ backgroundColor: i === 2 ? "#2563EB" : "#E2E8F0", color: i === 2 ? "#FFF" : "#334155" }}>{s}</div>
                  ))}
                </div>
                <div className="flex justify-between text-[7px] text-slate-600 px-1 pt-1">
                  <span>CGST</span><span className="font-mono font-bold">₹900</span>
                </div>
                <div className="flex justify-between text-[7px] text-slate-600 px-1">
                  <span>SGST</span><span className="font-mono font-bold">₹900</span>
                </div>
              </div>
            )}
            {key === "flashcards" && (
              <div className="space-y-2 pt-2">
                <div className="rounded-xl p-3 text-center text-white shadow" style={{ background: "linear-gradient(135deg, #EC4899, #8B5CF6)" }}>
                  <div className="text-[7px] uppercase opacity-80">Term</div>
                  <div className="mt-1 text-xs font-extrabold">REST API</div>
                </div>
                <div className="flex justify-center gap-1.5">
                  <div className="h-2 w-8 rounded-full bg-emerald-400" />
                  <div className="h-2 w-6 rounded-full bg-pink-200" />
                  <div className="h-2 w-6 rounded-full bg-pink-200" />
                </div>
              </div>
            )}
            {key === "tasks" && (
              <div className="space-y-1.5 pt-1">
                {[
                  { c: "#0EA5E9", done: true },
                  { c: "#10B981", done: false },
                  { c: "#F59E0B", done: false },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <div className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.done ? "#10B981" : "transparent", border: `2px solid ${item.c}` }} />
                    <div className="h-2 flex-1 rounded bg-slate-300" />
                  </div>
                ))}
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full w-2/3 rounded-full bg-sky-500" />
                </div>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 border-t border-slate-200 py-1.5 bg-slate-50">
            {[0, 1, 2].map((d) => (
              <div key={d} className="flex justify-center">
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: d === 0 ? t.bar : "#CBD5E1" }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── 20 BESPOKE WEBSITE VISUALS ──────────────────────────────────────────────
  const websiteScenes: Record<
    string,
    { bg: string; isLight: boolean; primary: string; secondary: string; motif: React.ReactNode }
  > = {
    corporate: {
      bg: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 55%, #E0F2FE 100%)",
      isLight: true,
      primary: "#0284C7",
      secondary: "#0F172A",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="28" y="34" width="264" height="140" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="44" y="52" width="110" height="12" rx="4" fill="#0F172A" />
          <rect x="44" y="72" width="84" height="7" rx="3" fill="#64748B" />
          <rect x="44" y="88" width="60" height="20" rx="6" fill="#0284C7" />
          {/* Growth bars */}
          <rect x="180" y="112" width="18" height="44" rx="4" fill="#BAE6FD" />
          <rect x="206" y="92" width="18" height="64" rx="4" fill="#38BDF8" />
          <rect x="232" y="72" width="18" height="84" rx="4" fill="#0284C7" />
          <rect x="258" y="56" width="18" height="100" rx="4" fill="#0369A1" />
          <path d="M180 105 L215 84 L242 68 L268 48" fill="none" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="268" cy="48" r="5" fill="#10B981" />
        </svg>
      ),
    },
    ecommerce: {
      bg: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 55%, #FEF9C3 100%)",
      isLight: true,
      primary: "#059669",
      secondary: "#18181B",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* 3 colorful product showcase cards */}
          {[
            { x: 26, c: "#10B981", lbl: "LAMP", p: "₹2,499" },
            { x: 118, c: "#F59E0B", lbl: "TEE", p: "₹899" },
            { x: 210, c: "#6366F1", lbl: "MUG", p: "₹1,799" },
          ].map((prod) => (
            <g key={prod.lbl}>
              <rect x={prod.x} y="34" width="84" height="134" rx="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
              <rect x={prod.x + 10} y="44" width="64" height="64" rx="8" fill={prod.c} fillOpacity="0.2" />
              <circle cx={prod.x + 42} cy="76" r="18" fill={prod.c} />
              <rect x={prod.x + 10} y="118" width="52" height="7" rx="3" fill="#0F172A" />
              <text x={prod.x + 10} y="144" fill="#059669" fontSize="11" fontWeight="800" fontFamily="monospace">{prod.p}</text>
              <rect x={prod.x + 10} y="150" width="64" height="10" rx="5" fill={prod.c} />
            </g>
          ))}
        </svg>
      ),
    },
    restaurant: {
      bg: "linear-gradient(135deg, #451A03 0%, #78350F 55%, #B45309 100%)",
      isLight: false,
      primary: "#F59E0B",
      secondary: "#FEF3C7",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="160" cy="100" r="68" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="6" />
          <circle cx="160" cy="100" r="52" fill="#FDE68A" />
          {/* Stylized culinary plate */}
          <circle cx="148" cy="92" r="22" fill="#EA580C" />
          <circle cx="176" cy="112" r="16" fill="#16A34A" />
          <circle cx="174" cy="84" r="12" fill="#EAB308" />
          <circle cx="136" cy="118" r="10" fill="#DC2626" />
          {/* Steam waves */}
          <path d="M138 30 Q144 20 138 10" stroke="#FEF3C7" strokeWidth="3" fill="none" strokeLinecap="round" strokeOpacity="0.8" />
          <path d="M162 28 Q168 18 162 8" stroke="#FEF3C7" strokeWidth="3" fill="none" strokeLinecap="round" strokeOpacity="0.8" />
          <path d="M186 32 Q192 22 186 12" stroke="#FEF3C7" strokeWidth="3" fill="none" strokeLinecap="round" strokeOpacity="0.8" />
        </svg>
      ),
    },
    realestate: {
      bg: "linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 50%, #DCFCE7 100%)",
      isLight: true,
      primary: "#0284C7",
      secondary: "#0F172A",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* Sun & clouds */}
          <circle cx="256" cy="48" r="20" fill="#FBBF24" />
          {/* Modern villa skyline */}
          <rect x="34" y="138" width="252" height="36" rx="8" fill="#16A34A" fillOpacity="0.25" />
          <rect x="52" y="72" width="120" height="84" rx="4" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.5" />
          <rect x="148" y="48" width="104" height="108" rx="4" fill="#0F172A" />
          {/* Glass windows */}
          <rect x="68" y="88" width="32" height="26" rx="3" fill="#38BDF8" />
          <rect x="108" y="88" width="28" height="26" rx="3" fill="#7DD3FC" />
          <rect x="166" y="66" width="28" height="22" rx="3" fill="#FDE047" fillOpacity="0.9" />
          <rect x="206" y="66" width="28" height="22" rx="3" fill="#38BDF8" />
          <rect x="166" y="102" width="68" height="26" rx="3" fill="#7DD3FC" />
          <rect x="92" y="126" width="24" height="30" rx="2" fill="#0284C7" />
        </svg>
      ),
    },
    education: {
      bg: "linear-gradient(135deg, #EDE9FE 0%, #DDD6FE 55%, #E0E7FF 100%)",
      isLight: true,
      primary: "#7C3AED",
      secondary: "#1E1B4B",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="32" y="30" width="256" height="140" rx="14" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="2" />
          <rect x="48" y="48" width="130" height="72" rx="10" fill="#7C3AED" />
          <polygon points="104,70 104,98 130,84" fill="#FFFFFF" />
          <rect x="192" y="48" width="78" height="14" rx="4" fill="#DDD6FE" />
          <rect x="192" y="70" width="78" height="14" rx="4" fill="#C4B5FD" />
          <rect x="192" y="92" width="78" height="14" rx="4" fill="#A78BFA" />
          <rect x="48" y="136" width="222" height="14" rx="7" fill="#E2E8F0" />
          <rect x="48" y="136" width="156" height="14" rx="7" fill="#10B981" />
        </svg>
      ),
    },
    healthcare: {
      bg: "linear-gradient(135deg, #CCFBF1 0%, #E0F2FE 55%, #F0FDFA 100%)",
      isLight: true,
      primary: "#0D9488",
      secondary: "#0F172A",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="40" y="28" width="240" height="144" rx="16" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="2.5" />
          {/* Medical cross badge */}
          <rect x="64" y="54" width="54" height="54" rx="14" fill="#0D9488" />
          <rect x="85" y="65" width="12" height="32" rx="3" fill="#FFFFFF" />
          <rect x="75" y="75" width="32" height="12" rx="3" fill="#FFFFFF" />
          {/* Heartbeat pulse line */}
          <path d="M 134 94 L 160 94 L 172 64 L 188 122 L 204 78 L 216 94 L 256 94" fill="none" stroke="#14B8A6" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="64" y="128" width="192" height="22" rx="8" fill="#CCFBF1" />
          <rect x="74" y="135" width="90" height="8" rx="4" fill="#0D9488" />
        </svg>
      ),
    },
    fitness: {
      bg: "linear-gradient(135deg, #1E1B24 0%, #3F1521 55%, #7F1D1D 100%)",
      isLight: false,
      primary: "#EF4444",
      secondary: "#FFFFFF",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* Dynamic pulse & dumbbell */}
          <rect x="64" y="88" width="192" height="16" rx="8" fill="#F87171" />
          <rect x="72" y="58" width="22" height="76" rx="7" fill="#FFFFFF" />
          <rect x="100" y="68" width="16" height="56" rx="5" fill="#FCA5A5" />
          <rect x="226" y="58" width="22" height="76" rx="7" fill="#FFFFFF" />
          <rect x="204" y="68" width="16" height="56" rx="5" fill="#FCA5A5" />
          <path d="M 28 164 L 104 164 L 122 142 L 146 178 L 166 138 L 188 164 L 292 164" fill="none" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
        </svg>
      ),
    },
    travel: {
      bg: "linear-gradient(135deg, #0EA5E9 0%, #38BDF8 50%, #FDE68A 100%)",
      isLight: true,
      primary: "#0284C7",
      secondary: "#0C4A6E",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="236" cy="54" r="24" fill="#FEF08A" />
          <polygon points="0,180 96,76 184,180" fill="#0369A1" />
          <polygon points="96,76 122,106 70,106" fill="#FFFFFF" />
          <polygon points="118,180 206,96 310,180" fill="#0284C7" />
          <polygon points="206,96 226,118 186,118" fill="#E0F2FE" />
          <path d="M 28 158 Q 160 132 292 164" stroke="#FFFFFF" strokeWidth="4" fill="none" strokeDasharray="8 6" />
        </svg>
      ),
    },
    hotel: {
      bg: "linear-gradient(135deg, #FEF3C7 0%, #FDE68A 50%, #E0F2FE 100%)",
      isLight: true,
      primary: "#B45309",
      secondary: "#292524",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="38" y="34" width="244" height="106" rx="14" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2.5" />
          <rect x="64" y="64" width="192" height="54" rx="10" fill="#FEF3C7" />
          <rect x="76" y="76" width="60" height="22" rx="6" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />
          <rect x="184" y="76" width="60" height="22" rx="6" fill="#FFFFFF" stroke="#D97706" strokeWidth="2" />
          <rect x="38" y="148" width="244" height="28" rx="10" fill="#0EA5E9" fillOpacity="0.85" />
          <path d="M 60 162 Q 110 156 160 162 T 260 162" stroke="#E0F2FE" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      ),
    },
    saas: {
      bg: "linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #0F172A 100%)",
      isLight: false,
      primary: "#38BDF8",
      secondary: "#F8FAFC",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="24" y="24" width="272" height="152" rx="12" fill="#0F172A" stroke="#6366F1" strokeWidth="2" />
          <rect x="40" y="42" width="52" height="116" rx="8" fill="#1E293B" />
          <rect x="48" y="54" width="36" height="8" rx="3" fill="#38BDF8" />
          <rect x="48" y="70" width="30" height="6" rx="3" fill="#475569" />
          <rect x="48" y="84" width="32" height="6" rx="3" fill="#475569" />
          <rect x="106" y="42" width="84" height="44" rx="8" fill="#312E81" />
          <rect x="200" y="42" width="80" height="44" rx="8" fill="#0369A1" />
          <path d="M 106 146 L 146 116 L 182 130 L 224 98 L 280 112" fill="none" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
          <circle cx="224" cy="98" r="5" fill="#FBBF24" />
        </svg>
      ),
    },
    photography: {
      bg: "linear-gradient(135deg, #2D1B36 0%, #581C87 55%, #BE185D 100%)",
      isLight: false,
      primary: "#F472B6",
      secondary: "#FDF2F8",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="44" y="44" width="232" height="120" rx="20" fill="#1E1B24" stroke="#F472B6" strokeWidth="3" />
          <rect x="116" y="28" width="88" height="20" rx="6" fill="#F472B6" />
          <circle cx="160" cy="104" r="42" fill="#312E81" stroke="#F9A8D4" strokeWidth="5" />
          <circle cx="160" cy="104" r="24" fill="#EC4899" fillOpacity="0.65" />
          <circle cx="150" cy="94" r="8" fill="#FFFFFF" fillOpacity="0.7" />
          <circle cx="242" cy="70" r="8" fill="#FDE047" />
        </svg>
      ),
    },
    events: {
      bg: "linear-gradient(135deg, #FFE4E6 0%, #FECDD3 55%, #FEF3C7 100%)",
      isLight: true,
      primary: "#E11D48",
      secondary: "#4C0519",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <path d="M 36 164 Q 160 28 284 164" fill="none" stroke="#E11D48" strokeWidth="6" />
          <path d="M 64 164 Q 160 56 256 164" fill="none" stroke="#F59E0B" strokeWidth="4" />
          {/* Hanging stage lights */}
          {[96, 128, 160, 192, 224].map((x, i) => (
            <g key={x}>
              <line x1={x} y1="24" x2={x} y2={62 + Math.abs(i - 2) * 14} stroke="#9F1239" strokeWidth="2" />
              <circle cx={x} cy={66 + Math.abs(i - 2) * 14} r="8" fill="#FBBF24" />
            </g>
          ))}
          <rect x="76" y="156" width="168" height="16" rx="6" fill="#E11D48" />
        </svg>
      ),
    },
    salon: {
      bg: "linear-gradient(135deg, #FAF5FF 0%, #F3E8FF 55%, #FCE7F3 100%)",
      isLight: true,
      primary: "#9333EA",
      secondary: "#3B0764",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="160" cy="100" r="68" fill="#FFFFFF" stroke="#D8B4FE" strokeWidth="3" />
          {/* Botanical lotus petals */}
          <ellipse cx="160" cy="84" rx="20" ry="38" fill="#A855F7" fillOpacity="0.65" />
          <ellipse cx="132" cy="96" rx="18" ry="32" transform="rotate(-35 132 96)" fill="#C084FC" fillOpacity="0.7" />
          <ellipse cx="188" cy="96" rx="18" ry="32" transform="rotate(35 188 96)" fill="#EC4899" fillOpacity="0.55" />
          <circle cx="160" cy="112" r="14" fill="#FDE047" />
        </svg>
      ),
    },
    legal: {
      bg: "linear-gradient(135deg, #E2E8F0 0%, #F8FAFC 55%, #DBEAFE 100%)",
      isLight: true,
      primary: "#1E3A8A",
      secondary: "#0F172A",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="44" y="28" width="232" height="144" rx="14" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2.5" />
          {/* Scales of justice */}
          <line x1="160" y1="48" x2="160" y2="144" stroke="#1E3A8A" strokeWidth="5" strokeLinecap="round" />
          <line x1="100" y1="68" x2="220" y2="68" stroke="#1E3A8A" strokeWidth="5" strokeLinecap="round" />
          <path d="M 100 68 L 80 112 L 120 112 Z" fill="#3B82F6" fillOpacity="0.3" stroke="#1E3A8A" strokeWidth="2.5" />
          <path d="M 220 68 L 200 112 L 240 112 Z" fill="#3B82F6" fillOpacity="0.3" stroke="#1E3A8A" strokeWidth="2.5" />
          <rect x="128" y="140" width="64" height="12" rx="6" fill="#1E3A8A" />
        </svg>
      ),
    },
    construction: {
      bg: "linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 55%, #E2E8F0 100%)",
      isLight: true,
      primary: "#EA580C",
      secondary: "#1C1917",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* Architectural blueprint grid */}
          <rect x="28" y="26" width="264" height="148" rx="12" fill="#FFFFFF" stroke="#FB923C" strokeWidth="2" />
          <rect x="52" y="88" width="90" height="72" fill="#FDBA74" fillOpacity="0.55" stroke="#EA580C" strokeWidth="2.5" />
          <rect x="142" y="54" width="76" height="106" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
          {/* Crane silhouette */}
          <line x1="250" y1="38" x2="250" y2="160" stroke="#1E293B" strokeWidth="6" />
          <line x1="176" y1="44" x2="274" y2="44" stroke="#EA580C" strokeWidth="6" strokeLinecap="round" />
          <line x1="196" y1="44" x2="196" y2="82" stroke="#1E293B" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      ),
    },
    automotive: {
      bg: "linear-gradient(135deg, #0F172A 0%, #0C4A6E 55%, #0891B2 100%)",
      isLight: false,
      primary: "#22D3EE",
      secondary: "#F0F9FF",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <path d="M 42 132 L 74 132 L 106 86 L 210 86 L 254 114 L 278 124 L 278 136 L 42 136 Z" fill="#22D3EE" />
          <path d="M 114 94 L 198 94 L 226 114 L 100 114 Z" fill="#0F172A" />
          <circle cx="96" cy="138" r="22" fill="#0F172A" stroke="#E0F2FE" strokeWidth="6" />
          <circle cx="226" cy="138" r="22" fill="#0F172A" stroke="#E0F2FE" strokeWidth="6" />
          <line x1="28" y1="164" x2="292" y2="164" stroke="#38BDF8" strokeWidth="3" strokeOpacity="0.6" strokeLinecap="round" />
          <path d="M 28 54 L 84 54" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
        </svg>
      ),
    },
    newsblog: {
      bg: "linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 55%, #DBEAFE 100%)",
      isLight: true,
      primary: "#2563EB",
      secondary: "#0F172A",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="28" y="24" width="264" height="152" rx="12" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="2" />
          <rect x="44" y="40" width="136" height="82" rx="8" fill="#2563EB" />
          <rect x="54" y="92" width="90" height="8" rx="3" fill="#FFFFFF" />
          <rect x="54" y="104" width="60" height="6" rx="3" fill="#BFDBFE" />
          <rect x="194" y="40" width="82" height="10" rx="4" fill="#0F172A" />
          <rect x="194" y="58" width="82" height="7" rx="3" fill="#94A3B8" />
          <rect x="194" y="72" width="68" height="7" rx="3" fill="#94A3B8" />
          <rect x="194" y="92" width="82" height="10" rx="4" fill="#1D4ED8" />
          <rect x="44" y="138" width="232" height="20" rx="6" fill="#EFF6FF" />
        </svg>
      ),
    },
    ngo: {
      bg: "linear-gradient(135deg, #DCFCE7 0%, #BBF7D0 55%, #FEF9C3 100%)",
      isLight: true,
      primary: "#16A34A",
      secondary: "#14532D",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="160" cy="86" r="46" fill="#16A34A" fillOpacity="0.88" />
          <circle cx="136" cy="78" r="14" fill="#86EFAC" />
          <circle cx="184" cy="96" r="12" fill="#FDE047" />
          <rect x="64" y="148" width="192" height="16" rx="8" fill="#FFFFFF" stroke="#86EFAC" strokeWidth="2" />
          <rect x="66" y="150" width="134" height="12" rx="6" fill="#16A34A" />
        </svg>
      ),
    },
    logistics: {
      bg: "linear-gradient(135deg, #FEF9C3 0%, #FDE047 45%, #E2E8F0 100%)",
      isLight: true,
      primary: "#CA8A04",
      secondary: "#1E293B",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          {/* Delivery truck & route pins */}
          <path d="M 38 64 Q 160 22 280 68" stroke="#1E293B" strokeWidth="3.5" fill="none" strokeDasharray="8 6" />
          <circle cx="38" cy="64" r="9" fill="#EA580C" />
          <circle cx="280" cy="68" r="9" fill="#16A34A" />
          <rect x="58" y="88" width="136" height="62" rx="8" fill="#1E293B" />
          <rect x="194" y="106" width="54" height="44" rx="6" fill="#EAB308" />
          <rect x="208" y="114" width="28" height="16" rx="3" fill="#FEF9C3" />
          <circle cx="96" cy="154" r="16" fill="#0F172A" stroke="#F8FAFC" strokeWidth="5" />
          <circle cx="222" cy="154" r="16" fill="#0F172A" stroke="#F8FAFC" strokeWidth="5" />
        </svg>
      ),
    },
    freelancer: {
      bg: "linear-gradient(135deg, #EDE9FE 0%, #F5F3FF 55%, #E0F2FE 100%)",
      isLight: true,
      primary: "#6D28D9",
      secondary: "#18181B",
      motif: (
        <svg viewBox="0 0 320 200" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect x="34" y="28" width="252" height="144" rx="14" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2" />
          <circle cx="92" cy="96" r="32" fill="#7C3AED" />
          <circle cx="92" cy="88" r="12" fill="#FDE68A" />
          <path d="M 70 116 Q 92 98 114 116" fill="#E0E7FF" />
          <rect x="142" y="64" width="120" height="14" rx="4" fill="#18181B" />
          <rect x="142" y="88" width="96" height="8" rx="3" fill="#8B5CF6" />
          <rect x="142" y="108" width="110" height="7" rx="3" fill="#CBD5E1" />
          <rect x="142" y="128" width="76" height="22" rx="7" fill="#6D28D9" />
        </svg>
      ),
    },
  };

  const scene = websiteScenes[key] || websiteScenes.corporate;

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ background: scene.bg }}
      aria-label={brandTag ? `${brandTag} visual preview` : `${demoKey} visual preview`}
    >
      {scene.motif}
      {!compact && accentHex && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5"
          style={{ backgroundColor: scene.primary || accentHex }}
        />
      )}
    </div>
  );
}
