import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { DemoCredit } from "./DemoCredit";

interface GameDemoRunnerProps {
  demoKey: string;
}

function readBest(key: string): number {
  try {
    const v = Number(window.localStorage.getItem(`stl_demo_game_${key}`));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

function writeBest(key: string, val: number): void {
  try {
    window.localStorage.setItem(`stl_demo_game_${key}`, String(val));
  } catch {
    // ignore storage errors
  }
}

// ── 1. CYBER GRID SNAKE ──────────────────────────────────────────────────────
function SnakeGame() {
  const GRID = 14;
  const [snake, setSnake] = useState<[number, number][]>([[7, 7], [6, 7], [5, 7], [4, 7]]);
  const [dir, setDir] = useState<[number, number]>([1, 0]);
  const dirRef = useRef<[number, number]>([1, 0]);
  const [food, setFood] = useState<[number, number]>([10, 5]);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [speedMs, setSpeedMs] = useState(145);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => readBest("snake"));

  const snakeRef = useRef<[number, number][]>([[7, 7], [6, 7], [5, 7], [4, 7]]);
  const foodRef = useRef<[number, number]>([10, 5]);
  const scoreRef = useRef(0);
  const bestRef = useRef(best);

  useEffect(() => { bestRef.current = best; }, [best]);

  const spawnFood = useCallback((body: [number, number][]): [number, number] => {
    for (let i = 0; i < 100; i++) {
      const fx = Math.floor(Math.random() * GRID);
      const fy = Math.floor(Math.random() * GRID);
      if (!body.some(([bx, by]) => bx === fx && by === fy)) return [fx, fy];
    }
    return [0, 0];
  }, []);

  const reset = () => {
    const init: [number, number][] = [[7, 7], [6, 7], [5, 7], [4, 7]];
    const nextFood = spawnFood(init);
    snakeRef.current = init;
    foodRef.current = nextFood;
    scoreRef.current = 0;
    dirRef.current = [1, 0];
    setSnake(init);
    setDir([1, 0]);
    setFood(nextFood);
    setScore(0);
    setGameOver(false);
    setRunning(true);
  };

  const changeDir = useCallback((next: [number, number]) => {
    const [cx, cy] = dirRef.current;
    if (cx + next[0] === 0 && cy + next[1] === 0) return;
    dirRef.current = next;
    setDir(next);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") changeDir([0, -1]);
      if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") changeDir([0, 1]);
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") changeDir([-1, 0]);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") changeDir([1, 0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changeDir]);

  useEffect(() => {
    if (!running || gameOver) return;
    const id = window.setInterval(() => {
      const prev = snakeRef.current;
      const [hx, hy] = prev[0];
      const [dx, dy] = dirRef.current;
      const nx = hx + dx;
      const ny = hy + dy;
      const hitWall = nx < 0 || ny < 0 || nx >= GRID || ny >= GRID;
      const hitSelf = prev.some(([sx, sy]) => sx === nx && sy === ny);
      if (hitWall || hitSelf) {
        setGameOver(true);
        setRunning(false);
        return;
      }
      const nextBody: [number, number][] = [[nx, ny], ...prev];
      if (nx === foodRef.current[0] && ny === foodRef.current[1]) {
        const nextScore = scoreRef.current + 10;
        scoreRef.current = nextScore;
        setScore(nextScore);
        if (nextScore > bestRef.current) {
          bestRef.current = nextScore;
          setBest(nextScore);
          writeBest("snake", nextScore);
        }
        const nf = spawnFood(nextBody);
        foodRef.current = nf;
        setFood(nf);
      } else {
        nextBody.pop();
      }
      snakeRef.current = nextBody;
      setSnake(nextBody);
    }, speedMs);
    return () => window.clearInterval(id);
  }, [running, gameOver, speedMs, spawnFood]);

  void dir;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300/30 bg-slate-900/75 px-4 py-3 text-xs text-white shadow-lg backdrop-blur">
        <span>Score: <strong className="font-mono text-cyan-300 text-sm">{score}</strong></span>
        <span className="inline-flex items-center gap-1 text-amber-300"><Trophy className="h-3.5 w-3.5" /> Best: <strong className="font-mono">{best}</strong></span>
        <select value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} className="rounded-lg border border-white/25 bg-slate-800 px-2 py-1 text-[11px] text-white">
          <option value={190}>Chill</option>
          <option value={145}>Normal</option>
          <option value={95}>Fast</option>
        </select>
      </div>

      {/* Bright arcade checkerboard board — 100% visible on load */}
      <div
        className="relative mx-auto aspect-square w-full max-w-[348px] overflow-hidden rounded-2xl border-2 border-cyan-400/50 p-2 shadow-2xl"
        style={{ background: "linear-gradient(135deg, #0B2545 0%, #134074 55%, #0F3460 100%)" }}
      >
        <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)`, gridTemplateRows: `repeat(${GRID}, 1fr)` }}>
          {Array.from({ length: GRID * GRID }).map((_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const isHead = snake[0][0] === x && snake[0][1] === y;
            const bodyIdx = snake.slice(1).findIndex(([bx, by]) => bx === x && by === y);
            const isBody = bodyIdx !== -1;
            const isFood = food[0] === x && food[1] === y;
            const isEven = (x + y) % 2 === 0;
            return (
              <div key={idx} className="p-[1px]">
                <div
                  className={`relative flex h-full w-full items-center justify-center transition-all duration-75 ${
                    isHead
                      ? "rounded-[6px] bg-gradient-to-br from-cyan-300 to-emerald-400 shadow-[0_0_10px_rgba(34,211,238,0.85)]"
                      : isBody
                        ? "rounded-[5px] bg-gradient-to-br from-cyan-400 to-emerald-500/90"
                        : isFood
                          ? "rounded-full bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_0_12px_rgba(251,191,36,0.9)]"
                          : isEven
                            ? "rounded-[3px] bg-sky-400/20"
                            : "rounded-[3px] bg-emerald-400/15"
                  }`}
                >
                  {isHead && (
                    <div className="flex gap-[2px]">
                      <span className="h-[3px] w-[3px] rounded-full bg-slate-950" />
                      <span className="h-[3px] w-[3px] rounded-full bg-slate-950" />
                    </div>
                  )}
                  {isFood && <span className="h-1.5 w-1.5 rounded-full bg-yellow-100/90" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact floating bottom Start / Play Again bar — NEVER blocks the game board */}
        {(!running || gameOver) && (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-xl border border-white/25 bg-slate-950/85 px-3.5 py-2.5 shadow-xl backdrop-blur">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-white truncate">
                {gameOver ? `Game Over · Score ${score}` : "Cyber Grid Snake"}
              </p>
              <p className="text-[10px] text-sky-200 truncate">Arrow keys / WASD or D-Pad</p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow"
            >
              <Play className="h-3.5 w-3.5" />
              {gameOver ? "Play Again" : "Start"}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setRunning((r) => !r)} disabled={gameOver} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? "Pause" : "Resume"}
          </button>
          <button type="button" onClick={reset} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-white">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span />
          <button type="button" onClick={() => changeDir([0, -1])} className="cursor-pointer rounded-lg border border-cyan-300/30 bg-slate-900/80 p-2 text-cyan-200 hover:bg-slate-800" aria-label="Up"><ArrowUp className="h-4 w-4" /></button>
          <span />
          <button type="button" onClick={() => changeDir([-1, 0])} className="cursor-pointer rounded-lg border border-cyan-300/30 bg-slate-900/80 p-2 text-cyan-200 hover:bg-slate-800" aria-label="Left"><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => changeDir([0, 1])} className="cursor-pointer rounded-lg border border-cyan-300/30 bg-slate-900/80 p-2 text-cyan-200 hover:bg-slate-800" aria-label="Down"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={() => changeDir([1, 0])} className="cursor-pointer rounded-lg border border-cyan-300/30 bg-slate-900/80 p-2 text-cyan-200 hover:bg-slate-800" aria-label="Right"><ArrowRight className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}

// ── 2. MEMORY FLIP MATCH ─────────────────────────────────────────────────────
const SYMBOLS = ["⚡", "🚀", "💎", "🔥", "🎯", "🌙", "🎧", "🧩"];

function MemoryGame() {
  const [pairs, setPairs] = useState<6 | 8>(6);
  const buildDeck = (count: number) =>
    [...SYMBOLS.slice(0, count), ...SYMBOLS.slice(0, count)]
      .sort(() => Math.random() - 0.5)
      .map((symbol, idx) => ({ id: idx, symbol }));

  const [deck, setDeck] = useState(() => buildDeck(6));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState(() => readBest("memory"));

  const flipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const restart = (nextPairs: 6 | 8 = pairs) => {
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    setPairs(nextPairs);
    setDeck(buildDeck(nextPairs));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
  };

  const flipCard = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx) || matched.includes(idx)) return;
    const next = [...flipped, idx];
    setFlipped(next);
    if (next.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      if (deck[next[0]].symbol === deck[next[1]].symbol) {
        const newMatched = [...matched, next[0], next[1]];
        setMatched(newMatched);
        setFlipped([]);
        if (newMatched.length === deck.length && (bestMoves === 0 || nextMoves < bestMoves)) {
          setBestMoves(nextMoves);
          writeBest("memory", nextMoves);
        }
      } else {
        if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = window.setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const won = matched.length === deck.length;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-300/30 bg-slate-900/75 px-4 py-3 text-xs text-white shadow-lg">
        <span>Moves: <strong className="font-mono text-violet-300 text-sm">{moves}</strong></span>
        <span>Pairs: <strong className="font-mono text-pink-300">{matched.length / 2}/{pairs}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{bestMoves || "—"}</strong></span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => restart(6)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${pairs === 6 ? "bg-violet-500 text-white shadow" : "border border-white/25 bg-slate-900/60 text-slate-200"}`}>4×3 Easy</button>
          <button type="button" onClick={() => restart(8)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${pairs === 8 ? "bg-violet-500 text-white shadow" : "border border-white/25 bg-slate-900/60 text-slate-200"}`}>4×4 Hard</button>
        </div>
        <button type="button" onClick={() => restart()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-slate-900/60 px-3 py-1.5 text-xs font-semibold text-white">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      <div
        className="grid grid-cols-4 gap-3 rounded-2xl border border-violet-300/30 p-3.5 shadow-2xl"
        style={{ background: "linear-gradient(135deg, #2E1065 0%, #4C1D95 55%, #312E81 100%)" }}
      >
        {deck.map((card, idx) => {
          const isMatched = matched.includes(idx);
          const isUp = flipped.includes(idx) || isMatched;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              className={`aspect-square cursor-pointer rounded-xl border-2 text-2xl font-bold shadow-md transition-all ${
                isMatched
                  ? "border-emerald-300 bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_0_16px_rgba(52,211,153,0.65)]"
                  : isUp
                    ? "border-white bg-gradient-to-br from-white to-violet-50 text-slate-900"
                    : "border-white/30 bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white/90 hover:scale-[1.04]"
              }`}
            >
              {isUp ? card.symbol : "◆"}
            </button>
          );
        })}
      </div>
      {won && (
        <div className="rounded-xl border border-emerald-300/60 bg-emerald-500/25 p-4 text-center text-xs font-bold text-white">
          Solved in {moves} moves!{" "}
          <button type="button" onClick={() => restart()} className="ml-2 cursor-pointer underline text-amber-200">Play again</button>
        </div>
      )}
    </div>
  );
}

// ── 3. TIC-TAC-TOE VS MINIMAX AI ─────────────────────────────────────────────
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board: (string | null)[]): { winner: string | null; line: number[] } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: [] };
}

function minimax(board: (string | null)[], isMax: boolean): number {
  const { winner } = checkWinner(board);
  if (winner === "O") return 10;
  if (winner === "X") return -10;
  if (board.every(Boolean)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = isMax ? "O" : "X";
      const val = minimax(board, !isMax);
      board[i] = null;
      best = isMax ? Math.max(best, val) : Math.min(best, val);
    }
  }
  return best;
}

function bestAiMove(board: (string | null)[]): number {
  let bestVal = -Infinity;
  let move = -1;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = "O";
      const val = minimax(board, false);
      board[i] = null;
      if (val > bestVal) {
        bestVal = val;
        move = i;
      }
    }
  }
  return move;
}

function TicTacToeGame() {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [vsAi, setVsAi] = useState(true);
  const [turn, setTurn] = useState<"X" | "O">("X");
  const [scores, setScores] = useState({ X: 0, O: 0, D: 0 });

  const { winner, line } = checkWinner(board);
  const isDraw = !winner && board.every(Boolean);

  const playCell = (idx: number) => {
    if (board[idx] || winner || isDraw) return;
    const next = [...board];
    next[idx] = turn;
    const check = checkWinner(next);
    if (check.winner) {
      setBoard(next);
      setScores((s) => ({ ...s, [check.winner as "X" | "O"]: s[check.winner as "X" | "O"] + 1 }));
      return;
    }
    if (next.every(Boolean)) {
      setBoard(next);
      setScores((s) => ({ ...s, D: s.D + 1 }));
      return;
    }
    if (vsAi && turn === "X") {
      const aiIdx = bestAiMove(next);
      if (aiIdx !== -1) next[aiIdx] = "O";
      const afterAi = checkWinner(next);
      setBoard(next);
      if (afterAi.winner) {
        setScores((s) => ({ ...s, O: s.O + 1 }));
      } else if (next.every(Boolean)) {
        setScores((s) => ({ ...s, D: s.D + 1 }));
      }
      setTurn("X");
    } else {
      setBoard(next);
      setTurn(turn === "X" ? "O" : "X");
    }
  };

  const resetBoard = () => {
    setBoard(Array(9).fill(null));
    setTurn("X");
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-white/20 bg-slate-900/70 p-1 text-xs">
          <button type="button" onClick={() => { setVsAi(true); resetBoard(); }} className={`cursor-pointer rounded px-3 py-1 font-bold ${vsAi ? "bg-emerald-400 text-slate-950" : "text-slate-200"}`}>vs Smart AI</button>
          <button type="button" onClick={() => { setVsAi(false); resetBoard(); }} className={`cursor-pointer rounded px-3 py-1 font-bold ${!vsAi ? "bg-emerald-400 text-slate-950" : "text-slate-200"}`}>2 Players</button>
        </div>
        <button type="button" onClick={resetBoard} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-white">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-teal-300/30 bg-slate-900/75 p-3 text-center text-xs text-white">
        <div>X Wins: <strong className="font-mono text-sky-300">{scores.X}</strong></div>
        <div>Draws: <strong className="font-mono text-slate-200">{scores.D}</strong></div>
        <div>O Wins: <strong className="font-mono text-amber-300">{scores.O}</strong></div>
      </div>
      <div
        className="grid grid-cols-3 gap-3 rounded-2xl border-2 border-teal-300/40 p-3.5 shadow-2xl"
        style={{ background: "linear-gradient(135deg, #064E3B 0%, #0F766E 55%, #1E293B 100%)" }}
      >
        {board.map((val, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => playCell(idx)}
            className={`aspect-square cursor-pointer rounded-xl border-2 font-display text-4xl font-extrabold shadow-inner transition-all ${
              line.includes(idx)
                ? "border-emerald-300 bg-emerald-400/35 text-white shadow-[0_0_18px_rgba(52,211,153,0.75)]"
                : val
                  ? "border-white/30 bg-slate-900/70"
                  : "border-white/25 bg-white/15 hover:bg-white/25"
            } ${val === "X" ? "text-sky-300" : "text-amber-300"}`}
          >
            {val}
          </button>
        ))}
      </div>
      <p className="text-center text-xs font-bold text-emerald-200">
        {winner ? `${winner} wins this round!` : isDraw ? "Draw game." : `Current Turn: ${turn}`}
      </p>
    </div>
  );
}

// ── 4. 2048 NUMBER MERGE ─────────────────────────────────────────────────────
function Game2048() {
  const empty = () => Array.from({ length: 4 }, () => Array(4).fill(0));
  const addRandom = (g: number[][]): number[][] => {
    const spots: [number, number][] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) if (g[r][c] === 0) spots.push([r, c]);
    }
    if (!spots.length) return g;
    const [rr, cc] = spots[Math.floor(Math.random() * spots.length)];
    const copy = g.map((row) => [...row]);
    copy[rr][cc] = Math.random() < 0.9 ? 2 : 4;
    return copy;
  };

  const [grid, setGrid] = useState<number[][]>(() => addRandom(addRandom(empty())));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => readBest("game2048"));

  const gridRef = useRef<number[][]>(grid);
  const scoreRef = useRef(0);
  const bestRef = useRef(best);
  const [noMoves, setNoMoves] = useState(false);

  useEffect(() => { bestRef.current = best; }, [best]);

  const hasAvailableMoves = (g: number[][]) => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (g[r][c] === 0) return true;
        if (c < 3 && g[r][c] === g[r][c + 1]) return true;
        if (r < 3 && g[r][c] === g[r + 1][c]) return true;
      }
    }
    return false;
  };

  const slideRow = (row: number[]): { out: number[]; gained: number } => {
    const nums = row.filter((n) => n !== 0);
    let gained = 0;
    const merged: number[] = [];
    for (let i = 0; i < nums.length; i++) {
      if (nums[i] === nums[i + 1]) {
        const val = nums[i] * 2;
        merged.push(val);
        gained += val;
        i++;
      } else {
        merged.push(nums[i]);
      }
    }
    while (merged.length < 4) merged.push(0);
    return { out: merged, gained };
  };

  const move = useCallback((dir: "L" | "R" | "U" | "D") => {
    const prev = gridRef.current;
    let gainedTotal = 0;
    const next = empty();
    let changed = false;

    if (dir === "L" || dir === "R") {
      for (let r = 0; r < 4; r++) {
        const line = dir === "R" ? [...prev[r]].reverse() : prev[r];
        const { out, gained } = slideRow(line);
        gainedTotal += gained;
        next[r] = dir === "R" ? out.reverse() : out;
        if (next[r].some((v, i) => v !== prev[r][i])) changed = true;
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const col = [prev[0][c], prev[1][c], prev[2][c], prev[3][c]];
        const line = dir === "D" ? col.reverse() : col;
        const { out, gained } = slideRow(line);
        gainedTotal += gained;
        const finalCol = dir === "D" ? out.reverse() : out;
        for (let r = 0; r < 4; r++) {
          next[r][c] = finalCol[r];
          if (finalCol[r] !== prev[r][c]) changed = true;
        }
      }
    }
    if (!changed) return;
    const spawned = addRandom(next);
    gridRef.current = spawned;
    setGrid(spawned);
    setNoMoves(!hasAvailableMoves(spawned));
    if (gainedTotal > 0) {
      const ns = scoreRef.current + gainedTotal;
      scoreRef.current = ns;
      setScore(ns);
      if (ns > bestRef.current) {
        bestRef.current = ns;
        setBest(ns);
        writeBest("game2048", ns);
      }
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); move("L"); }
      if (e.key === "ArrowRight") { e.preventDefault(); move("R"); }
      if (e.key === "ArrowUp") { e.preventDefault(); move("U"); }
      if (e.key === "ArrowDown") { e.preventDefault(); move("D"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  // Classic warm, high-contrast 2048 tile palette
  const tileStyle = (v: number): { bg: string; color: string } => {
    const map: Record<number, { bg: string; color: string }> = {
      0: { bg: "#CDC1B4", color: "transparent" },
      2: { bg: "#EEE4DA", color: "#776E65" },
      4: { bg: "#EDE0C8", color: "#776E65" },
      8: { bg: "#F2B179", color: "#FFFFFF" },
      16: { bg: "#F59563", color: "#FFFFFF" },
      32: { bg: "#F67C5F", color: "#FFFFFF" },
      64: { bg: "#F65E3B", color: "#FFFFFF" },
      128: { bg: "#EDCF72", color: "#FFFFFF" },
      256: { bg: "#EDCC61", color: "#FFFFFF" },
      512: { bg: "#EDC850", color: "#FFFFFF" },
      1024: { bg: "#0EA5E9", color: "#FFFFFF" },
      2048: { bg: "#8B5CF6", color: "#FFFFFF" },
    };
    return map[v] || { bg: "#1E293B", color: "#FFFFFF" };
  };

  const resetGame = () => {
    const g = addRandom(addRandom(empty()));
    gridRef.current = g;
    scoreRef.current = 0;
    setGrid(g);
    setScore(0);
    setNoMoves(false);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-amber-300/40 bg-slate-900/75 px-4 py-3 text-xs text-white">
        <span>Score: <strong className="font-mono text-amber-300 text-sm">{score}</strong></span>
        <span>Best: <strong className="font-mono text-emerald-300">{best}</strong></span>
        <button type="button" onClick={resetGame} className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1 font-bold text-slate-950">Reset</button>
      </div>
      <div className="relative grid grid-cols-4 gap-2.5 rounded-2xl p-3.5 shadow-2xl" style={{ backgroundColor: "#BBADA0" }}>
        {grid.flat().map((v, i) => {
          const st = tileStyle(v);
          return (
            <div
              key={i}
              className="flex aspect-square items-center justify-center rounded-xl font-mono text-xl font-extrabold shadow-sm transition-all"
              style={{ backgroundColor: st.bg, color: st.color }}
            >
              {v || ""}
            </div>
          );
        })}
        {noMoves && (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl bg-slate-950/90 px-4 py-3 text-white shadow-xl">
            <p className="font-display text-xs font-bold">No Moves Left · {score}</p>
            <button type="button" onClick={resetGame} className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">Play Again</button>
          </div>
        )}
      </div>
      <div className="flex justify-center gap-2">
        <button type="button" onClick={() => move("L")} className="cursor-pointer rounded-lg border border-amber-200/30 bg-slate-900/80 p-2.5 text-amber-200 hover:bg-slate-800" aria-label="Left"><ArrowLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("U")} className="cursor-pointer rounded-lg border border-amber-200/30 bg-slate-900/80 p-2.5 text-amber-200 hover:bg-slate-800" aria-label="Up"><ArrowUp className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("D")} className="cursor-pointer rounded-lg border border-amber-200/30 bg-slate-900/80 p-2.5 text-amber-200 hover:bg-slate-800" aria-label="Down"><ArrowDown className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("R")} className="cursor-pointer rounded-lg border border-amber-200/30 bg-slate-900/80 p-2.5 text-amber-200 hover:bg-slate-800" aria-label="Right"><ArrowRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

// ── 5. REACTION REFLEX LAB ───────────────────────────────────────────────────
function ReactionGame() {
  const [phase, setPhase] = useState<"idle" | "wait" | "go" | "early" | "result">("idle");
  const [times, setTimes] = useState<number[]>([]);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [bestMs, setBestMs] = useState(() => readBest("reaction"));
  const startRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const beginRound = () => {
    setPhase("wait");
    const delay = 1200 + Math.random() * 2400;
    timerRef.current = window.setTimeout(() => {
      startRef.current = performance.now();
      setPhase("go");
    }, delay);
  };

  const handleTap = () => {
    if (phase === "idle" || phase === "early" || phase === "result") {
      if (times.length >= 5) setTimes([]);
      beginRound();
      return;
    }
    if (phase === "wait") {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase("early");
      return;
    }
    if (phase === "go") {
      const ms = Math.round(performance.now() - startRef.current);
      setLastMs(ms);
      setTimes((prev) => [...prev.slice(-4), ms]);
      if (bestMs === 0 || ms < bestMs) {
        setBestMs(ms);
        writeBest("reaction", ms);
      }
      setPhase("result");
    }
  };

  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  const padGradient =
    phase === "go"
      ? "linear-gradient(135deg, #059669 0%, #10B981 55%, #0D9488 100%)"
      : phase === "wait"
        ? "linear-gradient(135deg, #B45309 0%, #F59E0B 100%)"
        : phase === "early"
          ? "linear-gradient(135deg, #9F1239 0%, #F43F5E 100%)"
          : phase === "result"
            ? "linear-gradient(135deg, #0369A1 0%, #0EA5E9 100%)"
            : "linear-gradient(135deg, #1D4ED8 0%, #4F46E5 100%)";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex justify-between rounded-xl border border-emerald-300/30 bg-slate-900/75 px-4 py-3 text-xs text-white">
        <span>Rounds: <strong className="font-mono">{times.length}/5</strong></span>
        <span>Avg: <strong className="font-mono text-cyan-300">{avg ? `${avg} ms` : "—"}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{bestMs ? `${bestMs} ms` : "—"}</strong></span>
      </div>
      <button
        type="button"
        onClick={handleTap}
        className="relative flex h-60 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-white/30 p-6 text-center text-white shadow-2xl transition-transform active:scale-[0.98]"
        style={{ background: padGradient }}
      >
        <div className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-white/25" />
        <div className="pointer-events-none absolute h-28 w-28 rounded-full border-2 border-white/35 bg-white/10" />
        <p className="relative z-10 font-display text-3xl font-extrabold drop-shadow">
          {phase === "idle" && "TAP TO START"}
          {phase === "wait" && "Wait for Green..."}
          {phase === "go" && "TAP NOW!"}
          {phase === "early" && "Too Early!"}
          {phase === "result" && `${lastMs} ms`}
        </p>
        <p className="relative z-10 mt-2 text-xs font-semibold text-white/90">
          {phase === "result" ? "Tap again for the next round" : phase === "early" ? "Tap to retry this round" : "Test your visual reflex speed"}
        </p>
      </button>

      {/* Mini visual bar chart of recent reaction times */}
      {times.length > 0 && (
        <div className="rounded-xl border border-white/15 bg-slate-900/70 p-4 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">Recent Reflex Times</p>
          <div className="flex items-end gap-2 h-16">
            {times.map((ms, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-cyan-500 to-emerald-400"
                  style={{ height: `${Math.max(18, Math.min(100, Math.round((ms / 600) * 100)))}%` }}
                />
                <span className="font-mono text-[10px] text-white">{ms}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── 6. ORBITAL METEOR DODGE (CANVAS) ─────────────────────────────────────────
function drawSpaceScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: number,
  px: number,
  meteors: { x: number; y: number; r: number }[]
) {
  // Deep indigo/purple/cyan nebula backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#1E1B4B");
  bg.addColorStop(0.55, "#312E81");
  bg.addColorStop(1, "#0C4A6E");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Planet horizon arc
  ctx.fillStyle = "rgba(14, 165, 233, 0.35)";
  ctx.beginPath();
  ctx.arc(w * 0.85, h + 28, 108, 0, Math.PI * 2);
  ctx.fill();

  // Bright starfield
  for (let s = 0; s < 26; s++) {
    const sx = (s * 53 + frame * 0.18) % w;
    const sy = (s * 41 + frame * 1.1) % h;
    ctx.fillStyle = s % 3 === 0 ? "rgba(255,255,255,0.92)" : "rgba(186,230,253,0.7)";
    ctx.fillRect(sx, sy, s % 4 === 0 ? 2.5 : 1.7, s % 4 === 0 ? 2.5 : 1.7);
  }

  // Fiery meteors with trails
  for (const m of meteors) {
    ctx.strokeStyle = "rgba(251, 146, 60, 0.65)";
    ctx.lineWidth = m.r * 0.85;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - m.r * 1.8);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();

    ctx.fillStyle = "#F97316";
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#FDE047";
    ctx.beginPath();
    ctx.arc(m.x - m.r * 0.25, m.y - m.r * 0.25, m.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player shuttle with glowing thruster flame
  const py = h - 38;
  ctx.fillStyle = "#F59E0B";
  ctx.beginPath();
  ctx.moveTo(px - 6, py + 10);
  ctx.lineTo(px + 6, py + 10);
  ctx.lineTo(px, py + 24 + (frame % 6));
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#38BDF8";
  ctx.beginPath();
  ctx.moveTo(px, py - 16);
  ctx.lineTo(px - 15, py + 12);
  ctx.lineTo(px + 15, py + 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#E0F2FE";
  ctx.beginPath();
  ctx.moveTo(px, py - 10);
  ctx.lineTo(px - 5, py + 6);
  ctx.lineTo(px + 5, py + 6);
  ctx.closePath();
  ctx.fill();
}

function MeteorDodgeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => readBest("meteordodge"));
  const [crashed, setCrashed] = useState(false);
  const playerXRef = useRef(160);
  const keysRef = useRef({ left: false, right: false });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keysRef.current.left = true;
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keysRef.current.left = false;
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keysRef.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Draw vivid preview scene immediately on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || running) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawSpaceScene(ctx, canvas.width, canvas.height, 12, canvas.width / 2, [
      { x: 88, y: 86, r: 14 },
      { x: 232, y: 128, r: 18 },
      { x: 162, y: 58, r: 10 },
    ]);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const meteors: { x: number; y: number; r: number; v: number }[] = [];
    let frame = 0;
    let pts = 0;
    let rafId = 0;
    playerXRef.current = canvas.width / 2;

    const loop = () => {
      frame++;
      if (keysRef.current.left) playerXRef.current -= 4.8;
      if (keysRef.current.right) playerXRef.current += 4.8;
      playerXRef.current = Math.max(18, Math.min(canvas.width - 18, playerXRef.current));

      if (frame % Math.max(18, 34 - Math.floor(pts / 20)) === 0) {
        meteors.push({
          x: 18 + Math.random() * (canvas.width - 36),
          y: -18,
          r: 9 + Math.random() * 11,
          v: 2.3 + Math.min(4.2, pts / 45) + Math.random() * 1.4,
        });
      }

      drawSpaceScene(ctx, canvas.width, canvas.height, frame, playerXRef.current, meteors);

      const px = playerXRef.current;
      const py = canvas.height - 38;
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.y += m.v;
        const dist = Math.hypot(m.x - px, m.y - py);
        if (dist < m.r + 11) {
          setRunning(false);
          setCrashed(true);
          if (pts > best) {
            setBest(pts);
            writeBest("meteordodge", pts);
          }
          return;
        }
        if (m.y > canvas.height + 24) {
          meteors.splice(i, 1);
          pts += 1;
          setScore(pts);
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [running, best]);

  const start = () => {
    setScore(0);
    setCrashed(false);
    setRunning(true);
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-sky-300/30 bg-slate-900/75 px-4 py-3 text-xs text-white">
        <span>Dodged: <strong className="font-mono text-sky-300 text-sm">{score}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{best}</strong></span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-sky-400/50 shadow-2xl">
        <canvas ref={canvasRef} width={320} height={320} className="block w-full h-auto" />
        {/* Compact floating bottom launch bar — keeps full space scene visible */}
        {!running && (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-xl border border-white/25 bg-slate-950/85 px-3.5 py-2.5 shadow-xl backdrop-blur">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-white truncate">
                {crashed ? `Hit! Score ${score}` : "Orbital Meteor Dodge"}
              </p>
              <p className="text-[10px] text-sky-200 truncate">Arrows / A-D or buttons below</p>
            </div>
            <button
              type="button"
              onClick={start}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-400 to-cyan-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow"
            >
              <Play className="h-3.5 w-3.5" /> {crashed ? "Fly Again" : "Launch"}
            </button>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={() => { keysRef.current.left = true; }}
          onPointerUp={() => { keysRef.current.left = false; }}
          onPointerLeave={() => { keysRef.current.left = false; }}
          className="cursor-pointer rounded-xl border border-sky-300/35 bg-slate-900/80 py-3 text-xs font-bold text-sky-200 hover:bg-slate-800"
        >
          ← Left
        </button>
        <button
          type="button"
          onPointerDown={() => { keysRef.current.right = true; }}
          onPointerUp={() => { keysRef.current.right = false; }}
          onPointerLeave={() => { keysRef.current.right = false; }}
          className="cursor-pointer rounded-xl border border-sky-300/35 bg-slate-900/80 py-3 text-xs font-bold text-sky-200 hover:bg-slate-800"
        >
          Right →
        </button>
      </div>
    </div>
  );
}

export function GameDemoRunner({ demoKey }: GameDemoRunnerProps) {
  return (
    <div
      className="min-h-[560px] px-4 py-8 text-white"
      style={{ background: "linear-gradient(135deg, #102145 0%, #1B1440 50%, #0F2537 100%)" }}
    >
      <div className="mb-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/40 bg-slate-900/60 px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200 backdrop-blur">
          <Sparkles className="h-3 w-3" />
          Concept Demo · Playable Browser Game
        </span>
      </div>
      {demoKey === "snake" && <SnakeGame />}
      {demoKey === "memory" && <MemoryGame />}
      {demoKey === "tictactoe" && <TicTacToeGame />}
      {demoKey === "game2048" && <Game2048 />}
      {demoKey === "reaction" && <ReactionGame />}
      {demoKey === "meteordodge" && <MeteorDodgeGame />}
      <footer className="mx-auto mt-8 max-w-md space-y-2 border-t border-white/15 pt-4 text-center">
        <p className="text-[11px] text-sky-200/80">
          High scores are stored locally in your browser via localStorage.
        </p>
        <DemoCredit tone="dark" compact />
      </footer>
    </div>
  );
}
