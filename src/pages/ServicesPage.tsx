import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { CmsSection, Language, OfferRecord, ServiceItem, SiteSetting } from "../types";
import { formatINR, getSectionByKey, pick } from "../lib/format";
import { formatOfferBadge, getBestDiscountedPrice } from "../lib/offers";
import { getTechStackRows } from "../lib/siteBlocks";
import { getSectionStyleProps } from "../lib/sectionStyle";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";
import {
  CmsCustomSectionCard,
  SectionMediaBlock,
  hasSectionMedia,
} from "../components/SectionMediaBlock";

interface ServicesPageProps {
  lang: Language;
  sections: CmsSection[];
  settings?: SiteSetting[];
  services: ServiceItem[];
  offers?: OfferRecord[];
  onNavigate: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
  onSelectService: (serviceName: string) => void;
}

export function ServicesPage({
  lang,
  sections,
  settings = [],
  services,
  offers = [],
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
  onSelectService,
}: ServicesPageProps) {
  const header = getSectionByKey(sections, "services_header");
  const stackSec = getSectionByKey(sections, "tech_stack_matrix");
  const supportSec = getSectionByKey(sections, "maintenance_support");
  const bilingualSec = getSectionByKey(sections, "bilingual_seo_standards");

  const stacks = getTechStackRows(settings).map((r) => ({
    area: pick(lang, r.areaEn, r.areaHi),
    tools: r.tools,
  }));

  const headerStyles = getSectionStyleProps(header, { defaultPad: "" });
  const stackStyles = getSectionStyleProps(stackSec, { defaultPad: "pt-14" });
  const supportStyles = getSectionStyleProps(supportSec, { defaultPad: "p-6" });
  const bilingualStyles = getSectionStyleProps(bilingualSec, { defaultPad: "p-6" });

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
          {pick(lang, header?.titleEn || "Services", header?.titleHi || "सेवाएं")}
        </h1>
        <RichTextContent
          text={pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
          className="mt-4 text-base text-[#98A0B8]"
        />
      </div>
    );
    const headerMedia = (
      <SectionMediaBlock
        bannerUrl={header?.bannerUrl}
        imageUrl={header?.imageUrl}
        videoUrl={header?.videoUrl}
        alt={pick(lang, header?.titleEn || "Services", header?.titleHi || "सेवाएं")}
        className={isSplit ? "" : "mt-8"}
      />
    );
    blocks.push({
      id: "services_header",
      sortOrder: header?.sortOrder ?? 13,
      node: (
        <section
          key="services_header"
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
                  alt={pick(lang, header?.titleEn || "Services", header?.titleHi || "सेवाएं")}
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
    id: "services_catalog_grid",
    sortOrder: (header?.sortOrder ?? 13) + 0.5,
    node: (
      <div key="services_catalog_grid" className="grid gap-6 md:grid-cols-2">
        {services.map((srv, idx) => {
          const priceInfo = getBestDiscountedPrice(
            srv.startingPriceInr,
            offers,
            "SERVICE",
            srv.id
          );
          return (
            <div
              key={srv.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0C0E18] p-7"
            >
              <div>
                <div className="flex items-center justify-between gap-4 text-xs text-[#98A0B8]">
                  <span className="font-mono tabular-nums text-[#00D4FF]">
                    {String(idx + 1).padStart(2, "0")}.
                  </span>
                  <span>{pick(lang, srv.timelineLabelEn, srv.timelineLabelHi)}</span>
                </div>
                <h2 className="font-display mt-3 text-xl font-semibold text-[#F4F6FB]">
                  {pick(lang, srv.titleEn, srv.titleHi)}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#98A0B8]">
                  {pick(lang, srv.summaryEn, srv.summaryHi)}
                </p>

                <ul className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm text-[#F4F6FB]/85">
                  {(lang === "hi" ? srv.deliverablesHi : srv.deliverablesEn).map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] text-[#98A0B8]">
                      {pick(lang, "Starting from", "प्रारंभिक")}
                    </p>
                    {priceInfo.hasDiscount && priceInfo.offer && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {formatOfferBadge(priceInfo.offer, lang)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <p className="font-mono text-lg font-bold tabular-nums text-[#F4F6FB]">
                      {formatINR(priceInfo.finalInr)}
                    </p>
                    {priceInfo.hasDiscount && (
                      <p className="font-mono text-xs tabular-nums text-[#98A0B8] line-through">
                        {formatINR(priceInfo.originalInr)}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSelectService(srv.titleEn);
                    onNavigate("contact");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                >
                  {pick(lang, "Enquire", "पूछताछ करें")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    ),
  });

  if (!stackSec || stackSec.isVisible) {
    blocks.push({
      id: "tech_stack_matrix",
      sortOrder: stackSec?.sortOrder ?? 14,
      node: (
        <section
          key="tech_stack_matrix"
          className={`border-t border-white/10 ${stackStyles.padClass} ${stackStyles.animClass}`}
          style={stackStyles.sectionStyle}
        >
          <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
            {pick(lang, stackSec?.titleEn || "", stackSec?.titleHi || "")}
          </h2>
          <RichTextContent
            text={pick(lang, stackSec?.bodyEn || "", stackSec?.bodyHi || "")}
            className="mt-2 max-w-2xl text-sm text-[#98A0B8]"
          />
          <SectionMediaBlock
            bannerUrl={stackSec?.bannerUrl}
            imageUrl={stackSec?.imageUrl}
            videoUrl={stackSec?.videoUrl}
            alt={pick(lang, stackSec?.titleEn || "Technology Stack", stackSec?.titleHi || "टेक्नोलॉजी स्टैक")}
            className="mt-6"
          />

          <div className="mt-8 grid gap-x-8 divide-y divide-white/10 border-t border-b border-white/10 sm:grid-cols-2">
            {stacks.map((row) => (
              <div key={row.area} className="flex items-center justify-between gap-4 py-4 text-sm">
                <span className="font-medium text-[#F4F6FB]">{row.area}</span>
                <span className="text-right font-mono text-xs text-[#98A0B8]">{row.tools}</span>
              </div>
            ))}
          </div>
        </section>
      ),
    });
  }

  const showSupport = !supportSec || supportSec.isVisible;
  const showBilingual = !bilingualSec || bilingualSec.isVisible;
  if (showSupport || showBilingual) {
    const pairCards: Array<{ order: number; node: ReactNode }> = [];
    if (showSupport) {
      pairCards.push({
        order: supportSec?.sortOrder ?? 15,
        node: (
          <div
            key="maintenance_support"
            className={`rounded-xl border bg-[#0C0E18] ${supportStyles.borderClass} ${supportStyles.padClass} ${supportStyles.animClass}`}
            style={supportStyles.sectionStyle}
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, supportSec?.titleEn || "", supportSec?.titleHi || "")}
            </h3>
            <RichTextContent
              text={pick(lang, supportSec?.bodyEn || "", supportSec?.bodyHi || "")}
              className="mt-2 text-sm text-[#98A0B8]"
            />
            <SectionMediaBlock
              bannerUrl={supportSec?.bannerUrl}
              imageUrl={supportSec?.imageUrl}
              videoUrl={supportSec?.videoUrl}
              alt={pick(lang, supportSec?.titleEn || "Maintenance & Support", supportSec?.titleHi || "रखरखाव और सहायता")}
              compact
              className="mt-4"
            />
          </div>
        ),
      });
    }
    if (showBilingual) {
      pairCards.push({
        order: bilingualSec?.sortOrder ?? 16,
        node: (
          <div
            key="bilingual_seo_standards"
            className={`rounded-xl border bg-[#0C0E18] ${bilingualStyles.borderClass} ${bilingualStyles.padClass} ${bilingualStyles.animClass}`}
            style={bilingualStyles.sectionStyle}
          >
            <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
              {pick(lang, bilingualSec?.titleEn || "", bilingualSec?.titleHi || "")}
            </h3>
            <RichTextContent
              text={pick(lang, bilingualSec?.bodyEn || "", bilingualSec?.bodyHi || "")}
              className="mt-2 text-sm text-[#98A0B8]"
            />
            <SectionMediaBlock
              bannerUrl={bilingualSec?.bannerUrl}
              imageUrl={bilingualSec?.imageUrl}
              videoUrl={bilingualSec?.videoUrl}
              alt={pick(lang, bilingualSec?.titleEn || "Bilingual & SEO Standards", bilingualSec?.titleHi || "द्विभाषी और SEO मानक")}
              compact
              className="mt-4"
            />
          </div>
        ),
      });
    }
    blocks.push({
      id: "services_standards_pair",
      sortOrder: Math.min(...pairCards.map((c) => c.order)),
      node: (
        <div key="services_standards_pair" className="grid gap-6 md:grid-cols-2">
          {pairCards.sort((a, b) => a.order - b.order).map((c) => c.node)}
        </div>
      ),
    });
  }

  sections
    .filter((s) => s.page === "services" && s.isCustom && s.isVisible)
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
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-16 sm:px-6 lg:px-8">
      {blocks.sort((a, b) => a.sortOrder - b.sortOrder).map((b) => b.node)}
    </div>
  );
}
