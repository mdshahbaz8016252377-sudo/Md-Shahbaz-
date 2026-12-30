import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gamepad2,
  Globe,
  Maximize2,
  Play,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { Language, PortfolioItem } from "../types";
import { formatDate, formatINR, pick, safeAssetOrHttpUrl, safeHref } from "../lib/format";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";

interface ProjectDetailPageProps {
  lang: Language;
  project?: PortfolioItem;
  relatedProjects?: PortfolioItem[];
  onBackToPortfolio: () => void;
  onSelectProject: (slug: string) => void;
  onNavigate: (route: AppRoute) => void;
  onRequestSimilar?: (title: string) => void;
}

export function ProjectDetailPage({
  lang,
  project,
  relatedProjects = [],
  onBackToPortfolio,
  onSelectProject,
  onNavigate,
  onRequestSimilar,
}: ProjectDetailPageProps) {
  const galleryImages = useMemo(() => {
    if (!project) return [];
    const raw = [
      ...(project.thumbnailUrl ? [project.thumbnailUrl] : []),
      ...(Array.isArray(project.screenshots) ? project.screenshots : []),
    ];
    const clean: string[] = [];
    for (const url of raw) {
      const safe = safeAssetOrHttpUrl(url);
      if (safe && !clean.includes(safe)) clean.push(safe);
    }
    return clean;
  }, [project]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveIdx(0);
    setLightboxOpen(false);
    setFailedUrls({});
  }, [project?.id]);

  // Strict privacy guard: never display unpublished or private items
  const isPubliclyVisible = Boolean(
    project &&
      project.isPublished &&
      (!project.projectStatus || project.projectStatus === "PUBLISHED")
  );

  if (!project || !isPubliclyVisible) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBackToPortfolio}
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#00D4FF] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {pick(lang, "Back to Portfolio", "पोर्टफोलियो पर वापस जाएं")}
        </button>

        <div className="mt-8 rounded-2xl border border-white/10 bg-[#0C0E18] p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-[#F4F6FB]">
            {pick(lang, "Project Not Available", "प्रोजेक्ट उपलब्ध नहीं है")}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#98A0B8]">
            {pick(
              lang,
              "This project either does not exist or is marked private/unpublished.",
              "यह प्रोजेक्ट उपलब्ध नहीं है या इसे निजी/अप्रकाशित रखा गया है।"
            )}
          </p>
          <button
            type="button"
            onClick={onBackToPortfolio}
            className="mt-6 cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
          >
            {pick(lang, "Explore Our Portfolio", "पोर्टफोलियो देखें")}
          </button>
        </div>
      </div>
    );
  }

  const title = pick(lang, project.titleEn, project.titleHi);
  const summary = pick(lang, project.summaryEn, project.summaryHi);
  const categoryDisplay = project.projectCategory || project.category;
  const liveHref = safeHref(project.liveUrl);
  const demoHref = safeHref(project.demoUrl || "");
  const showPrice = Boolean(
    project.showPricePublicly &&
      typeof project.priceInr === "number" &&
      project.priceInr > 0
  );

  const CategoryIcon =
    categoryDisplay === "Game"
      ? Gamepad2
      : categoryDisplay === "App"
        ? Smartphone
        : Globe;

  const activeImage = galleryImages[activeIdx];
  const activeImageBroken = !activeImage || Boolean(failedUrls[activeImage]);

  const handleSimilar = () => {
    onRequestSimilar?.(`Similar to: ${project.titleEn}`);
    onNavigate("contact");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      {/* Breadcrumb Back Action */}
      <div>
        <button
          type="button"
          onClick={onBackToPortfolio}
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#00D4FF] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {pick(lang, "Back to Completed Projects & Portfolio", "पोर्टफोलियो पर वापस जाएं")}
        </button>
      </div>

      {/* Header */}
      <header className="space-y-4 border-b border-white/10 pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#98A0B8]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#00D4FF]">
            <CategoryIcon className="h-3.5 w-3.5" />
            {categoryDisplay}
          </span>
          {project.category && project.category !== categoryDisplay && (
            <>
              <span aria-hidden="true">·</span>
              <span>{project.category}</span>
            </>
          )}
          {project.customerName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#F4F6FB]">
                {pick(lang, "Client:", "क्लाइंट:")} {project.customerName}
              </span>
            </>
          )}
          {project.completionDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {pick(lang, "Completed", "पूर्ण तिथि")} {formatDate(project.completionDate)}
              </span>
            </>
          )}
          {project.isFeatured && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                {pick(lang, "Featured Project", "विशेष प्रोजेक्ट")}
              </span>
            </>
          )}
        </div>

        <h1
          className="font-display font-bold tracking-tight text-[#F4F6FB]"
          style={{ fontSize: "clamp(1.85rem, 3.6vw, 3rem)" }}
        >
          {title}
        </h1>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {liveHref && (
            <a
              href={liveHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90"
            >
              <ExternalLink className="h-4 w-4" />
              {pick(lang, "View Live Website", "लाइव वेबसाइट देखें")}
            </a>
          )}
          {demoHref && (
            <a
              href={demoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-[#0C0E18] px-4 py-2.5 text-xs font-semibold text-[#F4F6FB] transition-colors hover:border-[#00D4FF]"
            >
              <Play className="h-4 w-4 text-[#00D4FF]" />
              {pick(lang, "Live Demo Preview", "लाइव डेमो प्रीव्यू")}
            </a>
          )}
          <button
            type="button"
            onClick={handleSimilar}
            className="cursor-pointer rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-4 py-2.5 text-xs font-semibold text-[#C4B5FD] transition-colors hover:border-[#8B5CF6]"
          >
            {pick(lang, "Build a Similar Project", "ऐसा प्रोजेक्ट बनवाएं")}
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid gap-8 lg:grid-cols-3 lg:items-start">
        {/* Screenshots Gallery & Narrative (2/3 width) */}
        <div className="space-y-8 lg:col-span-2">
          {/* Primary Screenshot Stage */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18]">
            <div className="relative aspect-[16/9] w-full bg-[#080A12]">
              {!activeImageBroken ? (
                <img
                  src={activeImage}
                  alt={`${title} screenshot ${activeIdx + 1}`}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [activeImage]: true }))
                  }
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#00D4FF]/20 via-[#12162A] to-[#080A12] p-6 text-center">
                  <CategoryIcon className="h-10 w-10 text-[#00D4FF]" />
                  <p className="font-display text-sm font-semibold text-[#F4F6FB]">
                    {title}
                  </p>
                  <p className="text-xs text-[#98A0B8]">
                    {categoryDisplay}
                  </p>
                </div>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous screenshot"
                    onClick={() =>
                      setActiveIdx((prev) =>
                        prev === 0 ? galleryImages.length - 1 : prev - 1
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full border border-white/20 bg-[#05050A]/80 p-2 text-[#F4F6FB] backdrop-blur-sm hover:border-[#00D4FF]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next screenshot"
                    onClick={() =>
                      setActiveIdx((prev) => (prev + 1) % galleryImages.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full border border-white/20 bg-[#05050A]/80 p-2 text-[#F4F6FB] backdrop-blur-sm hover:border-[#00D4FF]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              {!activeImageBroken && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Expand screenshot"
                  className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-[#05050A]/85 px-3 py-1.5 text-[11px] font-medium text-[#F4F6FB] backdrop-blur-sm hover:border-[#00D4FF]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  {pick(lang, "Expand", "बड़ा देखें")}
                </button>
              )}
            </div>

            {/* Thumbnail Strip */}
            {galleryImages.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto border-t border-white/10 p-3">
                {galleryImages.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`relative h-16 w-28 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition-all ${
                      idx === activeIdx
                        ? "border-[#00D4FF] ring-1 ring-[#00D4FF]"
                        : "border-white/15 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={src}
                      alt={`Thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detailed Project Description */}
          <section className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-8">
            <h2 className="font-display text-xl font-semibold text-[#F4F6FB]">
              {pick(lang, "Project Overview & Deliverables", "प्रोजेक्ट विवरण")}
            </h2>
            <RichTextContent
              text={summary}
              className="mt-4 text-sm leading-relaxed text-[#D7DCEB]"
            />
          </section>
        </div>

        {/* Specifications Sidebar (1/3 width) */}
        <aside className="space-y-6 rounded-2xl border border-white/10 bg-[#0C0E18] p-6">
          <h2 className="font-display text-base font-bold text-[#F4F6FB]">
            {pick(lang, "Project Specifications", "प्रोजेक्ट जानकारी")}
          </h2>

          <dl className="divide-y divide-white/10 text-xs">
            {project.customerName && (
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="inline-flex items-center gap-1.5 text-[#98A0B8]">
                  <UserCheck className="h-3.5 w-3.5 text-[#00D4FF]" />
                  {pick(lang, "Client / Business", "क्लाइंट")}
                </dt>
                <dd className="text-right font-medium text-[#F4F6FB]">
                  {project.customerName}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="inline-flex items-center gap-1.5 text-[#98A0B8]">
                <CategoryIcon className="h-3.5 w-3.5 text-[#00D4FF]" />
                {pick(lang, "Category", "श्रेणी")}
              </dt>
              <dd className="text-right font-medium text-[#F4F6FB]">
                {categoryDisplay}
              </dd>
            </div>
            {project.completionDate && (
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="inline-flex items-center gap-1.5 text-[#98A0B8]">
                  <Calendar className="h-3.5 w-3.5 text-[#00D4FF]" />
                  {pick(lang, "Completed Date", "पूर्ण तिथि")}
                </dt>
                <dd className="text-right font-medium text-[#F4F6FB]">
                  {formatDate(project.completionDate)}
                </dd>
              </div>
            )}
            {showPrice && (
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#98A0B8]">
                  {pick(lang, "Project Value", "प्रोजेक्ट मूल्य")}
                </dt>
                <dd className="font-mono text-sm font-bold tabular-nums text-[#00D4FF]">
                  {formatINR(project.priceInr!)}
                </dd>
              </div>
            )}
          </dl>

          {project.techStack.length > 0 && (
            <div className="border-t border-white/10 pt-5">
              <p className="text-xs font-semibold text-[#F4F6FB]">
                {pick(lang, "Technologies Used", "प्रयुक्त तकनीक")}
              </p>
              <p className="font-mono mt-2.5 text-xs leading-relaxed text-[#98A0B8]">
                {project.techStack.join(" · ")}
              </p>
            </div>
          )}

          <div className="border-t border-white/10 pt-5 space-y-2.5">
            {liveHref && (
              <a
                href={liveHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {pick(lang, "Open Customer Website", "लाइव वेबसाइट खोलें")}
              </a>
            )}
            {demoHref && (
              <a
                href={demoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-4 py-2.5 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Play className="h-3.5 w-3.5 text-[#00D4FF]" />
                {pick(lang, "Open Live Demo", "लाइव डेमो खोलें")}
              </a>
            )}
            <button
              type="button"
              onClick={handleSimilar}
              className="w-full cursor-pointer rounded-lg border border-white/15 px-4 py-2.5 text-xs font-medium text-[#C4B5FD] hover:border-[#8B5CF6]"
            >
              {pick(lang, "Request Quote for Similar Build", "इसी तरह के प्रोजेक्ट का कोटेशन मांगें")}
            </button>
          </div>
        </aside>
      </div>

      {/* More Completed Projects */}
      {relatedProjects.length > 0 && (
        <section className="space-y-5 border-t border-white/10 pt-10">
          <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
            {pick(lang, "More Completed Projects", "अन्य पूर्ण प्रोजेक्ट")}
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {relatedProjects.slice(0, 3).map((rel) => {
              const relThumb = safeAssetOrHttpUrl(rel.thumbnailUrl || rel.screenshots?.[0] || "");
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectProject(rel.slug)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0C0E18] text-left transition-colors hover:border-[#00D4FF]/60"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-[#080A12]">
                    {relThumb ? (
                      <img
                        src={relThumb}
                        alt={pick(lang, rel.titleEn, rel.titleHi)}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-[#0D1220] text-[#00D4FF]">
                        <Globe className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] text-[#98A0B8]">
                      {rel.projectCategory || rel.category}
                      {rel.customerName ? ` · ${rel.customerName}` : ""}
                    </p>
                    <p className="font-display mt-1 text-sm font-semibold text-[#F4F6FB] group-hover:text-[#00D4FF]">
                      {pick(lang, rel.titleEn, rel.titleHi)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox Overlay */}
      {lightboxOpen && !activeImageBroken && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05050A]/95 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close expanded preview"
            className="absolute right-4 top-4 cursor-pointer rounded-full border border-white/20 bg-[#0C0E18] p-2.5 text-[#F4F6FB] hover:border-[#00D4FF]"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeImage}
            alt={title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[94vw] rounded-xl border border-white/15 object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
