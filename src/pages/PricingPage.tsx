import { useState, type ReactNode } from "react";
import { ArrowRight, Tag, X } from "lucide-react";
import type {
  CmsSection,
  Language,
  OfferRecord,
  PricingPlan,
  SiteSetting,
} from "../types";
import { formatINR, getSectionByKey, isSettingEnabled, pick } from "../lib/format";
import { formatOfferBadge, getBestDiscountedPrice } from "../lib/offers";
import { getEstimatorRates } from "../lib/siteBlocks";
import {
  getSectionStyleProps,
  resolveCtaTarget,
  triggerCtaNavigation,
} from "../lib/sectionStyle";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";
import {
  CmsCustomSectionCard,
  SectionMediaBlock,
  hasSectionMedia,
} from "../components/SectionMediaBlock";

interface PricingPageProps {
  lang: Language;
  sections: CmsSection[];
  pricingPlans: PricingPlan[];
  settings?: SiteSetting[];
  offers?: OfferRecord[];
  onNavigate: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
  onApplyEstimate: (summary: string, amountInr: number) => void;
}

export function PricingPage({
  lang,
  sections,
  pricingPlans,
  settings = [],
  offers = [],
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
  onApplyEstimate,
}: PricingPageProps) {
  const showPayNow = isSettingEnabled(settings, "upi_pay_button_visible", true);
  const header = getSectionByKey(sections, "pricing_header");
  const estSec = getSectionByKey(sections, "cost_estimator_section");
  const manualSec = getSectionByKey(sections, "manual_payment_info");
  const paidSec = getSectionByKey(sections, "paid_external_disclosures");
  const rates = getEstimatorRates(settings);

  // Interactive INR estimator state powered by CMS rates.
  const [projectType, setProjectType] = useState<"site" | "cms" | "portal">("cms");
  const [pages, setPages] = useState(5);
  const [bilingual, setBilingual] = useState(true);
  const [aiBot, setAiBot] = useState(false);
  const [billingModule, setBillingModule] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountInr: number;
    forAmount: number;
    description: string;
  } | null>(null);

  const baseCost =
    projectType === "site"
      ? rates.siteBaseInr
      : projectType === "cms"
        ? rates.cmsBaseInr
        : rates.portalBaseInr;
  const pagesCost = Math.max(0, pages - rates.includedPages) * rates.extraPageInr;
  const bilingualCost = bilingual ? rates.bilingualAddonInr : 0;
  const aiCost = aiBot ? rates.aiBotAddonInr : 0;
  const billingCost = billingModule ? rates.billingAddonInr : 0;
  const estimatedTotal = baseCost + pagesCost + bilingualCost + aiCost + billingCost;
  const couponStale = Boolean(appliedCoupon && appliedCoupon.forAmount !== estimatedTotal);
  const couponSavings =
    appliedCoupon && !couponStale
      ? Math.min(estimatedTotal, appliedCoupon.discountInr)
      : 0;
  const finalEstimatedTotal = Math.max(0, estimatedTotal - couponSavings);

  async function applyCouponCode() {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setCouponError(pick(lang, "Please enter a coupon code.", "कृपया कूपन कोड दर्ज करें।"));
      return;
    }
    setCouponLoading(true);
    setCouponError("");
    try {
      const res = await fetch("/api/public/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, orderAmountInr: estimatedTotal }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.valid) {
        setAppliedCoupon(null);
        setCouponError(
          payload.error ||
            pick(lang, "Invalid or expired coupon code.", "अमान्य या समाप्त कूपन कोड।")
        );
        return;
      }
      setAppliedCoupon({
        code: String(payload.code || clean),
        discountInr: Number(payload.discountInr || 0),
        forAmount: estimatedTotal,
        description: pick(
          lang,
          String(payload.descriptionEn || ""),
          String(payload.descriptionHi || payload.descriptionEn || "")
        ),
      });
      setCouponInput(String(payload.code || clean));
    } catch {
      setCouponError(
        pick(lang, "Could not validate coupon right now.", "अभी कूपन सत्यापित नहीं हो सका।")
      );
    } finally {
      setCouponLoading(false);
    }
  }

  function sendEstimateToContact() {
    const label = [
      projectType === "site"
        ? "Business Website"
        : projectType === "cms"
          ? "CMS Website"
          : "Full Client/Admin Portal",
      `${pages} pages`,
      bilingual ? "EN/HI Bilingual" : "Single Language",
      aiBot ? "AI FAQ Assistant" : "",
      billingModule ? "INR Invoices & Manual UPI" : "",
      appliedCoupon && !couponStale ? `Coupon: ${appliedCoupon.code}` : "",
    ]
      .filter(Boolean)
      .join(", ");
    onApplyEstimate(label, finalEstimatedTotal);
    if (estSec?.ctaUrl?.trim()) {
      const target = resolveCtaTarget(estSec.ctaUrl, "contact");
      if (target.kind === "external") {
        onNavigate("contact");
        return;
      }
      triggerCtaNavigation(target, {
        onNavigate,
        onOpenCustomPage,
        onOpenBlogPost,
      });
      return;
    }
    onNavigate("contact");
  }

  const headerStyles = getSectionStyleProps(header, { defaultPad: "" });
  const estStyles = getSectionStyleProps(estSec, { defaultPad: "p-6 sm:p-10" });
  const manualStyles = getSectionStyleProps(manualSec, { defaultPad: "p-6" });
  const paidStyles = getSectionStyleProps(paidSec, { defaultPad: "p-6" });

  const blocks: Array<{ id: string; sortOrder: number; node: ReactNode }> = [];

  if (!header || header.isVisible) {
    const headerHasMedia = hasSectionMedia(header);
    const headerVariant = header?.layoutVariant || "default";
    const isSplit =
      headerHasMedia &&
      (headerVariant === "split-left" || headerVariant === "split-right");
    const headerText = (
      <div
        className={
          isSplit
            ? ""
            : headerVariant === "centered"
              ? "mx-auto max-w-3xl text-center"
              : "max-w-3xl"
        }
      >
        <p
          className="text-xs font-medium text-[#00D4FF]"
          style={headerStyles.accentTextStyle}
        >
          {pick(lang, header?.subtitleEn || "", header?.subtitleHi || "")}
        </p>
        <h1
          className="font-display mt-3 font-bold tracking-tight text-[#F4F6FB]"
          style={{ fontSize: "clamp(2rem, 3.8vw, 3.25rem)" }}
        >
          {pick(lang, header?.titleEn || "INR Pricing", header?.titleHi || "INR मूल्य")}
        </h1>
        <RichTextContent
          text={pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
          className="mt-4 text-base leading-relaxed text-[#98A0B8]"
        />
      </div>
    );
    const headerMedia = (
      <SectionMediaBlock
        bannerUrl={header?.bannerUrl}
        imageUrl={header?.imageUrl}
        videoUrl={header?.videoUrl}
        alt={pick(lang, header?.titleEn || "INR Pricing", header?.titleHi || "INR मूल्य")}
        className={isSplit ? "" : "mt-8"}
      />
    );
    blocks.push({
      id: "pricing_header",
      sortOrder: header?.sortOrder ?? 19,
      node: (
        <section
          key="pricing_header"
          className={`${headerStyles.safeBgColor ? `rounded-2xl border p-6 sm:p-8 ${headerStyles.borderClass}` : ""} ${headerStyles.animClass}`}
          style={headerStyles.sectionStyle}
        >
          {isSplit ? (
            <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
              {headerVariant === "split-left" ? (
                <>
                  {headerMedia}
                  {headerText}
                </>
              ) : (
                <>
                  {headerText}
                  {headerMedia}
                </>
              )}
            </div>
          ) : (
            <>
              {headerVariant === "banner" && headerHasMedia && (
                <SectionMediaBlock
                  bannerUrl={header?.bannerUrl}
                  imageUrl={header?.imageUrl}
                  videoUrl={header?.videoUrl}
                  alt={pick(lang, header?.titleEn || "INR Pricing", header?.titleHi || "INR मूल्य")}
                  className="mb-8"
                />
              )}
              {headerText}
              {headerVariant !== "banner" && headerMedia}
            </>
          )}
        </section>
      ),
    });
  }

  blocks.push({
    id: "pricing_plans_grid",
    sortOrder: (header?.sortOrder ?? 19) + 0.5,
    node: (
      <div key="pricing_plans_grid" className="grid gap-6 md:grid-cols-3">
        {pricingPlans.map((plan) => {
          const priceInfo = getBestDiscountedPrice(
            plan.priceInr,
            offers,
            "PLAN",
            plan.id
          );
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-7 ${
                plan.isPopular
                  ? "border-[#00D4FF]/60 bg-[#0C0E18]"
                  : "border-white/10 bg-[#0C0E18]/70"
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#98A0B8]">
                    {pick(lang, plan.audienceEn, plan.audienceHi)}
                  </p>
                  {priceInfo.hasDiscount && priceInfo.offer && (
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      {formatOfferBadge(priceInfo.offer, lang)}
                    </span>
                  )}
                </div>
                <h2 className="font-display mt-2 text-2xl font-bold text-[#F4F6FB]">
                  {pick(lang, plan.nameEn, plan.nameHi)}
                </h2>
                <div className="mt-5 flex flex-wrap items-baseline gap-2.5">
                  <p className="font-mono text-3xl font-bold tabular-nums text-[#F4F6FB]">
                    {formatINR(priceInfo.finalInr)}
                  </p>
                  {priceInfo.hasDiscount && (
                    <p className="font-mono text-base tabular-nums text-[#98A0B8] line-through">
                      {formatINR(priceInfo.originalInr)}
                    </p>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#98A0B8]">
                  {plan.isPlaceholderPrice
                    ? pick(lang, "Placeholder benchmark · ", "संकेतात्मक मूल्य · ")
                    : ""}
                  {pick(lang, plan.deliveryEn, plan.deliveryHi)}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-sm text-[#F4F6FB]/85">
                  {(lang === "hi" ? plan.featuresHi : plan.featuresEn).map((feat) => (
                    <li key={feat}>{feat}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  onApplyEstimate(plan.nameEn, priceInfo.finalInr);
                  onNavigate("contact");
                }}
                className={`mt-8 min-h-[42px] w-full cursor-pointer rounded-lg text-sm font-semibold transition-colors ${
                  plan.isPopular
                    ? "bg-[#00D4FF] text-[#05050A] hover:opacity-90"
                    : "border border-white/20 text-[#F4F6FB] hover:border-[#00D4FF] hover:text-[#00D4FF]"
                }`}
              >
                {pick(lang, "Request This Plan", "इस प्लान के लिए पूछें")}
              </button>
            </div>
          );
        })}
      </div>
    ),
  });

  if (!estSec || estSec.isVisible) {
    blocks.push({
      id: "cost_estimator_section",
      sortOrder: estSec?.sortOrder ?? 20,
      node: (
        <section
          key="cost_estimator_section"
          className={`rounded-2xl border bg-[#0C0E18] ${estStyles.borderClass} ${estStyles.padClass} ${estStyles.animClass}`}
          style={estStyles.sectionStyle}
        >
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
                  {pick(
                    lang,
                    estSec?.titleEn || "INR Scope Estimator",
                    estSec?.titleHi || "INR अनुमान कैलकुलेटर"
                  )}
                </h2>
                <p className="mt-1.5 text-sm text-[#98A0B8]">
                  {pick(lang, estSec?.subtitleEn || "", estSec?.subtitleHi || "")}
                </p>
                {(estSec?.bodyEn || estSec?.bodyHi) && (
                  <RichTextContent
                    text={pick(lang, estSec?.bodyEn || "", estSec?.bodyHi || "")}
                    className="mt-2 text-xs text-[#98A0B8]"
                  />
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#F4F6FB]">
                  {pick(lang, "Project Type", "प्रोजेक्ट प्रकार")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["site", "Website", "वेबसाइट"],
                      ["cms", "CMS Website", "CMS वेबसाइट"],
                      ["portal", "Client/Admin Portal", "क्लाइंट/एडमिन पोर्टल"],
                    ] as const
                  ).map(([val, en, hi]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setProjectType(val)}
                      className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                        projectType === val
                          ? "bg-[#00D4FF] text-[#05050A]"
                          : "border border-white/15 text-[#98A0B8] hover:text-[#F4F6FB]"
                      }`}
                    >
                      {pick(lang, en, hi)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <label htmlFor="est-pages" className="font-medium text-[#F4F6FB]">
                    {pick(lang, "Estimated Pages / Modules", "अनुमानित पेज / मॉड्यूल")}
                  </label>
                  <span className="font-mono tabular-nums text-[#00D4FF]">{pages}</span>
                </div>
                <input
                  id="est-pages"
                  type="range"
                  min={1}
                  max={20}
                  value={pages}
                  onChange={(e) => setPages(Number(e.target.value))}
                  className="w-full accent-[#00D4FF]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-sm">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#05050A] p-3">
                  <input
                    type="checkbox"
                    checked={bilingual}
                    onChange={(e) => setBilingual(e.target.checked)}
                    className="accent-[#00D4FF]"
                  />
                  <span>{pick(lang, "EN / HI Bilingual", "अंग्रेजी / हिंदी")}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#05050A] p-3">
                  <input
                    type="checkbox"
                    checked={billingModule}
                    onChange={(e) => setBillingModule(e.target.checked)}
                    className="accent-[#00D4FF]"
                  />
                  <span>{pick(lang, "INR Billing", "INR बिलिंग")}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#05050A] p-3">
                  <input
                    type="checkbox"
                    checked={aiBot}
                    onChange={(e) => setAiBot(e.target.checked)}
                    className="accent-[#00D4FF]"
                  />
                  <span>{pick(lang, "AI Assistant", "AI असिस्टेंट")}</span>
                </label>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-6">
              <div>
                <p className="text-xs text-[#98A0B8]">
                  {pick(
                    lang,
                    "Indicative starting estimate (configurable rates)",
                    "संकेतात्मक प्रारंभिक अनुमान"
                  )}
                </p>
                <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                  <p className="font-mono text-4xl font-bold tabular-nums text-[#00D4FF]">
                    {formatINR(finalEstimatedTotal)}
                  </p>
                  {couponSavings > 0 && (
                    <p className="font-mono text-sm tabular-nums text-[#98A0B8] line-through">
                      {formatINR(estimatedTotal)}
                    </p>
                  )}
                </div>
                {couponSavings > 0 && appliedCoupon && (
                  <p className="mt-1 text-xs font-medium text-emerald-300">
                    {pick(
                      lang,
                      `Coupon ${appliedCoupon.code} applied — you save ${formatINR(couponSavings)}`,
                      `कूपन ${appliedCoupon.code} लागू — आपकी बचत ${formatINR(couponSavings)}`
                    )}
                  </p>
                )}

                {/* Coupon validation box */}
                <div className="mt-5 rounded-lg border border-white/10 bg-[#0C0E18] p-3">
                  <label
                    htmlFor="pricing-coupon-input"
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F4F6FB]"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#00D4FF]" />
                    <span>{pick(lang, "Have a Coupon Code?", "क्या आपके पास कूपन कोड है?")}</span>
                  </label>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      id="pricing-coupon-input"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder={pick(lang, "Enter code", "कोड दर्ज करें")}
                      className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#05050A] px-2.5 py-1.5 font-mono text-xs uppercase text-[#F4F6FB] placeholder:text-[#98A0B8]/60 focus:border-[#00D4FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={couponLoading}
                      onClick={() => void applyCouponCode()}
                      className="cursor-pointer rounded-md border border-[#00D4FF]/50 bg-[#00D4FF]/15 px-3 py-1.5 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/25 disabled:opacity-50"
                    >
                      {couponLoading
                        ? pick(lang, "Checking...", "जाँच...")
                        : pick(lang, "Apply", "लागू करें")}
                    </button>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCoupon(null);
                          setCouponInput("");
                          setCouponError("");
                        }}
                        aria-label={pick(lang, "Clear coupon", "कूपन हटाएं")}
                        className="cursor-pointer rounded-md border border-white/15 p-1.5 text-[#98A0B8] hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {couponError && (
                    <p className="mt-1.5 text-[11px] text-rose-300">{couponError}</p>
                  )}
                  {couponStale && appliedCoupon && (
                    <p className="mt-1.5 text-[11px] text-amber-300">
                      {pick(
                        lang,
                        "Estimate changed — click Apply to recalculate discount.",
                        "अनुमान बदल गया है — छूट दोबारा जोड़ने के लिए लागू करें दबाएं।"
                      )}
                    </p>
                  )}
                  {!couponStale && appliedCoupon?.description && (
                    <p className="mt-1.5 text-[11px] text-emerald-300/90">
                      {appliedCoupon.description}
                    </p>
                  )}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-[#98A0B8]">
                  {pick(
                    lang,
                    "Final pricing is confirmed in writing via a formal INR invoice after reviewing your exact brief. GST, domains, and optional third-party fees are listed separately.",
                    "अंतिम मूल्य आपकी आवश्यकता समीक्षा के बाद औपचारिक INR चालान द्वारा तय किया जाएगा।"
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={sendEstimateToContact}
                className="mt-6 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#00D4FF] px-5 text-sm font-semibold text-[#05050A] hover:opacity-90"
                style={estStyles.accentBgStyle}
              >
                {pick(
                  lang,
                  estSec?.ctaLabelEn || "Send This Estimate",
                  estSec?.ctaLabelHi || "यह अनुमान भेजें"
                )}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <SectionMediaBlock
            bannerUrl={estSec?.bannerUrl}
            imageUrl={estSec?.imageUrl}
            videoUrl={estSec?.videoUrl}
            alt={pick(
              lang,
              estSec?.titleEn || "INR Scope Estimator",
              estSec?.titleHi || "INR अनुमान कैलकुलेटर"
            )}
            className="mt-8"
          />
        </section>
      ),
    });
  }

  const showManual = !manualSec || manualSec.isVisible;
  const showPaid = !paidSec || paidSec.isVisible;
  if (showManual || showPaid) {
    const pairCards: Array<{ order: number; node: ReactNode }> = [];
    if (showManual) {
      pairCards.push({
        order: manualSec?.sortOrder ?? 21,
        node: (
          <div
            key="manual_payment_info"
            className={`rounded-xl border bg-[#080A12] ${manualStyles.borderClass} ${manualStyles.padClass} ${manualStyles.animClass}`}
            style={manualStyles.sectionStyle}
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, manualSec?.titleEn || "", manualSec?.titleHi || "")}
            </h3>
            <RichTextContent
              text={pick(lang, manualSec?.bodyEn || "", manualSec?.bodyHi || "")}
              className="mt-2 text-sm leading-relaxed text-[#98A0B8]"
            />
            <SectionMediaBlock
              bannerUrl={manualSec?.bannerUrl}
              imageUrl={manualSec?.imageUrl}
              videoUrl={manualSec?.videoUrl}
              alt={pick(
                lang,
                manualSec?.titleEn || "Manual Payment Information",
                manualSec?.titleHi || "मैनुअल भुगतान जानकारी"
              )}
              compact
              className="mt-4"
            />
            {showPayNow && (
              <button
                type="button"
                onClick={() => onNavigate("payment")}
                className="mt-5 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90"
                style={manualStyles.accentBgStyle}
              >
                {pick(
                  lang,
                  manualSec?.ctaLabelEn || "Pay Now (UPI / QR Code)",
                  manualSec?.ctaLabelHi || "अभी भुगतान करें (UPI / QR कोड)"
                )}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ),
      });
    }
    if (showPaid) {
      pairCards.push({
        order: paidSec?.sortOrder ?? 22,
        node: (
          <div
            key="paid_external_disclosures"
            className={`rounded-xl border bg-[#080A12] ${paidStyles.borderClass} ${paidStyles.padClass} ${paidStyles.animClass}`}
            style={paidStyles.sectionStyle}
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, paidSec?.titleEn || "", paidSec?.titleHi || "")}
            </h3>
            <RichTextContent
              text={pick(lang, paidSec?.bodyEn || "", paidSec?.bodyHi || "")}
              className="mt-2 text-sm leading-relaxed text-[#98A0B8]"
            />
            <SectionMediaBlock
              bannerUrl={paidSec?.bannerUrl}
              imageUrl={paidSec?.imageUrl}
              videoUrl={paidSec?.videoUrl}
              alt={pick(
                lang,
                paidSec?.titleEn || "External Disclosures",
                paidSec?.titleHi || "बाहरी शुल्क जानकारी"
              )}
              compact
              className="mt-4"
            />
          </div>
        ),
      });
    }
    blocks.push({
      id: "pricing_disclosures_pair",
      sortOrder: Math.min(...pairCards.map((c) => c.order)),
      node: (
        <div key="pricing_disclosures_pair" className="grid gap-6 md:grid-cols-2">
          {pairCards.sort((a, b) => a.order - b.order).map((c) => c.node)}
        </div>
      ),
    });
  }

  sections
    .filter((s) => s.page === "pricing" && s.isCustom && s.isVisible)
    .forEach((sec) => {
      blocks.push({
        id: sec.id,
        sortOrder: sec.sortOrder,
        node: (
          <CmsCustomSectionCard
            key={sec.id}
            sec={sec}
            lang={lang}
            onNavigate={onNavigate}
            onOpenCustomPage={onOpenCustomPage}
            onOpenBlogPost={onOpenBlogPost}
          />
        ),
      });
    });

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-16 sm:px-6 lg:px-8">
      {blocks.sort((a, b) => a.sortOrder - b.sortOrder).map((b) => b.node)}
    </div>
  );
}
