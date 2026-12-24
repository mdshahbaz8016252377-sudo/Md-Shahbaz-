import type { OfferRecord } from "../types";

export interface DiscountedPriceResult {
  originalInr: number;
  finalInr: number;
  discountInr: number;
  hasDiscount: boolean;
  offer: OfferRecord | null;
}

export function isOfferActive(offer: OfferRecord, now: Date = new Date()): boolean {
  if (!offer.isActive) return false;
  const today = now.toISOString().slice(0, 10);
  if (offer.startDate && today < offer.startDate) return false;
  if (offer.endDate && today > offer.endDate) return false;
  return offer.discountValue > 0;
}

export function computeOfferDiscountInr(originalInr: number, offer: OfferRecord): number {
  const safePrice = Math.max(0, Math.round(originalInr));
  if (safePrice === 0) return 0;
  if (offer.discountType === "PERCENTAGE") {
    const pct = Math.min(95, Math.max(0, offer.discountValue));
    return Math.min(safePrice, Math.round((safePrice * pct) / 100));
  }
  return Math.min(safePrice, Math.max(0, Math.round(offer.discountValue)));
}

export function getBestDiscountedPrice(
  originalInr: number,
  offers: OfferRecord[] = [],
  scope: "SERVICE" | "PLAN",
  targetId: string
): DiscountedPriceResult {
  const safeOriginal = Math.max(0, Math.round(originalInr));
  const eligible = offers.filter((o) => {
    if (!isOfferActive(o)) return false;
    if (o.appliesTo === "ALL") return true;
    if (o.appliesTo !== scope) return false;
    return !o.targetIds || o.targetIds.length === 0 || o.targetIds.includes(targetId);
  });

  if (eligible.length === 0) {
    return {
      originalInr: safeOriginal,
      finalInr: safeOriginal,
      discountInr: 0,
      hasDiscount: false,
      offer: null,
    };
  }

  let bestOffer: OfferRecord | null = null;
  let bestDiscount = 0;
  for (const offer of eligible) {
    const d = computeOfferDiscountInr(safeOriginal, offer);
    if (d > bestDiscount) {
      bestDiscount = d;
      bestOffer = offer;
    }
  }

  return {
    originalInr: safeOriginal,
    finalInr: Math.max(0, safeOriginal - bestDiscount),
    discountInr: bestDiscount,
    hasDiscount: bestDiscount > 0 && bestOffer !== null,
    offer: bestOffer,
  };
}

export function getActiveTopBannerOffer(offers: OfferRecord[] = []): OfferRecord | null {
  return offers.find((o) => o.showTopBanner && isOfferActive(o)) || null;
}

export function formatOfferBadge(offer: OfferRecord, lang: "en" | "hi"): string {
  const custom = lang === "hi" ? offer.badgeHi || offer.badgeEn : offer.badgeEn;
  if (custom) return custom;
  return offer.discountType === "PERCENTAGE"
    ? `${offer.discountValue}% OFF`
    : `₹${offer.discountValue.toLocaleString("en-IN")} OFF`;
}
