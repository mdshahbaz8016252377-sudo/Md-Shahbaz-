import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Linkedin,
  Play,
  Star,
  X,
} from "lucide-react";
import { DemoThumbnail } from "../components/DemoThumbnail";
import { DemoPreviewModal } from "../components/DemoPreviewModal";
import { DigitalBusinessCardSection } from "../components/DigitalBusinessCardSection";
import { CmsCustomSectionCard, SectionMediaBlock, hasSectionMedia } from "../components/SectionMediaBlock";
import { RichTextContent } from "../components/RichTextContent";
import type {
  BlogPostRecord,
  ChatbotKbItem,
  CmsSection,
  Language,
  OfferRecord,
  PortfolioItem,
  PricingPlan,
  ServiceItem,
  SiteSetting,
  TestimonialRecord,
} from "../types";
import {
  DEFAULT_FOUNDER_PHOTO,
  HERO_STUDIO_IMAGE,
  formatINR,
  getInitials,
  getSectionByKey,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
} from "../lib/format";
import { formatOfferBadge, getBestDiscountedPrice } from "../lib/offers";
import { getProcessSteps, getStudioImages } from "../lib/siteBlocks";
import {
  getSectionStyleProps,
  resolveCtaTarget,
  triggerCtaNavigation,
} from "../lib/sectionStyle";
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
  offers?: OfferRecord[];
  testimonials?: TestimonialRecord[];
  blogPosts?: BlogPostRecord[];
  onNavigate: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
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
  offers = [],
  testimonials = [],
  blogPosts = [],
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
  onSelectService,
}: HomePageProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(chatbotKb[0]?.id ?? null);
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);
  const [activePost, setActivePost] = useState<BlogPostRecord | null>(null);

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
  const linkedinUrl = safeHref(
    getSettingValue(
      settings,
      "social_linkedin",
      lang,
      "https://www.linkedin.com/in/mohammad-shahbaz-847184236/"
    )
  );

  const studioImages = getStudioImages(settings);
  const processSteps = getProcessSteps(settings).map((s) => ({
    num: s.num,
    title: pick(lang, s.titleEn, s.titleHi),
    desc: pick(lang, s.descEn, s.descHi),
  }));

  const handleCta = (rawUrl: string | undefined, fallback: AppRoute) => {
    const target = resolveCtaTarget(rawUrl, fallback);
    triggerCtaNavigation(target, { onNavigate, onOpenCustomPage, onOpenBlogPost });
  };

  const heroStyles = getSectionStyleProps(hero, { defaultPad: "" });
  const valueStyles = getSectionStyleProps(valueProp, { defaultPad: "" });
  const coreStyles = getSectionStyleProps(coreSec, { defaultPad: "py-20 px-4 sm:px-6 lg:px-8" });
  const archStyles = getSectionStyleProps(archSec, { defaultPad: "" });
  const processStyles = getSectionStyleProps(processSec, { defaultPad: "py-20" });
  const portfolioStyles = getSectionStyleProps(portfolioSec, { defaultPad: "py-20 px-4 sm:px-6 lg:px-8" });
  const pricingStyles = getSectionStyleProps(pricingSec, { defaultPad: "py-20" });
  const founderStyles = getSectionStyleProps(founderSec, { defaultPad: "py-20 px-4 sm:px-6 lg:px-8" });
  const faqStyles = getSectionStyleProps(faqSec, { defaultPad: "py-20" });
  const ctaStyles = getSectionStyleProps(ctaSec, { defaultPad: "p-8 sm:p-12" });

  const orderedBlocks: Array<{ id: string; sortOrder: number; node: ReactNode }> = [];

  return (
    <div>
      {/* Section 01: Hero with Full-Bleed Architectural Studio Photography */}
      {(!hero || hero.isVisible) &&
        orderedBlocks.push({
          id: "hero_primary",
          sortOrder: hero?.sortOrder ?? 1,
          node: (
            <section
              key="hero_primary"
              className={`relative overflow-hidden border-b border-white/10 ${heroStyles.animClass}`}
              style={heroStyles.sectionStyle}
            >
              <div className="relative flex min-h-[540px] items-center lg:min-h-[640px]">
                <img
                  src={(hero?.bannerUrl && safeAssetOrHttpUrl(hero.bannerUrl)) || HERO_STUDIO_IMAGE}
                  alt={pick(
                    lang,
                    "SHAHBAZ TECH LABS modern dark web engineering studio background",
                    "शहबाज़ टेक लैब्स का आधुनिक वेब इंजीनियरिंग स्टूडियो"
                  )}
                  referrerPolicy="no-referrer"
                  fetchPriority="high"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#05050A] via-[#05050A]/88 to-[#05050A]/45" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#05050A] via-transparent to-[#05050A]/40" />

                <div className="relative mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                  <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                    <div className={hero?.imageUrl || hero?.videoUrl ? "lg:col-span-7" : "lg:col-span-8 max-w-2xl"}>
                      <p
                        className="text-xs font-medium tracking-wide text-[#00D4FF]"
                        style={heroStyles.accentTextStyle}
                      >
                        {pick(
                          lang,
                          hero?.subtitleEn || "SHAHBAZ TECH LABS — Custom Web Engineering",
                          hero?.subtitleHi || "शहबाज़ टेक लैब्स — कस्टम वेब इंजीनियरिंग"
                        )}
                      </p>

                      <h1
                        className="font-display mt-4 font-bold leading-[1.08] tracking-tight text-[#F4F6FB]"
                        style={{ fontSize: "clamp(1.95rem, 4.4vw, 3.85rem)" }}
                      >
                        {pick(
                          lang,
                          hero?.titleEn || "Innovating Ideas. Building the Future.",
                          hero?.titleHi || "विचारों में नवाचार। भविष्य का निर्माण।"
                        )}
                      </h1>

                      <RichTextContent
                        text={pick(
                          lang,
                          hero?.bodyEn ||
                            "Responsive web applications, bilingual CMS platforms, client portals, and INR billing workflows built cleanly on open-source foundations.",
                          hero?.bodyHi ||
                            "रिस्पॉन्सिव वेब एप्लिकेशन, द्विभाषी CMS प्लेटफॉर्म, क्लाइंट पोर्टल और INR बिलिंग सिस्टम।"
                        )}
                        className="mt-5 max-w-xl text-base text-[#F4F6FB]/80"
                      />

                      <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
                        <button
                          type="button"
                          onClick={() => handleCta(hero?.ctaUrl, "contact")}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-6 py-2.5 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90 focus-electric"
                          style={heroStyles.accentBgStyle}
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

                    {(hero?.imageUrl || hero?.videoUrl) && (
                      <div className="lg:col-span-5">
                        <SectionMediaBlock
                          imageUrl={hero?.imageUrl}
                          videoUrl={hero?.videoUrl}
                          alt={pick(lang, hero?.titleEn || "Hero Showcase", hero?.titleHi || "हीरो शोकेस")}
                          compact
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          ),
        }) && null}

      {/* Section 02: Value Proposition Strip */}
      {(!valueProp || valueProp.isVisible) &&
        orderedBlocks.push({
          id: "value_proposition",
          sortOrder: valueProp?.sortOrder ?? 2,
          node: (
            <section
              key="value_proposition"
              className={`border-b border-white/10 bg-[#080A12] ${valueStyles.animClass}`}
              style={valueStyles.sectionStyle}
            >
              <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
                  <div className="lg:col-span-6">
                    <p
                      className="text-xs text-[#98A0B8]"
                      style={valueStyles.accentTextStyle}
                    >
                      {pick(lang, valueProp?.subtitleEn || "", valueProp?.subtitleHi || "")}
                    </p>
                    <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                      {pick(lang, valueProp?.titleEn || "", valueProp?.titleHi || "")}
                    </h2>
                  </div>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:col-span-6">
                    <RichTextContent
                      text={pick(lang, valueProp?.bodyEn || "", valueProp?.bodyHi || "")}
                      className="max-w-md text-sm text-[#98A0B8]"
                    />
                    <button
                      type="button"
                      onClick={() => handleCta(valueProp?.ctaUrl, "services")}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                      style={valueStyles.accentTextStyle}
                    >
                      {pick(lang, valueProp?.ctaLabelEn || "Explore Services", valueProp?.ctaLabelHi || "सेवाएं देखें")}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {hasSectionMedia(valueProp) && (
                  <SectionMediaBlock
                    bannerUrl={valueProp?.bannerUrl}
                    imageUrl={valueProp?.imageUrl}
                    videoUrl={valueProp?.videoUrl}
                    alt={pick(lang, valueProp?.titleEn || "Value Proposition", valueProp?.titleHi || "मूल्य प्रस्ताव")}
                    compact
                    className="mt-8"
                  />
                )}
              </div>
            </section>
          ),
        }) && null}

      {/* Section 03 & 04: Asymmetric Core Capabilities + Architecture Visual */}
      {(!coreSec || coreSec.isVisible) &&
        orderedBlocks.push({
          id: "core_services_overview",
          sortOrder: coreSec?.sortOrder ?? 3,
          node: (
            <section
              key="core_services_overview"
              className={`mx-auto max-w-7xl ${coreStyles.padClass} ${coreStyles.animClass}`}
              style={coreStyles.sectionStyle}
            >
              <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
                    {pick(lang, coreSec?.titleEn || "Core Capabilities", coreSec?.titleHi || "प्रमुख क्षमताएं")}
                  </h2>
                  <p className="mt-2 max-w-xl text-sm text-[#98A0B8]">
                    {pick(lang, coreSec?.subtitleEn || "", coreSec?.subtitleHi || "")}
                  </p>
                  {coreSec && (coreSec.bodyEn || coreSec.bodyHi) && (
                    <RichTextContent
                      text={pick(lang, coreSec.bodyEn, coreSec.bodyHi)}
                      className="mt-2 max-w-2xl text-xs text-[#98A0B8]"
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleCta(coreSec?.ctaUrl, "services")}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                  style={coreStyles.accentTextStyle}
                >
                  {pick(lang, coreSec?.ctaLabelEn || "All Services", coreSec?.ctaLabelHi || "सभी सेवाएं")}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {hasSectionMedia(coreSec) && (
                <SectionMediaBlock
                  bannerUrl={coreSec?.bannerUrl}
                  imageUrl={coreSec?.imageUrl}
                  videoUrl={coreSec?.videoUrl}
                  alt={pick(lang, coreSec?.titleEn || "Core Capabilities", coreSec?.titleHi || "प्रमुख क्षमताएं")}
                  className="mb-8"
                />
              )}

              <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
                <div className="lg:col-span-7 divide-y divide-white/10 border-t border-b border-white/10">
                  {services.slice(0, 4).map((srv, idx) => {
                    const priceInfo = getBestDiscountedPrice(
                      srv.startingPriceInr,
                      offers,
                      "SERVICE",
                      srv.id
                    );
                    return (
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
                            {formatINR(priceInfo.finalInr)}
                          </p>
                          {priceInfo.hasDiscount && priceInfo.offer && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 sm:justify-end">
                              <span className="font-mono text-[11px] tabular-nums text-[#98A0B8] line-through">
                                {formatINR(priceInfo.originalInr)}
                              </span>
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                                {formatOfferBadge(priceInfo.offer, lang)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(!archSec || archSec.isVisible) && (
                  <div
                    className={`lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border bg-[#0C0E18] ${archStyles.borderClass} ${archStyles.animClass}`}
                    style={archStyles.sectionStyle}
                  >
                    <div className="relative h-64 lg:h-72 overflow-hidden bg-[#05050A]">
                      <img
                        src={
                          (archSec?.imageUrl && safeAssetOrHttpUrl(archSec.imageUrl)) ||
                          studioImages.capabilityArchUrl
                        }
                        alt={pick(
                          lang,
                          "Layered full-stack web application architecture illustration by SHAHBAZ TECH LABS",
                          "शहबाज़ टेक लैब्स द्वारा फुल-स्टैक वेब आर्किटेक्चर चित्रण"
                        )}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0C0E18] via-transparent to-transparent" />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-[#F4F6FB]">
                          {pick(lang, archSec?.titleEn || "", archSec?.titleHi || "")}
                        </h3>
                        <RichTextContent
                          text={pick(lang, archSec?.bodyEn || "", archSec?.bodyHi || "")}
                          className="mt-2 text-sm text-[#98A0B8]"
                        />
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
          ),
        }) && null}

      {/* Section 05: Delivery Process */}
      {(!processSec || processSec.isVisible) &&
        orderedBlocks.push({
          id: "delivery_process",
          sortOrder: processSec?.sortOrder ?? 5,
          node: (
            <section
              key="delivery_process"
              className={`border-y border-white/10 bg-[#080A12] ${processStyles.padClass} ${processStyles.animClass}`}
              style={processStyles.sectionStyle}
            >
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="max-w-2xl">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                    {pick(lang, processSec?.titleEn || "How We Build", processSec?.titleHi || "हमारी कार्य प्रक्रिया")}
                  </h2>
                  <p className="mt-2 text-sm text-[#98A0B8]">
                    {pick(lang, processSec?.subtitleEn || "", processSec?.subtitleHi || "")}
                  </p>
                </div>

                {hasSectionMedia(processSec) && (
                  <SectionMediaBlock
                    bannerUrl={processSec?.bannerUrl}
                    imageUrl={processSec?.imageUrl}
                    videoUrl={processSec?.videoUrl}
                    alt={pick(lang, processSec?.titleEn || "How We Build", processSec?.titleHi || "हमारी कार्य प्रक्रिया")}
                    className="mt-8"
                  />
                )}

                <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                  {processSteps.map((step) => (
                    <div
                      key={step.num}
                      className="border-t border-white/15 pt-5"
                    >
                      <p
                        className="font-mono text-xs tabular-nums text-[#8B5CF6]"
                        style={processStyles.accentTextStyle}
                      >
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
          ),
        }) && null}

      {/* Section 06: Portfolio Showcase (Strict Placeholder Honesty + 32 Demos) */}
      {(!portfolioSec || portfolioSec.isVisible) &&
        orderedBlocks.push({
          id: "portfolio_showcase",
          sortOrder: portfolioSec?.sortOrder ?? 6,
          node: (
            <section
              key="portfolio_showcase"
              className={`mx-auto max-w-7xl ${portfolioStyles.padClass} ${portfolioStyles.animClass}`}
              style={portfolioStyles.sectionStyle}
            >
              <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                    {pick(lang, portfolioSec?.titleEn || "Selected Work", portfolioSec?.titleHi || "चयनित प्रोजेक्ट")}
                  </h2>
                  <RichTextContent
                    text={pick(lang, portfolioSec?.bodyEn || "", portfolioSec?.bodyHi || "")}
                    className="mt-2 max-w-xl text-sm text-[#98A0B8]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleCta(portfolioSec?.ctaUrl, "portfolio")}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                  style={portfolioStyles.accentTextStyle}
                >
                  {pick(lang, portfolioSec?.ctaLabelEn || "Open Portfolio", portfolioSec?.ctaLabelHi || "पोर्टफोलियो खोलें")}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {hasSectionMedia(portfolioSec) && (
                <SectionMediaBlock
                  bannerUrl={portfolioSec?.bannerUrl}
                  imageUrl={portfolioSec?.imageUrl}
                  videoUrl={portfolioSec?.videoUrl}
                  alt={pick(lang, portfolioSec?.titleEn || "Selected Work", portfolioSec?.titleHi || "चयनित प्रोजेक्ट")}
                  className="mb-8"
                />
              )}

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
                                <span className="ml-2 font-medium text-amber-300">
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
          ),
        }) && null}

      {/* Section 07: INR Pricing Preview */}
      {(!pricingSec || pricingSec.isVisible) &&
        orderedBlocks.push({
          id: "pricing_preview",
          sortOrder: pricingSec?.sortOrder ?? 7,
          node: (
            <section
              key="pricing_preview"
              className={`border-y border-white/10 bg-[#080A12] ${pricingStyles.padClass} ${pricingStyles.animClass}`}
              style={pricingStyles.sectionStyle}
            >
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                      {pick(lang, pricingSec?.titleEn || "Transparent INR Pricing", pricingSec?.titleHi || "पारदर्शी INR मूल्य")}
                    </h2>
                    <RichTextContent
                      text={pick(lang, pricingSec?.bodyEn || "", pricingSec?.bodyHi || "")}
                      className="mt-2 max-w-xl text-sm text-[#98A0B8]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCta(pricingSec?.ctaUrl, "pricing")}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                    style={pricingStyles.accentTextStyle}
                  >
                    {pick(lang, pricingSec?.ctaLabelEn || "Compare & Estimate", pricingSec?.ctaLabelHi || "तुलना और अनुमान")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {hasSectionMedia(pricingSec) && (
                  <SectionMediaBlock
                    bannerUrl={pricingSec?.bannerUrl}
                    imageUrl={pricingSec?.imageUrl}
                    videoUrl={pricingSec?.videoUrl}
                    alt={pick(lang, pricingSec?.titleEn || "INR Pricing", pricingSec?.titleHi || "INR मूल्य")}
                    className="mb-8"
                  />
                )}

                <div className="grid gap-6 md:grid-cols-3">
                  {pricingPlans.slice(0, 3).map((plan) => {
                    const priceInfo = getBestDiscountedPrice(
                      plan.priceInr,
                      offers,
                      "PLAN",
                      plan.id
                    );
                    return (
                      <div
                        key={plan.id}
                        className={`flex flex-col justify-between rounded-xl border p-6 ${
                          plan.isPopular
                            ? "border-[#00D4FF]/50 bg-[#0C0E18]"
                            : "border-white/10 bg-[#0C0E18]/60"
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
                          <h3 className="font-display mt-2 text-xl font-semibold text-[#F4F6FB]">
                            {pick(lang, plan.nameEn, plan.nameHi)}
                          </h3>
                          <div className="mt-4 flex flex-wrap items-baseline gap-2">
                            <p className="font-mono text-3xl font-bold tabular-nums text-[#F4F6FB]">
                              {formatINR(priceInfo.finalInr)}
                            </p>
                            {priceInfo.hasDiscount && (
                              <p className="font-mono text-sm tabular-nums text-[#98A0B8] line-through">
                                {formatINR(priceInfo.originalInr)}
                              </p>
                            )}
                          </div>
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
                    );
                  })}
                </div>
              </div>
            </section>
          ),
        }) && null}

      {/* Section 08 & 09: Founder Spotlight Split */}
      {(!founderSec || founderSec.isVisible) &&
        orderedBlocks.push({
          id: "founder_spotlight",
          sortOrder: founderSec?.sortOrder ?? 8,
          node: (
            <section
              key="founder_spotlight"
              className={`mx-auto max-w-7xl ${founderStyles.padClass} ${founderStyles.animClass}`}
              style={founderStyles.sectionStyle}
            >
              <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
                <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]">
                  <img
                    src={
                      (founderSec?.imageUrl && safeAssetOrHttpUrl(founderSec.imageUrl)) ||
                      studioImages.founderWorkspaceUrl
                    }
                    alt={pick(
                      lang,
                      "MD SHAHBAZ founder workstation at SHAHBAZ TECH LABS web development studio in Asansol",
                      "आसनसोल में शहबाज़ टेक लैब्स के संस्थापक मो. शहबाज़ का कार्यस्थल"
                    )}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full min-h-[300px] w-full object-cover"
                  />
                </div>
                <div className="flex flex-col justify-between lg:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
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
                              loading="lazy"
                              decoding="async"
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

                      {linkedinUrl && (
                        <a
                          href={linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${ownerName} LinkedIn Profile`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0A66C2]/45 bg-[#0A66C2]/15 px-3 py-1.5 text-xs font-semibold text-[#70B5F9] transition-colors hover:border-[#70B5F9] hover:bg-[#0A66C2]/25"
                        >
                          <Linkedin className="h-3.5 w-3.5" />
                          <span>Connect on LinkedIn</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                      )}
                    </div>
                    <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
                      {pick(lang, founderSec?.titleEn || "Led by MD SHAHBAZ", founderSec?.titleHi || "मो. शहबाज़ के नेतृत्व में")}
                    </h2>
                    <RichTextContent
                      text={pick(lang, founderSec?.bodyEn || "", founderSec?.bodyHi || "")}
                      className="mt-4 max-w-2xl text-base text-[#98A0B8]"
                    />

                    {(founderSec?.bannerUrl || founderSec?.videoUrl) && (
                      <SectionMediaBlock
                        bannerUrl={founderSec?.bannerUrl}
                        videoUrl={founderSec?.videoUrl}
                        alt={pick(lang, founderSec?.titleEn || "Founder Spotlight", founderSec?.titleHi || "संस्थापक")}
                        compact
                        className="mt-5"
                      />
                    )}

                    {(!openSourceSec || openSourceSec.isVisible) && (
                      <div className="mt-8 border-t border-white/10 pt-6">
                        <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
                          {pick(lang, openSourceSec?.titleEn || "", openSourceSec?.titleHi || "")}
                        </h3>
                        <RichTextContent
                          text={pick(lang, openSourceSec?.bodyEn || "", openSourceSec?.bodyHi || "")}
                          className="mt-2 max-w-2xl text-sm text-[#98A0B8]"
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-8">
                    <button
                      type="button"
                      onClick={() => handleCta(founderSec?.ctaUrl, "about")}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
                      style={founderStyles.accentTextStyle}
                    >
                      {pick(lang, founderSec?.ctaLabelEn || "Read Agency Story", founderSec?.ctaLabelHi || "एजेंसी का परिचय पढ़ें")}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ),
        }) && null}

      {/* Section 10: FAQ Accordion */}
      {(!faqSec || faqSec.isVisible) &&
        orderedBlocks.push({
          id: "faq_section",
          sortOrder: faqSec?.sortOrder ?? 10,
          node: (
            <section
              key="faq_section"
              className={`border-t border-white/10 bg-[#080A12] ${faqStyles.padClass} ${faqStyles.animClass}`}
              style={faqStyles.sectionStyle}
            >
              <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                  {pick(lang, faqSec?.titleEn || "Frequently Asked Questions", faqSec?.titleHi || "सामान्य प्रश्न")}
                </h2>
                <p className="mt-2 text-sm text-[#98A0B8]">
                  {pick(lang, faqSec?.subtitleEn || "", faqSec?.subtitleHi || "")}
                </p>

                {hasSectionMedia(faqSec) && (
                  <SectionMediaBlock
                    bannerUrl={faqSec?.bannerUrl}
                    imageUrl={faqSec?.imageUrl}
                    videoUrl={faqSec?.videoUrl}
                    alt={pick(lang, faqSec?.titleEn || "FAQ", faqSec?.titleHi || "सामान्य प्रश्न")}
                    compact
                    className="mt-6"
                  />
                )}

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
          ),
        }) && null}

      {/* Section 11 & 12: Lead Capture CTA & Honesty Note */}
      {(!ctaSec || ctaSec.isVisible) &&
        orderedBlocks.push({
          id: "lead_capture_cta",
          sortOrder: ctaSec?.sortOrder ?? 11,
          node: (
            <section key="lead_capture_cta" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
              <div
                className={`rounded-2xl border bg-[#0C0E18] ${ctaStyles.borderClass} ${ctaStyles.padClass} ${ctaStyles.animClass}`}
                style={ctaStyles.sectionStyle}
              >
                <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
                  <div className="max-w-2xl">
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                      {pick(lang, ctaSec?.titleEn || "", ctaSec?.titleHi || "")}
                    </h2>
                    <RichTextContent
                      text={pick(lang, ctaSec?.bodyEn || "", ctaSec?.bodyHi || "")}
                      className="mt-3 text-sm text-[#98A0B8]"
                    />
                    {(!trustSec || trustSec.isVisible) && (
                      <p className="mt-4 text-xs text-[#98A0B8]/80">
                        {pick(lang, trustSec?.subtitleEn || "", trustSec?.subtitleHi || "")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCta(ctaSec?.ctaUrl, "contact")}
                    className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-6 py-3 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90"
                    style={ctaStyles.accentBgStyle}
                  >
                    {pick(lang, ctaSec?.ctaLabelEn || "Submit Enquiry", ctaSec?.ctaLabelHi || "पूछताछ भेजें")}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                {hasSectionMedia(ctaSec) && (
                  <SectionMediaBlock
                    bannerUrl={ctaSec?.bannerUrl}
                    imageUrl={ctaSec?.imageUrl}
                    videoUrl={ctaSec?.videoUrl}
                    alt={pick(lang, ctaSec?.titleEn || "Lead Capture", ctaSec?.titleHi || "संपर्क")}
                    compact
                    className="mt-8"
                  />
                )}
              </div>
            </section>
          ),
        }) && null}

      {/* Custom Home Sections interleaved at exact CMS sortOrder */}
      {(sections
        .filter((s) => s.page === "home" && s.isCustom && s.isVisible)
        .forEach((sec) => {
          orderedBlocks.push({
            id: sec.id,
            sortOrder: sec.sortOrder,
            node: (
              <div key={sec.id} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <CmsCustomSectionCard
                  sec={sec}
                  lang={lang}
                  onNavigate={onNavigate}
                  onOpenCustomPage={onOpenCustomPage}
                  onOpenBlogPost={onOpenBlogPost}
                />
              </div>
            ),
          });
        }),
      null)}

      {/* Executive Digital Business Card right below Navbar */}
      <DigitalBusinessCardSection lang={lang} settings={settings} />

      {orderedBlocks
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((block) => block.node)}

      {/* Client Testimonials (only rendered when Admin has published reviews) */}
      {testimonials.length > 0 && (
        <section className="border-t border-white/10 bg-[#05050A] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
              {pick(lang, "Client Testimonials", "क्लाइंट अनुभव")}
            </h2>
            <p className="mt-2 text-sm text-[#98A0B8]">
              {pick(
                lang,
                "Feedback published from verified client collaborations.",
                "सत्यापित क्लाइंट प्रोजेक्ट्स से प्राप्त अनुभव।"
              )}
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {testimonials.map((t) => {
                const avatar = t.avatarUrl ? safeAssetOrHttpUrl(t.avatarUrl) : null;
                const rating = Math.max(1, Math.min(5, Math.round(t.rating || 5)));
                return (
                  <article
                    key={t.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0C0E18] p-6"
                  >
                    <div>
                      <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
                        {Array.from({ length: rating }).map((_, i) => (
                          <Star
                            key={i}
                            className="h-4 w-4 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-[#F4F6FB]/90">
                        “{pick(lang, t.quoteEn, t.quoteHi || t.quoteEn)}”
                      </p>
                    </div>
                    <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-4">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={t.name}
                          loading="lazy"
                          decoding="async"
                          className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#00D4FF]/35 bg-[#12172D] text-xs font-bold text-[#00D4FF]">
                          {getInitials(t.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F4F6FB]">
                          {t.name}
                        </p>
                        <p className="truncate text-xs text-[#98A0B8]">
                          {[t.role, t.company].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Latest Updates / Blog (links to dedicated Blog Archive & Detail pages) */}
      {blogPosts.length > 0 && (
        <section className="border-t border-white/10 bg-[#080A12] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
                  {pick(lang, "Latest Updates & Articles", "ताज़ा अपडेट और लेख")}
                </h2>
                <p className="mt-2 text-sm text-[#98A0B8]">
                  {pick(
                    lang,
                    "Notes, announcements, and guides from SHAHBAZ TECH LABS.",
                    "शहबाज़ टेक लैब्स के ताज़ा अपडेट, घोषणाएँ और गाइड।"
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("blog")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#00D4FF] hover:underline"
              >
                {pick(lang, "View All Articles", "सभी लेख देखें")}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {blogPosts.slice(0, 3).map((post) => {
                const cover = post.coverImageUrl
                  ? safeAssetOrHttpUrl(post.coverImageUrl)
                  : null;
                return (
                  <article
                    key={post.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]"
                  >
                    {cover && (
                      <div className="aspect-video w-full overflow-hidden bg-[#05050A]">
                        <img
                          src={cover}
                          alt={pick(lang, post.titleEn, post.titleHi)}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <p className="text-[11px] font-medium text-[#00D4FF]">
                          {post.category || pick(lang, "Update", "अपडेट")}
                        </p>
                        <h3 className="font-display mt-2 text-lg font-semibold text-[#F4F6FB]">
                          {pick(lang, post.titleEn, post.titleHi || post.titleEn)}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
                          {pick(lang, post.excerptEn, post.excerptHi || post.excerptEn)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenBlogPost ? onOpenBlogPost(post.slug) : setActivePost(post)
                        }
                        className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>{pick(lang, "Read Article", "लेख पढ़ें")}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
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

      {activePost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pick(lang, activePost.titleEn, activePost.titleHi)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-4 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#00D4FF]">
                  {activePost.category || pick(lang, "Update", "अपडेट")}
                  {activePost.authorName ? ` · ${activePost.authorName}` : ""}
                </p>
                <h2 className="font-display mt-2 text-2xl font-bold text-[#F4F6FB]">
                  {pick(lang, activePost.titleEn, activePost.titleHi || activePost.titleEn)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePost(null)}
                aria-label={pick(lang, "Close article", "लेख बंद करें")}
                className="shrink-0 cursor-pointer rounded-lg border border-white/15 p-2 text-[#98A0B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SectionMediaBlock
              imageUrl={activePost.coverImageUrl}
              videoUrl={activePost.videoUrl}
              alt={pick(lang, activePost.titleEn, activePost.titleHi || activePost.titleEn)}
              className="mt-6"
            />
            <RichTextContent
              text={pick(lang, activePost.bodyEn, activePost.bodyHi || activePost.bodyEn)}
              className="mt-6 text-sm text-[#F4F6FB]/90"
            />
          </div>
        </div>
      )}
    </div>
  );
}
