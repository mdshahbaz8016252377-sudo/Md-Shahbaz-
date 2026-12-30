import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { Language, PortfolioItem } from "../types";
import { pick, safeHref } from "../lib/format";
import { DemoCredit } from "../demos/DemoCredit";
import { ErrorBoundary } from "./ErrorBoundary";

const WebsiteDemoRunner = lazy(() =>
  import("../demos/WebsiteDemoRunner").then((m) => ({ default: m.WebsiteDemoRunner }))
);
const GameDemoRunner = lazy(() =>
  import("../demos/GameDemos").then((m) => ({ default: m.GameDemoRunner }))
);
const AppDemoRunner = lazy(() =>
  import("../demos/AppDemos").then((m) => ({ default: m.AppDemoRunner }))
);

type ViewportMode = "desktop" | "tablet" | "mobile";

interface DemoPreviewModalProps {
  item: PortfolioItem;
  items?: PortfolioItem[];
  lang: Language;
  onClose: () => void;
  onSelectItem?: (nextItem: PortfolioItem) => void;
  onRequestSimilar: (title: string) => void;
}

export function DemoPreviewModal({
  item,
  items,
  lang,
  onClose,
  onSelectItem,
  onRequestSimilar,
}: DemoPreviewModalProps) {
  const [viewport, setViewport] = useState<ViewportMode>(
    item.demoType === "APP" ? "mobile" : "desktop"
  );
  const [resetTick, setResetTick] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  // Adjust default viewport when switching across different demo types via Prev / Next
  useEffect(() => {
    setViewport(item.demoType === "APP" ? "mobile" : "desktop");
    setResetTick(0);
  }, [item.id, item.demoType]);

  const navList = useMemo(() => {
    if (items && items.length > 1) return items;
    return [item];
  }, [items, item]);

  const currentIdx = navList.findIndex((x) => x.id === item.id);
  const canNavigate = Boolean(onSelectItem && navList.length > 1 && currentIdx >= 0);

  const goPrev = useCallback(() => {
    if (!canNavigate || !onSelectItem) return;
    const nextIdx = (currentIdx - 1 + navList.length) % navList.length;
    onSelectItem(navList[nextIdx]);
  }, [canNavigate, onSelectItem, currentIdx, navList]);

  const goNext = useCallback(() => {
    if (!canNavigate || !onSelectItem) return;
    const nextIdx = (currentIdx + 1) % navList.length;
    onSelectItem(navList[nextIdx]);
  }, [canNavigate, onSelectItem, currentIdx, navList]);

  // Keep body scroll lock isolated to mount/unmount so re-renders never trap overflow="hidden".
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handlersRef = useRef({ onClose, goPrev, goNext, showInfo, canNavigate, demoType: item.demoType });
  handlersRef.current = { onClose, goPrev, goNext, showInfo, canNavigate, demoType: item.demoType };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlersRef.current;
      if (e.key === "Escape") {
        if (h.showInfo) {
          setShowInfo(false);
        } else {
          h.onClose();
        }
        return;
      }
      // Keep arrow keys free for typing and playable games (Snake, 2048, Meteor Dodge)
      if (!h.canNavigate || h.demoType === "GAME") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        h.goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        h.goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const widthClass =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
        ? "max-w-[768px]"
        : "max-w-full";

  const viewportLabel =
    viewport === "mobile"
      ? "Mobile · 390px"
      : viewport === "tablet"
        ? "Tablet · 768px"
        : "Desktop · Full";

  const extHref = safeHref(item.liveUrl);

  return (
    <div
      className={`fixed inset-0 z-[60] flex flex-col bg-slate-950/90 backdrop-blur-md ${
        isFullscreen ? "p-0" : "sm:p-3"
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={pick(lang, item.titleEn, item.titleHi)}
    >
      <div
        className={`flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#111827] shadow-2xl ${
          isFullscreen ? "" : "sm:rounded-2xl sm:border sm:border-white/15"
        }`}
      >
        {/* Top Preview Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080A12] px-2.5 py-2 sm:px-4 sm:py-3">
          {/* Left: Prev / Title / Next */}
          <div className="min-w-[180px] flex items-center gap-2 sm:gap-3 flex-1">
            {canNavigate && (
              <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#05050A] p-0.5">
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#98A0B8] hover:bg-white/10 hover:text-[#F4F6FB]"
                  aria-label="Previous demo"
                  title="Previous demo"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1.5 font-mono text-[10px] text-[#98A0B8] whitespace-nowrap">
                  {currentIdx + 1}/{navList.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#98A0B8] hover:bg-white/10 hover:text-[#F4F6FB]"
                  aria-label="Next demo"
                  title="Next demo"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate font-display text-xs font-bold text-[#F4F6FB] sm:text-sm">
                  {pick(lang, item.titleEn, item.titleHi)}
                </p>
                {item.isConceptDemo && (
                  <span className="shrink-0 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300 sm:px-2 sm:text-[10px]">
                    {pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
                  </span>
                )}
              </div>
              <p className="truncate text-[10px] text-[#98A0B8] sm:text-[11px]">
                {viewportLabel} ·{" "}
                {item.isConceptDemo
                  ? pick(
                      lang,
                      "Local interactive preview — no real orders or payments.",
                      "लोकल इंटरएक्टिव प्रीव्यू — कोई वास्तविक भुगतान या डेटा नहीं।"
                    )
                  : item.category}
              </p>
            </div>
          </div>

          {/* Center: Viewport Switcher */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#05050A] p-1">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:py-1.5 ${
                viewport === "desktop" ? "bg-[#00D4FF] text-[#05050A]" : "text-[#98A0B8] hover:text-[#F4F6FB]"
              }`}
              aria-label="Desktop preview"
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("tablet")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:py-1.5 ${
                viewport === "tablet" ? "bg-[#00D4FF] text-[#05050A]" : "text-[#98A0B8] hover:text-[#F4F6FB]"
              }`}
              aria-label="Tablet preview"
            >
              <Tablet className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">768px</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium sm:px-2.5 sm:py-1.5 ${
                viewport === "mobile" ? "bg-[#00D4FF] text-[#05050A]" : "text-[#98A0B8] hover:text-[#F4F6FB]"
              }`}
              aria-label="Mobile preview"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">390px</span>
            </button>
          </div>

          {/* Right: Info, Reset, Fullscreen, CTA, Close */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowInfo((v) => !v)}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border text-xs transition-colors ${
                showInfo
                  ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                  : "border-white/15 text-[#F4F6FB] hover:border-[#00D4FF]"
              }`}
              aria-label="Toggle demo info"
              title="Demo info & tech stack"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setResetTick((t) => t + 1)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-2.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
              title="Reset demo state"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{pick(lang, "Reset", "रीसेट")}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#F4F6FB] hover:border-[#00D4FF] sm:inline-flex"
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen preview"}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onRequestSimilar(pick(lang, item.titleEn, item.titleHi))}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-2.5 text-[11px] font-semibold text-[#05050A] sm:px-3 sm:text-xs"
            >
              <span className="hidden sm:inline">{pick(lang, "Request Similar Build", "ऐसा प्रोजेक्ट बनवाएं")}</span>
              <span className="sm:hidden">{pick(lang, "Quote", "कोटेशन")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 text-[#F4F6FB] hover:border-rose-400 hover:text-rose-300"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Info & Tech Stack Strip */}
        {showInfo && (
          <div className="shrink-0 border-b border-white/10 bg-[#0C0E18] px-4 py-3 text-xs text-[#C7CDD9]">
            <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5 max-w-2xl">
                <p className="font-semibold text-[#F4F6FB]">
                  {item.category}
                  {item.demoType ? ` · ${item.demoType}` : ""}
                  {item.demoKey ? ` (${item.demoKey})` : ""}
                </p>
                <p className="leading-relaxed text-[#98A0B8]">
                  {pick(lang, item.summaryEn, item.summaryHi)}
                </p>
                {item.demoType === "GAME" && (
                  <p className="text-[11px] text-amber-300">
                    {pick(
                      lang,
                      "Tip: Arrow keys / WASD control games directly (toolbar arrow shortcuts are disabled during gameplay). Touch buttons are included below the game board.",
                      "सुझाव: गेम के दौरान तीर बटन / WASD सीधे गेम को नियंत्रित करते हैं। मोबाइल के लिए नीचे टच बटन दिए गए हैं।"
                    )}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                {item.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-white/15 bg-[#05050A] px-2 py-0.5 font-mono text-[10px] text-[#00D4FF]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
            <div className="mx-auto mt-3 flex max-w-6xl justify-center border-t border-white/10 pt-2.5 sm:justify-start">
              <DemoCredit tone="dark" compact />
            </div>
          </div>
        )}

        {/* Scrollable Preview Frame */}
        <div
          className="studio-grid min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2 sm:p-5"
          style={{
            backgroundColor: "#111827",
            backgroundImage:
              "radial-gradient(circle at 20% 0%, rgba(0,212,255,0.12), transparent 45%), radial-gradient(circle at 85% 100%, rgba(139,92,246,0.14), transparent 45%)",
          }}
        >
          <div
            key={`${item.id}-${resetTick}`}
            className={`mx-auto min-h-[600px] w-full transition-all duration-200 ${widthClass} ${
              viewport !== "desktop"
                ? "overflow-hidden rounded-2xl border-2 border-slate-600/80 bg-white shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
                : "overflow-hidden rounded-xl border border-white/15 bg-[#0F172A] shadow-[0_24px_80px_rgba(0,0,0,0.38)]"
            }`}
          >
            {/* Device Frame Top Bar on Tablet / Mobile */}
            {viewport !== "desktop" && (
              <div className="flex items-center justify-between border-b border-slate-700 bg-slate-900 px-3.5 py-2 text-[10px] font-mono text-slate-300">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span>{viewport === "mobile" ? "390px · Mobile Frame" : "768px · Tablet Frame"}</span>
                <span className="font-semibold text-sky-300">{item.demoType || "DEMO"}</span>
              </div>
            )}

            {/* Container query scope wrapped in ErrorBoundary */}
            <div className="@container min-h-[560px] w-full">
              <ErrorBoundary
                resetKey={`${item.id}-${resetTick}`}
                fallbackTitle={pick(lang, "Demo preview could not render", "डेमो प्रीव्यू लोड नहीं हो सका")}
                fallbackMessage={pick(
                  lang,
                  "Click Retry to reload this interactive concept demo.",
                  "इस इंटरएक्टिव डेमो को पुनः लोड करने के लिए Retry पर क्लिक करें।"
                )}
                onReset={() => setResetTick((t) => t + 1)}
              >
                <Suspense
                  fallback={
                    <div className="flex min-h-[420px] items-center justify-center bg-[#0C0E18] p-8 text-xs text-[#98A0B8]">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#00D4FF]/30 border-t-[#00D4FF]" aria-hidden="true" />
                      <span className="ml-3">
                        {pick(lang, "Loading interactive demo...", "इंटरएक्टिव डेमो लोड हो रहा है...")}
                      </span>
                    </div>
                  }
                >
                  {item.demoType === "WEBSITE" && item.demoKey ? (
                    <WebsiteDemoRunner demoKey={item.demoKey} />
                  ) : item.demoType === "GAME" && item.demoKey ? (
                    <GameDemoRunner demoKey={item.demoKey} />
                  ) : item.demoType === "APP" && item.demoKey ? (
                    <AppDemoRunner demoKey={item.demoKey} />
                  ) : (
                  <div className="flex min-h-[420px] flex-col items-center justify-center bg-[#0C0E18] p-8 text-center space-y-4">
                    <p className="font-display text-xl font-bold text-[#F4F6FB]">
                      {pick(lang, item.titleEn, item.titleHi)}
                    </p>
                    <p className="max-w-md text-sm text-[#98A0B8]">
                      {pick(lang, item.summaryEn, item.summaryHi)}
                    </p>
                    {extHref && (
                      <a
                        href={extHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
                      >
                        {pick(lang, "Open External Site", "बाहरी साइट खोलें")}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}
                </Suspense>
              </ErrorBoundary>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
