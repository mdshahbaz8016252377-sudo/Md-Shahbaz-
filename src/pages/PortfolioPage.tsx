import { useMemo, useState } from "react";
import { ExternalLink, Play, Search } from "lucide-react";
import type { CmsSection, Language, PortfolioItem } from "../types";
import { getSectionByKey, pick, safeHref } from "../lib/format";
import type { AppRoute } from "../components/Navbar";
import { DemoThumbnail } from "../components/DemoThumbnail";
import { DemoPreviewModal } from "../components/DemoPreviewModal";

type TypeTab = "ALL" | "WEBSITE" | "GAME" | "APP" | "CLIENT";

interface PortfolioPageProps {
  lang: Language;
  sections: CmsSection[];
  portfolio: PortfolioItem[];
  onNavigate: (route: AppRoute) => void;
  onSelectService?: (serviceTitle: string) => void;
}

export function PortfolioPage({
  lang,
  sections,
  portfolio,
  onNavigate,
  onSelectService,
}: PortfolioPageProps) {
  const [typeTab, setTypeTab] = useState<TypeTab>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);

  const header = getSectionByKey(sections, "portfolio_header");
  const reviewPolicy = getSectionByKey(sections, "client_review_policy");

  const counts = useMemo(() => {
    const web = portfolio.filter((p) => p.demoType === "WEBSITE").length;
    const game = portfolio.filter((p) => p.demoType === "GAME").length;
    const app = portfolio.filter((p) => p.demoType === "APP").length;
    const client = portfolio.filter(
      (p) => !p.isConceptDemo && (!p.demoType || p.demoType === "EXTERNAL")
    ).length;
    return { all: portfolio.length, web, game, app, client };
  }, [portfolio]);

  const byType = useMemo(() => {
    return portfolio.filter((p) => {
      if (typeTab === "ALL") return true;
      if (typeTab === "CLIENT") {
        return !p.isConceptDemo && (!p.demoType || p.demoType === "EXTERNAL");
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
          {pick(lang, "Interactive Demo Lab & Portfolio", "इंटरएक्टिव डेमो लैब और पोर्टफोलियो")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#98A0B8]">
          {pick(
            lang,
            "Explore working, clickable websites, playable browser games, and interactive multi-screen apps. Every AI-generated showcase is clearly labeled as a Concept Demo — never claimed as a real client build.",
            "क्लिक करने योग्य वेबसाइट, खेलने योग्य ब्राउज़र गेम और इंटरएक्टिव ऐप देखें। हर AI-जनरेटेड शोकेस स्पष्ट रूप से कॉन्सेप्ट डेमो के रूप में चिह्नित है।"
          )}
        </p>
      </div>

      {/* Type Tabs + Search */}
      <div className="mt-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#0C0E18] p-1.5 w-fit">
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
                    if (isInteractive) setPreviewItem(item);
                  }}
                />

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-[11px] text-[#98A0B8]">
                      {item.category}
                      {item.isConceptDemo && (
                        <>
                          {" "}
                          <span aria-hidden="true">·</span>{" "}
                          <span className="text-amber-300 font-medium">
                            {pick(lang, "Concept Demo", "कॉन्सेप्ट डेमो")}
                          </span>
                        </>
                      )}
                    </p>
                    <h2 className="font-display mt-2 text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, item.titleEn, item.titleHi)}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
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
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                        >
                          {pick(lang, "Open Site", "साइट खोलें")}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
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

      {(!reviewPolicy || reviewPolicy.isVisible) && (
        <section className="mt-16 rounded-2xl border border-white/10 bg-[#080A12] p-8">
          <p className="text-xs font-medium text-[#8B5CF6]">
            {pick(lang, reviewPolicy?.subtitleEn || "", reviewPolicy?.subtitleHi || "")}
          </p>
          <h2 className="font-display mt-2 text-xl font-semibold text-[#F4F6FB]">
            {pick(lang, reviewPolicy?.titleEn || "", reviewPolicy?.titleHi || "")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#98A0B8]">
            {pick(lang, reviewPolicy?.bodyEn || "", reviewPolicy?.bodyHi || "")}
          </p>
        </section>
      )}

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
