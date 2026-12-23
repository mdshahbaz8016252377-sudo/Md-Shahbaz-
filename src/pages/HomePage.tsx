import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Play } from "lucide-react";
import { DemoThumbnail } from "../components/DemoThumbnail";
import { DemoPreviewModal } from "../components/DemoPreviewModal";
import type {
  ChatbotKbItem,
  CmsSection,
  Language,
  PortfolioItem,
  PricingPlan,
  ServiceItem,
  SiteSetting,
} from "../types";
import {
  CAPABILITY_ARCH_IMAGE,
  DEFAULT_FOUNDER_PHOTO,
  FOUNDER_WORKSPACE_IMAGE,
  HERO_STUDIO_IMAGE,
  formatINR,
  getInitials,
  getSectionByKey,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";
import type { AppRoute } from "../components/Navbar";

interface HomePageProps {
  lang: Language;
  onToggleLang: (next: Language) => void;
  settings: SiteSetting[];
  sections: CmsSection[];
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  portfolio: PortfolioItem[];
  chatbotKb: ChatbotKbItem[];
  onNavigate: (route: AppRoute) => void;
  onSelectService?: (serviceTitle: string) => void;
}

export function HomePage({
  lang,
  onToggleLang,
  settings,
  sections,
  services,
  pricingPlans,
  portfolio,
  chatbotKb,
  onNavigate,
  onSelectService,
}: HomePageProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(chatbotKb[0]?.id ?? null);
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);

  const hero = getSectionByKey(sections, "hero_primary");
  const valueProp = getSectionByKey(sections, "value_proposition");
  const coreSec = getSectionByKey(sections, "core_services_overview");
  const archSec = getSectionByKey(sections, "featured_architecture");
  const processSec = getSectionByKey(sections, "delivery_process");
  const portfolioSec = getSectionByKey(sections, "portfolio_showcase");
  const pricingSec = getSectionByKey(sections, "pricing_preview");
  const founderSec = getSectionByKey(sections, "founder_spotlight");
  const openSourceSec = getSectionByKey(sections, "why_open_source");
  const faqSec = getSectionByKey(sections, "faq_section");
  const ctaSec = getSectionByKey(sections, "lead_capture_cta");
  const trustSec = getSectionByKey(sections, "trust_transparency");

  const ownerName = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const ownerRole = getSettingValue(settings, "owner_designation", lang, "Founder & CEO");

  const processSteps = [
    {
      num: "01",
      title: pick(lang, "Discovery & Requirements", "आवश्यकता विश्लेषण"),
      desc: pick(
        lang,
        "Clarify goals, bilingual scope, required portals, and INR budget benchmarks before writing code.",
        "कोड लिखने से पहले लक्ष्य, द्विभाषी दायरा, पोर्टल और INR बजट स्पष्ट किया जाता है।"
      ),
    },
    {
      num: "02",
      title: pick(lang, "Architecture & UI Design", "आर्किटेक्चर और UI डिज़ाइन"),
      desc: pick(
        lang,
        "Structure database models, API routes, responsive layouts, and accessible color hierarchy.",
        "डेटाबेस मॉडल, API रूट, रिस्पॉन्सिव लेआउट और सुलभ रंग प्रणाली तैयार की जाती है।"
      ),
    },
    {
      num: "03",
      title: pick(lang, "Full-Stack Engineering", "फुल-स्टैक डेवलपमेंट"),
      desc: pick(
        lang,
        "Deliver modular frontend and backend phases tracked cleanly through the Client Dashboard.",
        "क्लाइंट डैशबोर्ड के माध्यम से ट्रैक किए जाने वाले मॉड्यूलर चरणों में विकास।"
      ),
    },
    {
      num: "04",
      title: pick(lang, "Testing, Launch & Handover", "टेस्टिंग, लॉन्च और हैंडओवर"),
      desc: pick(
        lang,
        "Verify mobile/tablet/desktop quality, CMS editing, security checks, and clean code handover.",
        "सभी स्क्रीन साइज़ पर परीक्षण, CMS संपादन, सुरक्षा जांच और कोड हैंडओवर।"
      ),
    },
  ];

  return (
    <div>
      {/* Section 01: Hero with Full-Bleed Architectural Studio Photography */}
      {(!hero || hero.isVisible) && (
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="relative min-h-[540px] lg:min-h-[640px] flex items-center">
            <img
              src={HERO_STUDIO_IMAGE}
              alt="SHAHBAZ TECH LABS modern dark architectural engineering studio"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#05050A] via-[#05050A]/88 to-[#05050A]/45" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-transparent to-[#05050A]/40" />

            <div className="relative mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-wide text-[#00D4FF]">
                  {pick(
                    lang,
                    hero?.subtitleEn || "SHAHBAZ TECH LABS — Custom Web Engineering",
                    hero?.subtitleHi || "शहबाज़ टेक लैब्स — कस्टम वेब इंजीनियरिंग"
                  )}
                </p>

                <h1
                  className="font-display mt-4 font-bold leading-[1.08] tracking-tight text-[#F4F6FB]"
                  style={{ fontSize: "clamp(2.25rem, 4.4vw, 3.85rem)" }}
                >
                  {pick(
                    lang,
                    hero?.titleEn || "Innovating Ideas. Building the Future.",
                    hero?.titleHi || "विचारों में नवाचार। भविष्य का निर्माण।"
                  )}
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#F4F6FB]/80">
                  {pick(
                    lang,
                    hero?.bodyEn ||
                      "Responsive web applications, bilingual CMS platforms, client portals, and INR billing workflows built cleanly on open-source foundations.",
                    hero?.bodyHi ||
                      "रिस्पॉन्सिव वेब एप्लिकेशन, द्विभाषी CMS प्लेटफॉर्म, क्लाइंट पोर्टल और INR बिलिंग सिस्टम।"
                  )}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate("contact")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-6 py-2.5 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90 focus-electric"
                  >
                    {pick(
                      lang,
                      hero?.ctaLabelEn || "Start Project Enquiry",
                      hero?.ctaLabelHi || "प्रोजेक्ट पूछताछ शुरू करें"
                    )}
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate("pricing")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-[#05050A]/50 px-5 py-2.5 text-sm font-medium text-[#F4F6FB] transition-colors hover:border-[#8B5CF6] hover:text-[#C4B5FD] focus-electric"
                  >
                    {pick(lang, "Explore INR Pricing", "INR मूल्य देखें")}
                  </button>
                </div>

                {/* Inline Language Switcher + Founder Attribution */}
                <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-xs text-[#98A0B8]">
                  <span>
                    {ownerName} <span aria-hidden="true">·</span> {ownerRole}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline">
                    /
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleLang("en")}
                      className={`cursor-pointer border-b pb-0.5 transition-colors ${
                        lang === "en"
                          ? "border-[#00D4FF] font-semibold text-[#F4F6FB]"
                          : "border-transparent text-[#98A0B8] hover:text-[#F4F6FB]"
                      }`}
                    >
                      English
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onToggleLang("hi")}
                      className={`cursor-pointer border-b pb-0.5 transition-colors ${
                        lang === "hi"
                          ? "border-[#00D4FF] font-semibold text-[#F4F6FB]"
                          : "border-transparent text-[#98A0B8] hover:text-[#F4F6FB]"
                      }`}
                    >
                      हिंदी
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 02: Value Proposition Strip */}
      {(!valueProp || valueProp.isVisible) && (
        <section className="border-b border-white/10 bg-[#080A12]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-end lg:px-8">
            <div className="lg:col-span-6">
              <p className="text-xs text-[#98A0B8]">
                {pick(lang, valueProp?.subtitleEn || "", valueProp?.subtitleHi || "")}
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                {pick(lang, valueProp?.titleEn || "", valueProp?.titleHi || "")}
              </h2>
            </div>
            <div className="lg:col-span-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <p className="max-w-md text-sm leading-relaxed text-[#98A0B8]">
                {pick(lang, valueProp?.bodyEn || "", valueProp?.bodyHi || "")}
              </p>
              <button
                type="button"
                onClick={() => onNavigate("services")}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
              >
                {pick(lang, valueProp?.ctaLabelEn || "Explore Services", valueProp?.ctaLabelHi || "सेवाएं देखें")}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Section 03 & 04: Asymmetric Core Capabilities + Architecture Visual */}
      {(!coreSec || coreSec.isVisible) && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
                {pick(lang, coreSec?.titleEn || "Core Capabilities", coreSec?.titleHi || "प्रमुख क्षमताएं")}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#98A0B8]">
                {pick(lang, coreSec?.subtitleEn || "", coreSec?.subtitleHi || "")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("services")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
            >
              {pick(lang, "All Services", "सभी सेवाएं")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 divide-y divide-white/10 border-t border-b border-white/10">
              {services.slice(0, 4).map((srv, idx) => (
                <div
                  key={srv.id}
                  className="grid gap-4 py-6 sm:grid-cols-12 sm:items-start"
                >
                  <div className="sm:col-span-1 font-mono text-xs tabular-nums text-[#00D4FF]">
                    {String(idx + 1).padStart(2, "0")}.
                  </div>
                  <div className="sm:col-span-8">
                    <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, srv.titleEn, srv.titleHi)}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#98A0B8]">
                      {pick(lang, srv.summaryEn, srv.summaryHi)}
                    </p>
                  </div>
                  <div className="sm:col-span-3 sm:text-right">
                    <p className="text-[11px] text-[#98A0B8]">
                      {pick(lang, "From (indicative)", "प्रारंभिक (संकेतात्मक)")}
                    </p>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#F4F6FB]">
                      {formatINR(srv.startingPriceInr)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {(!archSec || archSec.isVisible) && (
              <div className="lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]">
                <div className="relative h-64 lg:h-72 overflow-hidden bg-[#05050A]">
                  <img
                    src={CAPABILITY_ARCH_IMAGE}
                    alt="Layered modular software architecture visualization"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0C0E18] via-transparent to-transparent" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#F4F6FB]">
                      {pick(lang, archSec?.titleEn || "", archSec?.titleHi || "")}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
                      {pick(lang, archSec?.bodyEn || "", archSec?.bodyHi || "")}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-white/10 pt-4 text-xs text-[#98A0B8]">
                    {pick(
                      lang,
                      "Frontend · REST API · Persistent Store · Bilingual CMS · INR Billing",
                      "फ्रंटएंड · REST API · डेटाबेस · द्विभाषी CMS · INR बिलिंग"
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 05: Delivery Process */}
      {(!processSec || processSec.isVisible) && (
        <section className="border-y border-white/10 bg-[#080A12] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                {pick(lang, processSec?.titleEn || "How We Build", processSec?.titleHi || "हमारी कार्य प्रक्रिया")}
              </h2>
              <p className="mt-2 text-sm text-[#98A0B8]">
                {pick(lang, processSec?.subtitleEn || "", processSec?.subtitleHi || "")}
              </p>
            </div>

            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {processSteps.map((step) => (
                <div
                  key={step.num}
                  className="border-t border-white/15 pt-5"
                >
                  <p className="font-mono text-xs tabular-nums text-[#8B5CF6]">
                    {step.num}
                  </p>
                  <h3 className="font-display mt-3 text-base font-semibold text-[#F4F6FB]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section 06: Portfolio Showcase (Strict Placeholder Honesty) */}
      {(!portfolioSec || portfolioSec.isVisible) && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                {pick(lang, portfolioSec?.titleEn || "Selected Work", portfolioSec?.titleHi || "चयनित प्रोजेक्ट")}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#98A0B8]">
                {pick(lang, portfolioSec?.bodyEn || "", portfolioSec?.bodyHi || "")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("portfolio")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
            >
              {pick(lang, "Open Portfolio", "पोर्टफोलियो खोलें")}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {(() => {
              const web = portfolio.find((p) => p.demoType === "WEBSITE");
              const game = portfolio.find((p) => p.demoType === "GAME");
              const app = portfolio.find((p) => p.demoType === "APP");
              const picks = [web, game, app].filter((x): x is PortfolioItem => Boolean(x));
              const featured = picks.length >= 3 ? picks : portfolio.slice(0, 3);
              return featured.map((item) => {
                const isInteractive = Boolean(item.demoKey && item.demoType && item.demoType !== "EXTERNAL");
                return (
                  <div
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]"
                  >
                    <DemoThumbnail
                      item={item}
                      lang={lang}
                      onClick={() => {
                        if (isInteractive) setPreviewItem(item);
                      }}
                    />
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <p className="text-[11px] text-[#98A0B8]">
                          {item.category}
                          {item.isConceptDemo && (
                            <span className="ml-2 text-amber-300 font-medium">
                              · {pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
                            </span>
                          )}
                        </p>
                        <h3 className="font-display mt-2 text-lg font-semibold text-[#F4F6FB]">
                          {pick(lang, item.titleEn, item.titleHi)}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
                          {pick(lang, item.summaryEn, item.summaryHi)}
                        </p>
                      </div>
                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                        <p className="truncate font-mono text-[11px] text-[#98A0B8]">
                          {item.techStack.join(" · ")}
                        </p>
                        {isInteractive && (
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#00D4FF] px-3 py-1.5 text-xs font-semibold text-[#05050A]"
                          >
                            <Play className="h-3 w-3" />
                            {pick(lang, "Live Preview", "लाइव प्रीव्यू")}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </section>
      )}

      {/* Section 07: INR Pricing Preview */}
      {(!pricingSec || pricingSec.isVisible) && (
        <section className="border-y border-white/10 bg-[#080A12] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                  {pick(lang, pricingSec?.titleEn || "Transparent INR Pricing", pricingSec?.titleHi || "पारदर्शी INR मूल्य")}
                </h2>
                <p className="mt-2 max-w-xl text-sm text-[#98A0B8]">
                  {pick(lang, pricingSec?.bodyEn || "", pricingSec?.bodyHi || "")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("pricing")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
              >
                {pick(lang, "Compare & Estimate", "तुलना और अनुमान")}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {pricingPlans.slice(0, 3).map((plan) => (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-xl border p-6 ${
                    plan.isPopular
                      ? "border-[#00D4FF]/50 bg-[#0C0E18]"
                      : "border-white/10 bg-[#0C0E18]/60"
                  }`}
                >
                  <div>
                    <p className="text-xs text-[#98A0B8]">
                      {pick(lang, plan.audienceEn, plan.audienceHi)}
                    </p>
                    <h3 className="font-display mt-2 text-xl font-semibold text-[#F4F6FB]">
                      {pick(lang, plan.nameEn, plan.nameHi)}
                    </h3>
                    <p className="mt-4 font-mono text-3xl font-bold tabular-nums text-[#F4F6FB]">
                      {formatINR(plan.priceInr)}
                    </p>
                    <p className="mt-1 text-xs text-[#98A0B8]">
                      {plan.isPlaceholderPrice
                        ? pick(lang, "Placeholder benchmark · ", "संकेतात्मक मूल्य · ")
                        : ""}
                      {plan.billingCycle === "ONE_TIME"
                        ? pick(lang, "One-time", "एक बार")
                        : plan.billingCycle === "MONTHLY"
                          ? pick(lang, "Monthly", "मासिक")
                          : pick(lang, "Custom scope", "कस्टम स्कोप")}
                    </p>

                    <ul className="mt-6 space-y-2.5 text-sm text-[#F4F6FB]/85">
                      {(lang === "hi" ? plan.featuresHi : plan.featuresEn).map((f) => (
                        <li key={f} className="border-b border-white/5 pb-2">
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate("contact")}
                    className={`mt-6 min-h-[42px] w-full cursor-pointer rounded-lg text-sm font-semibold transition-colors ${
                      plan.isPopular
                        ? "bg-[#00D4FF] text-[#05050A] hover:opacity-90"
                        : "border border-white/20 text-[#F4F6FB] hover:border-[#00D4FF] hover:text-[#00D4FF]"
                    }`}
                  >
                    {pick(lang, "Request Quote", "कोटेशन मांगें")}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section 08 & 09: Founder Spotlight Split */}
      {(!founderSec || founderSec.isVisible) && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]">
              <img
                src={FOUNDER_WORKSPACE_IMAGE}
                alt="SHAHBAZ TECH LABS founder workstation"
                referrerPolicy="no-referrer"
                className="h-full min-h-[300px] w-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3.5">
                  {(() => {
                    const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
                    const rawFounderPhoto = founderPhotoSetting
                      ? founderPhotoSetting.valueEn.trim()
                      : DEFAULT_FOUNDER_PHOTO;
                    const resolvedFounderPhoto = rawFounderPhoto
                      ? safeAssetOrHttpUrl(rawFounderPhoto)
                      : null;
                    return resolvedFounderPhoto ? (
                      <img
                        src={resolvedFounderPhoto}
                        alt={`${ownerName} — ${ownerRole}`}
                        className="h-12 w-12 shrink-0 rounded-full border border-[#00D4FF]/50 bg-[#E9EEF5] object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#00D4FF]/45 bg-[#12172D] text-xs font-bold text-[#00D4FF]">
                        {getInitials(ownerName)}
                      </div>
                    );
                  })()}
                  <div>
                    <p className="text-xs font-semibold text-[#8B5CF6]">
                      {ownerName} <span aria-hidden="true">·</span> {ownerRole}
                    </p>
                    <p className="text-[11px] text-[#98A0B8]">
                      Burnpur, Asansol · West Bengal
                    </p>
                  </div>
                </div>
                <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
                  {pick(lang, founderSec?.titleEn || "Led by MD SHAHBAZ", founderSec?.titleHi || "मो. शहबाज़ के नेतृत्व में")}
                </h2>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#98A0B8]">
                  {pick(lang, founderSec?.bodyEn || "", founderSec?.bodyHi || "")}
                </p>

                {(!openSourceSec || openSourceSec.isVisible) && (
                  <div className="mt-8 border-t border-white/10 pt-6">
                    <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, openSourceSec?.titleEn || "", openSourceSec?.titleHi || "")}
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#98A0B8]">
                      {pick(lang, openSourceSec?.bodyEn || "", openSourceSec?.bodyHi || "")}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => onNavigate("about")}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                >
                  {pick(lang, "Read Agency Story", "एजेंसी का परिचय पढ़ें")}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 10: FAQ Accordion */}
      {(!faqSec || faqSec.isVisible) && (
        <section className="border-t border-white/10 bg-[#080A12] py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
              {pick(lang, faqSec?.titleEn || "Frequently Asked Questions", faqSec?.titleHi || "सामान्य प्रश्न")}
            </h2>
            <p className="mt-2 text-sm text-[#98A0B8]">
              {pick(lang, faqSec?.subtitleEn || "", faqSec?.subtitleHi || "")}
            </p>

            <div className="mt-10 divide-y divide-white/10 border-t border-b border-white/10">
              {chatbotKb.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-sm font-medium text-[#F4F6FB] hover:text-[#00D4FF] sm:text-base"
                    >
                      <span>{pick(lang, item.questionEn, item.questionHi)}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#98A0B8]" />
                      )}
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-[#98A0B8]">
                        {pick(lang, item.answerEn, item.answerHi)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Section 11 & 12: Lead Capture CTA & Honesty Note */}
      {(!ctaSec || ctaSec.isVisible) && (
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-white/15 bg-[#0C0E18] p-8 sm:p-12">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                  {pick(lang, ctaSec?.titleEn || "", ctaSec?.titleHi || "")}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#98A0B8]">
                  {pick(lang, ctaSec?.bodyEn || "", ctaSec?.bodyHi || "")}
                </p>
                {(!trustSec || trustSec.isVisible) && (
                  <p className="mt-4 text-xs text-[#98A0B8]/80">
                    {pick(lang, trustSec?.subtitleEn || "", trustSec?.subtitleHi || "")}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate("contact")}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-6 py-3 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90"
              >
                {pick(lang, ctaSec?.ctaLabelEn || "Submit Enquiry", ctaSec?.ctaLabelHi || "पूछताछ भेजें")}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      )}
      {previewItem && (
        <DemoPreviewModal
          item={previewItem}
          items={portfolio}
          lang={lang}
          onClose={() => setPreviewItem(null)}
          onSelectItem={setPreviewItem}
          onRequestSimilar={(title) => {
            setPreviewItem(null);
            onSelectService?.(`Similar to: ${title}`);
            onNavigate("contact");
          }}
        />
      )}
    </div>
  );
}
