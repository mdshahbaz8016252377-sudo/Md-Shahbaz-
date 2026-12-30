import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, ExternalLink, Globe, Play, Search, Sparkles } from "lucide-react";
import type {
  CmsSection,
  CompletedProjectCategory,
  Language,
  PortfolioItem,
} from "../types";
import {
  formatDate,
  formatINR,
  getSectionByKey,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
} from "../lib/format";
import { getSectionStyleProps } from "../lib/sectionStyle";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";
import { DemoThumbnail } from "../components/DemoThumbnail";
import { DemoPreviewModal } from "../components/DemoPreviewModal";
import {
  CmsCustomSectionCard,
  SectionMediaBlock,
  hasSectionMedia,
} from "../components/SectionMediaBlock";

type TypeTab = "ALL" | "WEBSITE" | "GAME" | "APP" | "CLIENT";
type CompletedFilter = "ALL" | CompletedProjectCategory;

interface PortfolioPageProps {
  lang: Language;
  sections: CmsSection[];
  portfolio: PortfolioItem[];
  onNavigate: (route: AppRoute) => void;
  onOpenProjectDetail?: (slugOrId: string) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
  onSelectService?: (serviceTitle: string) => void;
}

export function PortfolioPage({
  lang,
  sections,
  portfolio,
  onNavigate,
  onOpenProjectDetail,
  onOpenCustomPage,
  onOpenBlogPost,
  onSelectService,
}: PortfolioPageProps) {
  const [completedFilter, setCompletedFilter] = useState<CompletedFilter>("ALL");
  const [typeTab, setTypeTab] = useState<TypeTab>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const header = getSectionByKey(sections, "portfolio_header");
  const reviewPolicy = getSectionByKey(sections, "client_review_policy");

  const headerStyles = getSectionStyleProps(header, { defaultPad: "" });
  const reviewStyles = getSectionStyleProps(reviewPolicy, { defaultPad: "p-8" });

  const completedProjects = useMemo(() => {
    return [...portfolio]
      .filter(
        (p) =>
          p.isPublished &&
          (!p.projectStatus || p.projectStatus === "PUBLISHED") &&
          !p.isConceptDemo &&
          (Boolean(p.isCompletedProject) || !p.demoType || p.demoType === "EXTERNAL")
      )
      .sort((a, b) => {
        if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
          return a.isFeatured ? -1 : 1;
        }
        return (a.sortOrder || 0) - (b.sortOrder || 0);
      });
  }, [portfolio]);

  const filteredCompleted = useMemo(() => {
    if (completedFilter === "ALL") return completedProjects;
    return completedProjects.filter(
      (p) => (p.projectCategory || "Other") === completedFilter
    );
  }, [completedProjects, completedFilter]);

  const counts = useMemo(() => {
    const web = portfolio.filter((p) => p.demoType === "WEBSITE").length;
    const game = portfolio.filter((p) => p.demoType === "GAME").length;
    const app = portfolio.filter((p) => p.demoType === "APP").length;
    const client = completedProjects.length;
    return { all: portfolio.length, web, game, app, client };
  }, [portfolio, completedProjects.length]);

  const byType = useMemo(() => {
    return portfolio.filter((p) => {
      if (typeTab === "ALL") return true;
      if (typeTab === "CLIENT") {
        return (
          !p.isConceptDemo &&
          (Boolean(p.isCompletedProject) || !p.demoType || p.demoType === "EXTERNAL")
        );
      }
      return p.demoType === typeTab;
    });
  }, [portfolio, typeTab]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(byType.map((p) => p.category)));
    return ["ALL", ...unique];
  }, [byType]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return byType.filter((p) => {
      const catOk = categoryFilter === "ALL" || p.category === categoryFilter;
      const qOk =
        !q ||
        p.titleEn.toLowerCase().includes(q) ||
        p.titleHi.toLowerCase().includes(q) ||
        (p.customerName || "").toLowerCase().includes(q) ||
        p.summaryEn.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [byType, categoryFilter, search]);

  const handleRequestSimilar = (title: string) => {
    setPreviewItem(null);
    onSelectService?.(`Similar to: ${title}`);
    onNavigate("contact");
  };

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
          {pick(
            lang,
            header?.titleEn || "Interactive Demo Lab & Portfolio",
            header?.titleHi || "इंटरएक्टिव डेमो लैब और पोर्टफोलियो"
          )}
        </h1>
        <RichTextContent
          text={pick(
            lang,
            header?.bodyEn ||
              "Explore working, clickable websites, playable browser games, and interactive multi-screen apps. Every AI-generated showcase is clearly labeled as a Concept Demo — never claimed as a real client build.",
            header?.bodyHi ||
              "क्लिक करने योग्य वेबसाइट, खेलने योग्य ब्राउज़र गेम और इंटरएक्टिव ऐप देखें। हर AI-जनरेटेड शोकेस स्पष्ट रूप से कॉन्सेप्ट डेमो के रूप में चिह्नित है।"
          )}
          className="mt-4 text-base text-[#98A0B8]"
        />
      </div>
    );
    const headerMedia = (
      <SectionMediaBlock
        bannerUrl={header?.bannerUrl}
        imageUrl={header?.imageUrl}
        videoUrl={header?.videoUrl}
        alt={pick(lang, header?.titleEn || "Interactive Demo Lab & Portfolio", header?.titleHi || "इंटरएक्टिव डेमो लैब और पोर्टफोलियो")}
        className={isSplit ? "" : "mt-8"}
      />
    );
    blocks.push({
      id: "portfolio_header",
      sortOrder: header?.sortOrder ?? 17,
      node: (
        <section
          key="portfolio_header"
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
                  alt={pick(lang, header?.titleEn || "Interactive Demo Lab & Portfolio", header?.titleHi || "इंटरएक्टिव डेमो लैब और पोर्टफोलियो")}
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
    id: "our_completed_projects",
    sortOrder: (header?.sortOrder ?? 17) + 0.25,
    node: (
      <section
        id="our-completed-projects"
        key="our_completed_projects"
        className="scroll-mt-20 space-y-6"
      >
        <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#00D4FF]">
              {pick(lang, "Verified Client Deliveries", "सत्यापित क्लाइंट प्रोजेक्ट")}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-[#F4F6FB] sm:text-3xl">
              {pick(lang, "Our Completed Projects", "हमारे पूर्ण किए गए प्रोजेक्ट")}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#98A0B8]">
              {pick(
                lang,
                "Production websites, web apps, and custom digital builds delivered for clients by SHAHBAZ TECH LABS.",
                "SHAHBAZ TECH LABS द्वारा क्लाइंट्स के लिए तैयार की गई लाइव वेबसाइट्स, ऐप्स और कस्टम सॉफ्टवेयर।"
              )}
            </p>
          </div>

          {completedProjects.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "Website", "App", "Game", "Other"] as CompletedFilter[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCompletedFilter(cat)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    completedFilter === cat
                      ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "border-white/15 text-[#98A0B8] hover:text-[#F4F6FB]"
                  }`}
                >
                  {cat === "ALL" ? pick(lang, "All", "सभी") : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredCompleted.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0C0E18] p-8 text-center">
            <p className="text-sm font-medium text-[#F4F6FB]">
              {completedProjects.length === 0
                ? pick(
                    lang,
                    "Our Completed Projects showcase updates automatically whenever new verified client builds are published from the Admin Console.",
                    "एडमिन पैनल से नए सत्यापित क्लाइंट प्रोजेक्ट प्रकाशित होते ही यहाँ स्वतः दिखाई देंगे।"
                  )
                : pick(
                    lang,
                    "No completed projects match this category filter.",
                    "इस श्रेणी में कोई पूर्ण प्रोजेक्ट नहीं मिला।"
                  )}
            </p>
            <p className="mt-2 text-xs text-[#98A0B8]">
              {pick(
                lang,
                "Explore our 32 interactive website, game, and app concept demos right below.",
                "नीचे हमारे 32 इंटरएक्टिव वेबसाइट, गेम और ऐप डेमो देखें।"
              )}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredCompleted.map((item) => {
              const liveHref = safeHref(item.liveUrl);
              const demoHref = safeHref(item.demoUrl || "");
              const rawThumb = item.thumbnailUrl || item.screenshots?.[0] || "";
              const safeThumb = safeAssetOrHttpUrl(rawThumb);
              const thumbBroken = !safeThumb || Boolean(brokenThumbs[item.id]);
              const categoryDisplay = item.projectCategory || item.category;
              const showPrice = Boolean(
                item.showPricePublicly &&
                  typeof item.priceInr === "number" &&
                  item.priceInr > 0
              );

              return (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18] transition-colors hover:border-[#00D4FF]/45"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProjectDetail?.(item.slug)}
                    className="group relative aspect-[16/10] w-full cursor-pointer overflow-hidden border-b border-white/10 bg-[#080A12] text-left"
                  >
                    {!thumbBroken && safeThumb ? (
                      <img
                        src={safeThumb}
                        alt={pick(lang, item.titleEn, item.titleHi)}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setBrokenThumbs((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#00D4FF]/20 via-[#151A2E] to-[#080A12] p-4 text-center">
                        <Globe className="h-8 w-8 text-[#00D4FF]" />
                        <p className="font-display line-clamp-1 text-sm font-semibold text-[#F4F6FB]">
                          {pick(lang, item.titleEn, item.titleHi)}
                        </p>
                        <p className="text-[11px] text-[#98A0B8]">
                          {liveHref
                            ? (() => {
                                try {
                                  return new URL(liveHref).hostname.replace(/^www\./, "");
                                } catch {
                                  return categoryDisplay;
                                }
                              })()
                            : categoryDisplay}
                        </p>
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-[11px] text-[#98A0B8]">
                        <span className="font-medium text-[#00D4FF]">{categoryDisplay}</span>
                        {item.customerName ? ` · ${item.customerName}` : ""}
                        {item.completionDate ? ` · ${formatDate(item.completionDate)}` : ""}
                        {item.isFeatured && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-amber-300">
                            · <Sparkles className="h-3 w-3" /> {pick(lang, "Featured", "विशेष")}
                          </span>
                        )}
                      </p>

                      <h3 className="font-display mt-2 text-lg font-semibold text-[#F4F6FB]">
                        {pick(lang, item.titleEn, item.titleHi)}
                      </h3>

                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#98A0B8]">
                        {pick(lang, item.summaryEn, item.summaryHi)}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-[#98A0B8]">
                          {item.techStack.slice(0, 4).join(" · ")}
                        </span>
                        {showPrice && (
                          <span className="font-mono font-bold tabular-nums text-[#00D4FF]">
                            {formatINR(item.priceInr!)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {liveHref && (
                          <a
                            href={liveHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                          >
                            {pick(lang, "View Live Website", "लाइव वेबसाइट देखें")}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenProjectDetail?.(item.slug)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                        >
                          {pick(lang, "View Details", "विवरण देखें")}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        {demoHref && (
                          <a
                            href={demoHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#C4B5FD] hover:border-[#8B5CF6]"
                          >
                            <Play className="h-3 w-3" />
                            {pick(lang, "Demo", "डेमो")}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    ),
  });

  blocks.push({
    id: "portfolio_demo_grid",
    sortOrder: (header?.sortOrder ?? 17) + 0.5,
    node: (
      <div key="portfolio_demo_grid" className="space-y-4">
        <div className="border-b border-white/10 pb-3">
          <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
            {pick(lang, "Interactive Concept Demo Lab", "इंटरएक्टिव कॉन्सेप्ट डेमो लैब")}
          </h2>
          <p className="mt-1 text-xs text-[#98A0B8]">
            {pick(
              lang,
              "Test clickable multi-screen websites, arcade games, and apps live in your browser.",
              "सीधे अपने ब्राउज़र में वेबसाइट, गेम और ऐप डेमो चलाकर देखें।"
            )}
          </p>
        </div>
        {/* Type Tabs + Search */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex w-fit max-w-full flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0C0E18] p-1.5">
            {([
              { id: "ALL", label: pick(lang, `All (${counts.all})`, `सभी (${counts.all})`) },
              { id: "WEBSITE", label: pick(lang, `Websites (${counts.web})`, `वेबसाइट (${counts.web})`) },
              { id: "GAME", label: pick(lang, `Games (${counts.game})`, `गेम (${counts.game})`) },
              { id: "APP", label: pick(lang, `Apps (${counts.app})`, `ऐप (${counts.app})`) },
              { id: "CLIENT", label: pick(lang, `Client Work (${counts.client})`, `क्लाइंट कार्य (${counts.client})`) },
            ] as { id: TypeTab; label: string }[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTypeTab(t.id);
                  setCategoryFilter("ALL");
                }}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  typeTab === t.id
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#98A0B8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pick(lang, "Search demos or tech...", "डेमो या तकनीक खोजें...")}
              className="w-full rounded-xl border border-white/15 bg-[#0C0E18] py-2 pl-9 pr-3 text-xs text-[#F4F6FB] placeholder:text-[#98A0B8]"
            />
          </div>
        </div>

        {/* Secondary category filter */}
        {categories.length > 2 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  categoryFilter === cat
                    ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#C4B5FD]"
                    : "border-white/10 text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                {cat === "ALL" ? pick(lang, "All Categories", "सभी श्रेणियाँ") : cat}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-xl border border-white/10 bg-[#0C0E18] p-10 text-center text-sm text-[#98A0B8]">
            {typeTab === "CLIENT"
              ? pick(
                  lang,
                  "No verified real client projects have been published yet. Add them anytime from Master Admin → Portfolio CMS.",
                  "अभी कोई सत्यापित क्लाइंट प्रोजेक्ट प्रकाशित नहीं है। मास्टर एडमिन → पोर्टफोलियो CMS से जोड़ें।"
                )
              : pick(
                  lang,
                  "No portfolio entries match your current filter.",
                  "वर्तमान फ़िल्टर के अनुसार कोई प्रोजेक्ट नहीं मिला।"
                )}
          </div>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const href = safeHref(item.liveUrl);
              const isInteractive = Boolean(
                item.demoKey &&
                  (item.demoType === "WEBSITE" ||
                    item.demoType === "GAME" ||
                    item.demoType === "APP")
              );

              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18] transition-colors hover:border-white/25"
                >
                  <DemoThumbnail
                    item={item}
                    lang={lang}
                    onClick={() => {
                      if (isInteractive) {
                        setPreviewItem(item);
                      } else {
                        onOpenProjectDetail?.(item.slug);
                      }
                    }}
                  />

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-[11px] text-[#98A0B8]">
                        {item.projectCategory || item.category}
                        {item.customerName ? ` · ${item.customerName}` : ""}
                        {item.isConceptDemo && (
                          <>
                            {" "}
                            <span aria-hidden="true">·</span>{" "}
                            <span className="font-medium text-amber-300">
                              {pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
                            </span>
                          </>
                        )}
                      </p>
                      <h3 className="font-display mt-2 text-lg font-semibold text-[#F4F6FB]">
                        {pick(lang, item.titleEn, item.titleHi)}
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#98A0B8]">
                        {pick(lang, item.summaryEn, item.summaryHi)}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                      <p className="font-mono text-[11px] text-[#98A0B8]">
                        {item.techStack.join(" · ")}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        {isInteractive && (
                          <button
                            type="button"
                            onClick={() => setPreviewItem(item)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                          >
                            <Play className="h-3.5 w-3.5" />
                            {pick(lang, "Live Preview", "लाइव प्रीव्यू")}
                          </button>
                        )}
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                          >
                            {pick(lang, isInteractive ? "Open Site" : "View Live Project", "साइट खोलें")}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {!isInteractive && !item.isConceptDemo && (
                          <button
                            type="button"
                            onClick={() => onOpenProjectDetail?.(item.slug)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                          >
                            {pick(lang, "View Details", "विवरण देखें")}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleRequestSimilar(pick(lang, item.titleEn, item.titleHi))
                          }
                          className="cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#C4B5FD] hover:border-[#8B5CF6]"
                        >
                          {pick(lang, "Request Similar", "ऐसा बनवाएं")}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    ),
  });

  if (!reviewPolicy || reviewPolicy.isVisible) {
    blocks.push({
      id: "client_review_policy",
      sortOrder: reviewPolicy?.sortOrder ?? 18,
      node: (
        <section
          key="client_review_policy"
          className={`rounded-2xl border bg-[#080A12] ${reviewStyles.borderClass} ${reviewStyles.padClass} ${reviewStyles.animClass}`}
          style={reviewStyles.sectionStyle}
        >
          <p
            className="text-xs font-medium text-[#8B5CF6]"
            style={reviewStyles.accentTextStyle}
          >
            {pick(lang, reviewPolicy?.subtitleEn || "", reviewPolicy?.subtitleHi || "")}
          </p>
          <h2 className="font-display mt-2 text-xl font-semibold text-[#F4F6FB]">
            {pick(lang, reviewPolicy?.titleEn || "", reviewPolicy?.titleHi || "")}
          </h2>
          <RichTextContent
            text={pick(lang, reviewPolicy?.bodyEn || "", reviewPolicy?.bodyHi || "")}
            className="mt-2 max-w-2xl text-sm text-[#98A0B8]"
          />
          <SectionMediaBlock
            bannerUrl={reviewPolicy?.bannerUrl}
            imageUrl={reviewPolicy?.imageUrl}
            videoUrl={reviewPolicy?.videoUrl}
            alt={pick(lang, reviewPolicy?.titleEn || "Client Review Policy", reviewPolicy?.titleHi || "क्लाइंट समीक्षा नीति")}
            className="mt-6"
          />
        </section>
      ),
    });
  }

  sections
    .filter((s) => s.page === "portfolio" && s.isCustom && s.isVisible)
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

      {previewItem && (
        <DemoPreviewModal
          item={previewItem}
          items={filtered}
          lang={lang}
          onClose={() => setPreviewItem(null)}
          onSelectItem={setPreviewItem}
          onRequestSimilar={handleRequestSimilar}
        />
      )}
    </div>
  );
}
