import { useEffect, useState } from "react";
import { Gamepad2, Globe, Smartphone } from "lucide-react";
import type { Language, PortfolioItem } from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { getDemoRegistryEntry } from "../demos/demoRegistry";
import { DemoVisualArt } from "../demos/DemoVisualArt";

interface DemoThumbnailProps {
  item: PortfolioItem;
  lang: Language;
  onClick?: () => void;
}

export function DemoThumbnail({ item, lang, onClick }: DemoThumbnailProps) {
  const reg = getDemoRegistryEntry(item.demoKey);
  const rawUrl = item.thumbnailUrl || reg?.thumbnailUrl || "";
  const imgUrl = safeAssetOrHttpUrl(rawUrl);
  const fallbackUrl = reg?.thumbnailUrl ? safeAssetOrHttpUrl(reg.thumbnailUrl) : null;
  const [activeSrc, setActiveSrc] = useState<string | null>(imgUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(imgUrl);
    setImgFailed(false);
  }, [imgUrl]);

  const accent = reg?.accentHex || "#00D4FF";
  const isConceptDemoVisual =
    Boolean(item.demoKey) &&
    (item.demoType === "WEBSITE" || item.demoType === "GAME" || item.demoType === "APP");

  const typeLabel =
    item.demoType === "GAME"
      ? pick(lang, "Playable Game", "खेलने योग्य गेम")
      : item.demoType === "APP"
        ? pick(lang, "Interactive App", "इंटरएक्टिव ऐप")
        : item.demoType === "WEBSITE"
          ? pick(lang, "Live Website", "लाइव वेबसाइट")
          : pick(lang, "Client Project", "क्लाइंट प्रोजेक्ट");

  const Icon =
    item.demoType === "GAME"
      ? Gamepad2
      : item.demoType === "APP"
        ? Smartphone
        : Globe;

  const handleImgError = () => {
    if (fallbackUrl && activeSrc !== fallbackUrl) {
      setActiveSrc(fallbackUrl);
    } else {
      setImgFailed(true);
    }
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      className={`group relative aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-[#141B2D] ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      {isConceptDemoVisual && item.demoKey && item.demoType && item.demoType !== "EXTERNAL" ? (
        <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]">
          <DemoVisualArt
            demoKey={item.demoKey}
            demoType={item.demoType}
            accentHex={accent}
            brandTag={reg?.brandTag || item.category}
            compact
          />
        </div>
      ) : activeSrc && !imgFailed ? (
        <img
          src={activeSrc}
          alt={`${pick(lang, item.titleEn, item.titleHi)} — ${item.category} project preview`}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={handleImgError}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center"
          style={{
            background: `linear-gradient(135deg, ${accent}55 0%, #1E293B 55%, #0F172A 100%)`,
          }}
        >
          <div
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-slate-900/60"
            style={{ color: accent }}
          >
            <Icon className="h-6 w-6" />
          </div>
          <p className="font-display text-xs font-bold tracking-wide text-white">
            {reg?.brandTag || item.category}
          </p>
        </div>
      )}

      {/* Subtle bottom edge strip for text contrast — never washes out the artwork */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent" />

      {/* Crisp top chrome pills */}
      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-slate-900/80 px-2 py-1 text-[10px] font-semibold text-white shadow-sm backdrop-blur-sm">
          <Icon className="h-3 w-3" style={{ color: accent }} />
          <span>{typeLabel}</span>
        </div>

        {(item.isConceptDemo || item.isPlaceholder) && (
          <span className="rounded-md border border-amber-300/60 bg-slate-900/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-300 shadow-sm backdrop-blur-sm">
            {item.isPlaceholder
              ? pick(lang, "Placeholder", "प्लेसहोल्डर")
              : pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
          </span>
        )}
      </div>

      {/* Bottom brand strip */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <p className="truncate font-mono text-[10px] font-bold tracking-wider text-white drop-shadow">
          {reg?.brandTag || item.category.toUpperCase()}
        </p>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full ring-1 ring-white/40" style={{ backgroundColor: accent }} />
          <span className="h-1.5 w-1.5 rounded-full bg-white/75" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/45" />
        </div>
      </div>
    </div>
  );
}
