import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy } from "lucide-react";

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
  const [snake, setSnake] = useState<[number, number][]>([[7, 7], [6, 7], [5, 7]]);
  const [dir, setDir] = useState<[number, number]>([1, 0]);
  const dirRef = useRef<[number, number]>([1, 0]);
  const [food, setFood] = useState<[number, number]>([10, 5]);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [speedMs, setSpeedMs] = useState(145);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => readBest("snake"));

  const snakeRef = useRef<[number, number][]>([[7, 7], [6, 7], [5, 7]]);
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
    const init: [number, number][] = [[7, 7], [6, 7], [5, 7]];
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0E18] px-4 py-3 text-xs">
        <span>Score: <strong className="font-mono text-[#00D4FF]">{score}</strong></span>
        <span className="inline-flex items-center gap-1 text-amber-300"><Trophy className="h-3.5 w-3.5" /> Best: <strong className="font-mono">{best}</strong></span>
        <select value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} className="rounded border border-white/15 bg-[#05050A] px-2 py-1 text-[11px]">
          <option value={190}>Chill</option>
          <option value={145}>Normal</option>
          <option value={95}>Fast</option>
        </select>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[336px] rounded-xl border border-[#00D4FF]/30 bg-[#060812] p-1">
        <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)`, gridTemplateRows: `repeat(${GRID}, 1fr)` }}>
          {Array.from({ length: GRID * GRID }).map((_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const isHead = snake[0][0] === x && snake[0][1] === y;
            const isBody = snake.slice(1).some(([bx, by]) => bx === x && by === y);
            const isFood = food[0] === x && food[1] === y;
            return (
              <div key={idx} className="p-[1px]">
                <div
                  className={`h-full w-full rounded-[3px] ${
                    isHead
                      ? "bg-[#00D4FF]"
                      : isBody
                        ? "bg-[#00D4FF]/55"
                        : isFood
                          ? "rounded-full bg-[#F59E0B]"
                          : "bg-white/[0.03]"
                  }`}
                />
              </div>
            );
          })}
        </div>
        {(!running || gameOver) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-black/70 text-center p-4">
            <p className="font-display text-lg font-bold text-[#F4F6FB]">
              {gameOver ? `Game Over · ${score}` : "Cyber Grid Snake"}
            </p>
            <p className="mt-1 text-xs text-[#98A0B8]">Arrow keys / WASD or buttons below</p>
            <button type="button" onClick={reset} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]">
              <Play className="h-3.5 w-3.5" /> {gameOver ? "Play Again" : "Start Game"}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setRunning((r) => !r)} disabled={gameOver} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs disabled:opacity-40">
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? "Pause" : "Resume"}
          </button>
          <button type="button" onClick={reset} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span />
          <button type="button" onClick={() => changeDir([0, -1])} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2" aria-label="Up"><ArrowUp className="h-4 w-4" /></button>
          <span />
          <button type="button" onClick={() => changeDir([-1, 0])} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2" aria-label="Left"><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => changeDir([0, 1])} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2" aria-label="Down"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" onClick={() => changeDir([1, 0])} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2" aria-label="Right"><ArrowRight className="h-4 w-4" /></button>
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0C0E18] px-4 py-3 text-xs">
        <span>Moves: <strong className="font-mono text-[#00D4FF]">{moves}</strong></span>
        <span>Pairs: <strong className="font-mono">{matched.length / 2}/{pairs}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{bestMoves || "—"}</strong></span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => restart(6)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs ${pairs === 6 ? "bg-[#8B5CF6] text-white" : "border border-white/15 text-[#98A0B8]"}`}>4×3 Easy</button>
          <button type="button" onClick={() => restart(8)} className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs ${pairs === 8 ? "bg-[#8B5CF6] text-white" : "border border-white/15 text-[#98A0B8]"}`}>4×4 Hard</button>
        </div>
        <button type="button" onClick={() => restart()} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {deck.map((card, idx) => {
          const isUp = flipped.includes(idx) || matched.includes(idx);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              className={`aspect-square cursor-pointer rounded-xl border text-2xl transition-all ${
                matched.includes(idx)
                  ? "border-emerald-400/50 bg-emerald-500/15"
                  : isUp
                    ? "border-[#8B5CF6] bg-[#1D1633]"
                    : "border-white/15 bg-[#0C0E18] hover:border-[#8B5CF6]/60"
              }`}
            >
              {isUp ? card.symbol : "?"}
            </button>
          );
        })}
      </div>
      {won && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-center text-xs text-emerald-300">
          Solved in {moves} moves!{" "}
          <button type="button" onClick={() => restart()} className="ml-2 cursor-pointer underline font-semibold">Play again</button>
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
        <div className="inline-flex rounded-lg border border-white/15 bg-[#0C0E18] p-1 text-xs">
          <button type="button" onClick={() => { setVsAi(true); resetBoard(); }} className={`cursor-pointer rounded px-3 py-1 ${vsAi ? "bg-[#10B981] text-[#05050A] font-semibold" : "text-[#98A0B8]"}`}>vs Smart AI</button>
          <button type="button" onClick={() => { setVsAi(false); resetBoard(); }} className={`cursor-pointer rounded px-3 py-1 ${!vsAi ? "bg-[#10B981] text-[#05050A] font-semibold" : "text-[#98A0B8]"}`}>2 Players</button>
        </div>
        <button type="button" onClick={resetBoard} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#0C0E18] p-3 text-center text-xs">
        <div>X Wins: <strong className="font-mono text-[#00D4FF]">{scores.X}</strong></div>
        <div>Draws: <strong className="font-mono">{scores.D}</strong></div>
        <div>O Wins: <strong className="font-mono text-[#F59E0B]">{scores.O}</strong></div>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {board.map((val, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => playCell(idx)}
            className={`aspect-square cursor-pointer rounded-xl border font-display text-3xl font-bold transition-colors ${
              line.includes(idx)
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                : "border-white/15 bg-[#0C0E18] hover:border-[#00D4FF]/60"
            } ${val === "X" ? "text-[#00D4FF]" : "text-[#F59E0B]"}`}
          >
            {val}
          </button>
        ))}
      </div>
      <p className="text-center text-xs text-[#98A0B8]">
        {winner ? `${winner} wins this round!` : isDraw ? "Draw game." : `Turn: ${turn}`}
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

  const tileStyle = (v: number) => {
    if (!v) return "bg-white/5 text-transparent";
    if (v <= 4) return "bg-white/15 text-[#F4F6FB]";
    if (v <= 16) return "bg-[#38BDF8]/30 text-[#F4F6FB]";
    if (v <= 64) return "bg-[#8B5CF6]/40 text-white";
    if (v <= 256) return "bg-[#F59E0B]/45 text-white";
    return "bg-[#00D4FF] text-[#05050A]";
  };

  return (
    <div className="mx-auto max-w-sm space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0C0E18] px-4 py-3 text-xs">
        <span>Score: <strong className="font-mono text-[#F59E0B]">{score}</strong></span>
        <span>Best: <strong className="font-mono text-emerald-400">{best}</strong></span>
        <button type="button" onClick={() => { const g = addRandom(addRandom(empty())); gridRef.current = g; scoreRef.current = 0; setGrid(g); setScore(0); setNoMoves(false); }} className="cursor-pointer rounded border border-white/15 px-2.5 py-1">Reset</button>
      </div>
      <div className="relative grid grid-cols-4 gap-2 rounded-2xl border border-white/10 bg-[#0C0E18] p-3">
        {grid.flat().map((v, i) => (
          <div key={i} className={`flex aspect-square items-center justify-center rounded-xl font-mono text-lg font-bold transition-all ${tileStyle(v)}`}>
            {v || "."}
          </div>
        ))}
        {noMoves && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/75 p-4 text-center">
            <p className="font-display text-lg font-bold text-[#F4F6FB]">No Moves Left · {score}</p>
            <button type="button" onClick={() => { const g = addRandom(addRandom(empty())); gridRef.current = g; scoreRef.current = 0; setGrid(g); setScore(0); setNoMoves(false); }} className="mt-3 cursor-pointer rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#05050A]">Play Again</button>
          </div>
        )}
      </div>
      <div className="flex justify-center gap-2">
        <button type="button" onClick={() => move("L")} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2.5" aria-label="Left"><ArrowLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("U")} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2.5" aria-label="Up"><ArrowUp className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("D")} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2.5" aria-label="Down"><ArrowDown className="h-4 w-4" /></button>
        <button type="button" onClick={() => move("R")} className="cursor-pointer rounded-lg border border-white/15 bg-[#0C0E18] p-2.5" aria-label="Right"><ArrowRight className="h-4 w-4" /></button>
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

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex justify-between rounded-xl border border-white/10 bg-[#0C0E18] px-4 py-3 text-xs">
        <span>Rounds: <strong className="font-mono">{times.length}/5</strong></span>
        <span>Avg: <strong className="font-mono text-[#00D4FF]">{avg ? `${avg} ms` : "—"}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{bestMs ? `${bestMs} ms` : "—"}</strong></span>
      </div>
      <button
        type="button"
        onClick={handleTap}
        className={`flex h-56 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border p-6 text-center transition-colors ${
          phase === "go"
            ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
            : phase === "wait"
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : phase === "early"
                ? "border-rose-400/60 bg-rose-500/15 text-rose-200"
                : "border-white/15 bg-[#0C0E18] text-[#F4F6FB]"
        }`}
      >
        <p className="font-display text-2xl font-bold">
          {phase === "idle" && "Click to Start"}
          {phase === "wait" && "Wait for Green..."}
          {phase === "go" && "TAP NOW!"}
          {phase === "early" && "Too Early! Click to retry"}
          {phase === "result" && `${lastMs} ms`}
        </p>
        <p className="mt-2 text-xs opacity-80">
          {phase === "result" ? "Click again for next round" : "Test your visual reflex speed"}
        </p>
      </button>
    </div>
  );
}

// ── 6. ORBITAL METEOR DODGE (CANVAS) ─────────────────────────────────────────
function MeteorDodgeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => readBest("meteordodge"));
  const [crashed, setCrashed] = useState(false);
  const playerXRef = useRef(150);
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
      playerXRef.current = Math.max(16, Math.min(canvas.width - 16, playerXRef.current));

      if (frame % Math.max(18, 34 - Math.floor(pts / 20)) === 0) {
        meteors.push({
          x: 16 + Math.random() * (canvas.width - 32),
          y: -16,
          r: 8 + Math.random() * 10,
          v: 2.3 + Math.min(4.2, pts / 45) + Math.random() * 1.4,
        });
      }

      ctx.fillStyle = "#060812";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle starfield
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      for (let s = 0; s < 14; s++) {
        ctx.fillRect((s * 53 + frame * 0.2) % canvas.width, (s * 41 + frame) % canvas.height, 1.5, 1.5);
      }

      // Shuttle
      const px = playerXRef.current;
      const py = canvas.height - 28;
      ctx.fillStyle = "#00D4FF";
      ctx.beginPath();
      ctx.moveTo(px, py - 14);
      ctx.lineTo(px - 12, py + 10);
      ctx.lineTo(px + 12, py + 10);
      ctx.closePath();
      ctx.fill();

      // Meteors
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.y += m.v;
        ctx.fillStyle = "#F59E0B";
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();

        const dist = Math.hypot(m.x - px, m.y - py);
        if (dist < m.r + 10) {
          setRunning(false);
          setCrashed(true);
          if (pts > best) {
            setBest(pts);
            writeBest("meteordodge", pts);
          }
          return;
        }
        if (m.y > canvas.height + 20) {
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
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0C0E18] px-4 py-3 text-xs">
        <span>Dodged: <strong className="font-mono text-[#38BDF8]">{score}</strong></span>
        <span className="text-amber-300">Best: <strong className="font-mono">{best}</strong></span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-[#060812]">
        <canvas ref={canvasRef} width={320} height={320} className="block w-full h-auto" />
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 p-4 text-center">
            <p className="font-display text-lg font-bold text-[#F4F6FB]">
              {crashed ? `Hit! Score: ${score}` : "Orbital Meteor Dodge"}
            </p>
            <p className="mt-1 text-xs text-[#98A0B8]">Use Left/Right arrows or touch buttons</p>
            <button type="button" onClick={start} className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#05050A]">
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
          className="cursor-pointer rounded-xl border border-white/15 bg-[#0C0E18] py-3 text-xs font-semibold"
        >
          ← Left
        </button>
        <button
          type="button"
          onPointerDown={() => { keysRef.current.right = true; }}
          onPointerUp={() => { keysRef.current.right = false; }}
          onPointerLeave={() => { keysRef.current.right = false; }}
          className="cursor-pointer rounded-xl border border-white/15 bg-[#0C0E18] py-3 text-xs font-semibold"
        >
          Right →
        </button>
      </div>
    </div>
  );
}

export function GameDemoRunner({ demoKey }: GameDemoRunnerProps) {
  return (
    <div className="min-h-full bg-[#05050A] px-4 py-8 text-[#F4F6FB]">
      <div className="mb-6 text-center">
        <span className="inline-block rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
          Concept Demo · Playable Browser Game
        </span>
      </div>
      {demoKey === "snake" && <SnakeGame />}
      {demoKey === "memory" && <MemoryGame />}
      {demoKey === "tictactoe" && <TicTacToeGame />}
      {demoKey === "game2048" && <Game2048 />}
      {demoKey === "reaction" && <ReactionGame />}
      {demoKey === "meteordodge" && <MeteorDodgeGame />}
      <p className="mt-8 text-center text-[11px] text-[#98A0B8]">
        High scores are stored locally in your browser via localStorage.
      </p>
    </div>
  );
}
