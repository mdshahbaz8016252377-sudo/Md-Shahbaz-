import { ArrowRight } from "lucide-react";
import type { CmsSection, Language } from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { getSafeVideoEmbed } from "../lib/theme";
import {
  getSectionStyleProps,
  resolveCtaTarget,
  triggerCtaNavigation,
} from "../lib/sectionStyle";
import { RichTextContent } from "./RichTextContent";
import type { AppRoute } from "./Navbar";

interface SectionMediaBlockProps {
  bannerUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  alt: string;
  compact?: boolean;
  className?: string;
}

export function hasSectionMedia(sec?: CmsSection | null): boolean {
  if (!sec) return false;
  return Boolean(
    (sec.bannerUrl && safeAssetOrHttpUrl(sec.bannerUrl)) ||
      (sec.imageUrl && safeAssetOrHttpUrl(sec.imageUrl)) ||
      (sec.videoUrl && getSafeVideoEmbed(sec.videoUrl))
  );
}

export function SectionMediaBlock({
  bannerUrl,
  imageUrl,
  videoUrl,
  alt,
  compact = false,
  className = "",
}: SectionMediaBlockProps) {
  const safeBanner = bannerUrl ? safeAssetOrHttpUrl(bannerUrl) : null;
  const safeImage = imageUrl ? safeAssetOrHttpUrl(imageUrl) : null;
  const videoEmbed = videoUrl ? getSafeVideoEmbed(videoUrl) : null;

  if (!safeBanner && !safeImage && !videoEmbed) return null;

  const bannerHeightClass = compact
    ? "h-40 sm:h-48 lg:h-52"
    : "h-48 sm:h-64 lg:h-80";
  const imageHeightClass = compact
    ? "max-h-56 sm:max-h-64"
    : "max-h-72 sm:max-h-96 lg:max-h-[460px]";

  return (
    <div className={`w-full min-w-0 space-y-4 ${className}`}>
      {safeBanner && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#05050A]">
          <img
            src={safeBanner}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            className={`${bannerHeightClass} w-full object-cover`}
          />
        </div>
      )}
      {safeImage && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#05050A]">
          <img
            src={safeImage}
            alt={alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            className={`${imageHeightClass} w-full object-cover`}
          />
        </div>
      )}
      {videoEmbed && videoEmbed.kind === "video" && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
          <video
            src={videoEmbed.src}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full"
          />
        </div>
      )}
      {videoEmbed && videoEmbed.kind === "iframe" && (
        <div className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
          <iframe
            src={videoEmbed.src}
            title={alt}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      )}
    </div>
  );
}

interface CmsCustomSectionCardProps {
  sec: CmsSection;
  lang: Language;
  onNavigate?: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
}

export function CmsCustomSectionCard({
  sec,
  lang,
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
}: CmsCustomSectionCardProps) {
  const variant = sec.layoutVariant || "default";
  const mediaExists = hasSectionMedia(sec);
  const isSplit =
    (variant === "split-left" || variant === "split-right") && mediaExists;
  const styles = getSectionStyleProps(sec, {
    defaultPad: variant === "banner" ? "p-6 sm:p-10" : "p-6 sm:p-8",
  });

  const title = pick(lang, sec.titleEn, sec.titleHi);
  const subtitle = pick(lang, sec.subtitleEn, sec.subtitleHi);
  const body = pick(lang, sec.bodyEn, sec.bodyHi);
  const ctaLabel = pick(lang, sec.ctaLabelEn, sec.ctaLabelHi);

  const wrapperClass =
    variant === "card"
      ? `rounded-2xl border bg-[#0C0E18] ${styles.borderClass} ${styles.padClass} ${styles.animClass}`
      : variant === "banner"
        ? `rounded-2xl border bg-gradient-to-br from-[#0C0E18] to-[#05050A] ${styles.borderClass} ${styles.padClass} ${styles.animClass}`
        : `rounded-2xl border bg-[#0C0E18]/60 ${styles.borderClass} ${styles.padClass} ${styles.animClass}`;

  const ctaTarget = resolveCtaTarget(sec.ctaUrl, "contact");

  const mediaNode = (
    <SectionMediaBlock
      bannerUrl={sec.bannerUrl}
      imageUrl={sec.imageUrl}
      videoUrl={sec.videoUrl}
      alt={title || sec.titleEn || "Section media"}
    />
  );

  const textNode = (
    <div className={variant === "centered" ? "mx-auto max-w-3xl text-center" : ""}>
      {subtitle && (
        <p
          className="text-xs font-medium text-[#00D4FF]"
          style={styles.accentTextStyle}
        >
          {subtitle}
        </p>
      )}
      {title && (
        <h2 className="font-display mt-2 text-2xl font-bold text-[#F4F6FB] sm:text-3xl">
          {title}
        </h2>
      )}
      {body && (
        <RichTextContent
          text={body}
          className={`mt-3 text-sm text-[#98A0B8] sm:text-base ${
            variant === "centered" ? "text-left sm:text-center" : ""
          }`}
        />
      )}
      {ctaLabel &&
        (ctaTarget.kind === "external" ? (
          <a
            href={ctaTarget.href}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90"
            style={styles.accentBgStyle}
          >
            {ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </a>
        ) : onNavigate || onOpenCustomPage || onOpenBlogPost ? (
          <button
            type="button"
            onClick={() =>
              triggerCtaNavigation(ctaTarget, {
                onNavigate,
                onOpenCustomPage,
                onOpenBlogPost,
              })
            }
            className="mt-6 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-sm font-semibold text-[#05050A] transition-opacity hover:opacity-90"
            style={styles.accentBgStyle}
          >
            {ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null)}
    </div>
  );

  return (
    <section className={wrapperClass} style={styles.sectionStyle}>
      {isSplit ? (
        <div className="grid gap-6 md:gap-8 lg:grid-cols-2 lg:items-center">
          {variant === "split-left" ? (
            <>
              {mediaNode}
              {textNode}
            </>
          ) : (
            <>
              {textNode}
              {mediaNode}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {variant === "banner" && mediaExists && mediaNode}
          {textNode}
          {variant !== "banner" && mediaExists && mediaNode}
        </div>
      )}
    </section>
  );
}

interface CmsCustomSectionsListProps {
  sections: CmsSection[];
  page: string;
  lang: Language;
  onNavigate?: (route: AppRoute) => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
  className?: string;
}

export function CmsCustomSectionsList({
  sections,
  page,
  lang,
  onNavigate,
  onOpenCustomPage,
  onOpenBlogPost,
  className = "mt-16 space-y-8",
}: CmsCustomSectionsListProps) {
  const customSections = [...sections]
    .filter((s) => s.page === page && s.isCustom && s.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (customSections.length === 0) return null;

  return (
    <div className={className}>
      {customSections.map((sec) => (
        <CmsCustomSectionCard
          key={sec.id}
          sec={sec}
          lang={lang}
          onNavigate={onNavigate}
          onOpenCustomPage={onOpenCustomPage}
          onOpenBlogPost={onOpenBlogPost}
        />
      ))}
    </div>
  );
}
