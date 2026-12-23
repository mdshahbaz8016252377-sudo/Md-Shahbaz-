import { Gamepad2, Globe, Smartphone } from "lucide-react";
import type { Language, PortfolioItem } from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { getDemoRegistryEntry } from "../demos/demoRegistry";

interface DemoThumbnailProps {
  item: PortfolioItem;
  lang: Language;
  onClick?: () => void;
}

export function DemoThumbnail({ item, lang, onClick }: DemoThumbnailProps) {
  const reg = getDemoRegistryEntry(item.demoKey);
  const imgUrl = safeAssetOrHttpUrl(item.thumbnailUrl || reg?.thumbnailUrl || "");
  const accent = reg?.accentHex || "#00D4FF";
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

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      className={`group relative aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-[#05050A] ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      {imgUrl ? (
        <img
          src={imgUrl}
          alt={pick(lang, item.titleEn, item.titleHi)}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className="h-full w-full"
          style={{
            background: `linear-gradient(135deg, ${accent}22 0%, #05050A 65%, #0C0E18 100%)`,
          }}
        />
      )}

      {/* Subtle dark readability scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-[#05050A]/30 to-black/35" />

      {/* Minimal browser chrome header bar */}
      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-black/65 px-2 py-1 text-[10px] font-medium text-[#F4F6FB] backdrop-blur-sm">
          <Icon className="h-3 w-3" style={{ color: accent }} />
          <span>{typeLabel}</span>
        </div>

        {(item.isConceptDemo || item.isPlaceholder) && (
          <span className="rounded-md border border-amber-400/40 bg-black/75 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-300 backdrop-blur-sm">
            {item.isPlaceholder
              ? pick(lang, "Placeholder", "प्लेसहोल्डर")
              : pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
          </span>
        )}
      </div>

      {/* Distinct bottom miniature frame strip */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
        <p className="truncate font-mono text-[10px] font-semibold tracking-wider text-white/90">
          {reg?.brandTag || item.category.toUpperCase()}
        </p>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
          <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        </div>
      </div>
    </div>
  );
}
