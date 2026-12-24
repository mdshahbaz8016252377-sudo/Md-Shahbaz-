import { ArrowLeft } from "lucide-react";
import type { CmsPage, CmsSection, Language } from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { CmsCustomSectionCard, SectionMediaBlock } from "../components/SectionMediaBlock";
import { RichTextContent } from "../components/RichTextContent";
import type { AppRoute } from "../components/Navbar";

interface CustomPageViewProps {
  lang: Language;
  page: CmsPage | undefined;
  sections: CmsSection[];
  onGoHome: () => void;
  onGoContact: () => void;
  onNavigate?: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
}

export function CustomPageView({
  lang,
  page,
  sections,
  onGoHome,
  onGoContact,
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
}: CustomPageViewProps) {
  if (!page) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 lg:px-8 space-y-4">
        <p className="font-display text-2xl font-bold text-[#F4F6FB]">
          {pick(lang, "Page Not Found", "पेज नहीं मिला")}
        </p>
        <p className="text-sm text-[#98A0B8]">
          {pick(
            lang,
            "This page is either in draft mode or does not exist yet.",
            "यह पेज अभी ड्राफ्ट मोड में है या उपलब्ध नहीं है।"
          )}
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#05050A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {pick(lang, "Back to Home", "होम पर लौटें")}
        </button>
      </div>
    );
  }

  const pageSections = sections
    .filter((s) => s.page === page.slug && s.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const banner = page.bannerUrl ? safeAssetOrHttpUrl(page.bannerUrl) : null;
  const pageBody = pick(lang, page.bodyEn, page.bodyHi);
  const handleNavigate = onNavigate || (() => onGoContact());

  return (
    <div className="space-y-12 pb-20">
      <section className="relative overflow-hidden border-b border-white/10 bg-[#0C0E18]">
        {banner && (
          <img
            src={banner}
            alt={pick(lang, page.titleEn, page.titleHi)}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-4">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#00D4FF] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {pick(lang, "Home", "होम")}
          </button>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F4F6FB] sm:text-4xl">
            {pick(lang, page.titleEn, page.titleHi)}
          </h1>
          {pageBody && (
            <RichTextContent
              text={pageBody}
              className="max-w-3xl text-sm text-[#F4F6FB]/85"
            />
          )}
        </div>
      </section>

      {page.videoUrl && (
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <SectionMediaBlock
            videoUrl={page.videoUrl}
            alt={pick(lang, page.titleEn, page.titleHi)}
          />
        </div>
      )}

      {pageSections.length > 0 && (
        <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">
          {pageSections.map((sec) => (
            <CmsCustomSectionCard
              key={sec.id}
              sec={sec}
              lang={lang}
              onNavigate={handleNavigate}
              onOpenCustomPage={onOpenCustomPage}
              onOpenBlogPost={onOpenBlogPost}
            />
          ))}
        </div>
      )}
    </div>
  );
}
