import { useState } from "react";
import { ArrowRight, Sparkles, X } from "lucide-react";
import type { Language, OfferRecord } from "../types";
import { pick } from "../lib/format";
import { formatOfferBadge, getActiveTopBannerOffer } from "../lib/offers";

interface PromoOfferBannerProps {
  offers?: OfferRecord[];
  lang: Language;
  onAction: () => void;
}

export function PromoOfferBanner({
  offers = [],
  lang,
  onAction,
}: PromoOfferBannerProps) {
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const active = getActiveTopBannerOffer(offers);
  if (!active || active.id === dismissedId) return null;

  const badge = formatOfferBadge(active, lang);
  const text =
    pick(lang, active.bannerTextEn || active.titleEn, active.bannerTextHi || active.titleHi) ||
    active.titleEn;

  return (
    <div className="no-print border-b border-[#00D4FF]/30 bg-gradient-to-r from-[#081529] via-[#0E1E36] to-[#081529] text-xs text-[#F4F6FB]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onAction}
          className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 text-center hover:opacity-90 sm:justify-start sm:text-left"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
          <span className="shrink-0 rounded bg-[#00D4FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#05050A]">
            {badge}
          </span>
          <span className="truncate font-medium">{text}</span>
          <span className="hidden shrink-0 items-center gap-1 font-semibold text-[#00D4FF] sm:inline-flex">
            {pick(lang, "View Pricing", "मूल्य देखें")}
            <ArrowRight className="h-3 w-3" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => setDismissedId(active.id)}
          aria-label={pick(lang, "Dismiss offer banner", "ऑफर बैनर बंद करें")}
          className="shrink-0 cursor-pointer rounded p-1 text-[#98A0B8] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
