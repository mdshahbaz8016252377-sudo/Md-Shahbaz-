import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { CmsSection, Language, PricingPlan } from "../types";
import { formatINR, getSectionByKey, pick } from "../lib/format";
import type { AppRoute } from "../components/Navbar";

interface PricingPageProps {
  lang: Language;
  sections: CmsSection[];
  pricingPlans: PricingPlan[];
  onNavigate: (route: AppRoute) => void;
  onApplyEstimate: (summary: string, amountInr: number) => void;
}

export function PricingPage({
  lang,
  sections,
  pricingPlans,
  onNavigate,
  onApplyEstimate,
}: PricingPageProps) {
  const header = getSectionByKey(sections, "pricing_header");
  const estSec = getSectionByKey(sections, "cost_estimator_section");
  const manualSec = getSectionByKey(sections, "manual_payment_info");
  const paidSec = getSectionByKey(sections, "paid_external_disclosures");

  // Interactive INR estimator state (clearly marked indicative placeholder).
  const [projectType, setProjectType] = useState<"site" | "cms" | "portal">("cms");
  const [pages, setPages] = useState(5);
  const [bilingual, setBilingual] = useState(true);
  const [aiBot, setAiBot] = useState(false);
  const [billingModule, setBillingModule] = useState(false);

  const baseCost = projectType === "site" ? 10000 : projectType === "cms" ? 18000 : 30000;
  const pagesCost = Math.max(0, pages - 3) * 1200;
  const bilingualCost = bilingual ? 4000 : 0;
  const aiCost = aiBot ? 8000 : 0;
  const billingCost = billingModule ? 9000 : 0;
  const estimatedTotal = baseCost + pagesCost + bilingualCost + aiCost + billingCost;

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
    ]
      .filter(Boolean)
      .join(", ");
    onApplyEstimate(label, estimatedTotal);
    onNavigate("contact");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#00D4FF]">
          {pick(lang, header?.subtitleEn || "", header?.subtitleHi || "")}
        </p>
        <h1
          className="font-display mt-3 font-bold tracking-tight text-[#F4F6FB]"
          style={{ fontSize: "clamp(2rem, 3.8vw, 3.25rem)" }}
        >
          {pick(lang, header?.titleEn || "INR Pricing", header?.titleHi || "INR मूल्य")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#98A0B8]">
          {pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {pricingPlans.map((plan) => (
          <div
            key={plan.id}
            className={`flex flex-col justify-between rounded-2xl border p-7 ${
              plan.isPopular
                ? "border-[#00D4FF]/60 bg-[#0C0E18]"
                : "border-white/10 bg-[#0C0E18]/70"
            }`}
          >
            <div>
              <p className="text-xs text-[#98A0B8]">
                {pick(lang, plan.audienceEn, plan.audienceHi)}
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold text-[#F4F6FB]">
                {pick(lang, plan.nameEn, plan.nameHi)}
              </h2>
              <p className="mt-5 font-mono text-3xl font-bold tabular-nums text-[#F4F6FB]">
                {formatINR(plan.priceInr)}
              </p>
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
                onApplyEstimate(plan.nameEn, plan.priceInr);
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
        ))}
      </div>

      {/* Interactive INR Scope Estimator */}
      {(!estSec || estSec.isVisible) && (
        <section className="mt-16 rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-10">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
                  {pick(lang, estSec?.titleEn || "INR Scope Estimator", estSec?.titleHi || "INR अनुमान कैलकुलेटर")}
                </h2>
                <p className="mt-1.5 text-sm text-[#98A0B8]">
                  {pick(lang, estSec?.subtitleEn || "", estSec?.subtitleHi || "")}
                </p>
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
                    "Indicative starting estimate (placeholder rates)",
                    "संकेतात्मक प्रारंभिक अनुमान (प्लेसहोल्डर दरें)"
                  )}
                </p>
                <p className="mt-3 font-mono text-4xl font-bold tabular-nums text-[#00D4FF]">
                  {formatINR(estimatedTotal)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#98A0B8]">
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
              >
                {pick(lang, estSec?.ctaLabelEn || "Send This Estimate", estSec?.ctaLabelHi || "यह अनुमान भेजें")}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Manual UPI & External Paid Service Disclosures */}
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {(!manualSec || manualSec.isVisible) && (
          <div className="rounded-xl border border-white/10 bg-[#080A12] p-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, manualSec?.titleEn || "", manualSec?.titleHi || "")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
              {pick(lang, manualSec?.bodyEn || "", manualSec?.bodyHi || "")}
            </p>
          </div>
        )}
        {(!paidSec || paidSec.isVisible) && (
          <div className="rounded-xl border border-white/10 bg-[#080A12] p-6">
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, paidSec?.titleEn || "", paidSec?.titleHi || "")}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
              {pick(lang, paidSec?.bodyEn || "", paidSec?.bodyHi || "")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
