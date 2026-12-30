import React, { useState } from "react";
import type { BlogPostRecord, CmsSection, Language } from "../types";
import type { AppRoute } from "../components/Navbar";
import { formatDate, pick, safeAssetOrHttpUrl } from "../lib/format";
import { RichTextContent } from "../components/RichTextContent";
import { ArrowLeft, Calendar, User, BookOpen, Search, ArrowRight } from "lucide-react";

interface BlogPageProps {
  lang: Language;
  blogPosts: BlogPostRecord[];
  sections: CmsSection[];
  activeSlug: string | null;
  onSelectPost: (slug: string) => void;
  onBackToArchive: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenCustomPage: (slug: string) => void;
}

export function BlogPage({
  lang,
  blogPosts,
  activeSlug,
  onSelectPost,
  onBackToArchive,
  onNavigate,
}: BlogPageProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const publishedPosts = blogPosts.filter((p) => p.status === "PUBLISHED");
  const categories = ["ALL", ...Array.from(new Set(publishedPosts.map((p) => p.category || "General")))];

  const currentPost = activeSlug
    ? publishedPosts.find((p) => p.slug === activeSlug || p.id === activeSlug)
    : null;

  const filteredPosts = publishedPosts.filter((post) => {
    const matchesCat = selectedCategory === "ALL" || post.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      post.titleEn.toLowerCase().includes(q) ||
      post.titleHi.toLowerCase().includes(q) ||
      post.excerptEn.toLowerCase().includes(q) ||
      post.category.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  if (currentPost) {
    const title = pick(lang, currentPost.titleEn, currentPost.titleHi);
    const body = pick(lang, currentPost.bodyEn, currentPost.bodyHi);
    const cover = safeAssetOrHttpUrl(currentPost.coverImageUrl);

    return (
      <div className="min-h-screen bg-[#05050A] pb-24 pt-28 text-[#F4F6FB]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBackToArchive}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#00D4FF] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {pick(lang, "Back to Blog Archive", "ब्लॉग पर वापस जाएं")}
          </button>

          <article className="mt-6 space-y-6">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#98A0B8]">
              <span className="rounded-md border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-2.5 py-1 font-semibold text-[#00D4FF]">
                {currentPost.category || "General"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(currentPost.publishedAt)}
              </span>
              {currentPost.authorName && (
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {currentPost.authorName}
                </span>
              )}
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {title}
            </h1>

            {cover && (
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18]">
                <img
                  src={cover}
                  alt={title}
                  decoding="async"
                  className="aspect-[16/9] w-full object-cover"
                />
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-10">
              <RichTextContent text={body} className="text-base leading-relaxed text-[#D1D5DB]" />
            </div>
          </article>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#05050A] pb-24 pt-28 text-[#F4F6FB]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="text-xs font-bold tracking-widest text-[#00D4FF] uppercase">
              {pick(lang, "Engineering Insights & Updates", "तकनीकी अंतर्दृष्टि और अपडेट")}
            </span>
            <h1 className="font-display mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              {pick(lang, "SHAHBAZ TECH LABS Blog", "शाहबाज़ टेक लैब्स ब्लॉग")}
            </h1>
            <p className="mt-2 text-sm text-[#98A0B8]">
              {pick(
                lang,
                "Articles and notes on modern web engineering, React, TypeScript, and building practical digital products.",
                "आधुनिक वेब डेवलपमेंट, रिएक्ट, टाइपस्क्रिप्ट और व्यावहारिक डिजिटल उत्पादों पर लेख और नोट्स।"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-[#F4F6FB] hover:border-[#00D4FF]"
          >
            <ArrowLeft className="h-4 w-4" />
            {pick(lang, "Return Home", "होम पर जाएं")}
          </button>
        </div>

        {/* Search & Categories */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                    : "border-white/15 bg-[#0C0E18] text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                {cat === "ALL" ? pick(lang, "All Categories", "सभी श्रेणियां") : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A0B8]" />
            <input
              placeholder={pick(lang, "Search articles...", "लेख खोजें...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#0C0E18] py-2 pl-9 pr-4 text-xs text-[#F4F6FB] placeholder-[#98A0B8] focus:border-[#00D4FF] focus:outline-none"
            />
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0C0E18] p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-[#00D4FF]" />
            <p className="mt-3 text-sm font-medium text-[#F4F6FB]">
              {pick(lang, "No blog articles found matching your criteria.", "कोई ब्लॉग लेख नहीं मिला।")}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPosts.map((post) => {
              const title = pick(lang, post.titleEn, post.titleHi);
              const excerpt = pick(lang, post.excerptEn, post.excerptHi);
              const cover = safeAssetOrHttpUrl(post.coverImageUrl);

              return (
                <article
                  key={post.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18] transition-all hover:border-[#00D4FF]/40 hover:shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPost(post.slug)}
                    className="group relative aspect-[16/9] w-full cursor-pointer overflow-hidden border-b border-white/10 bg-[#080A12] text-left"
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#00D4FF]/20 to-[#080A12]">
                        <BookOpen className="h-8 w-8 text-[#00D4FF]" />
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#98A0B8]">
                        <span className="font-semibold text-[#00D4FF]">{post.category || "General"}</span>
                        <span>·</span>
                        <span>{formatDate(post.publishedAt)}</span>
                      </div>

                      <h2
                        onClick={() => onSelectPost(post.slug)}
                        className="font-display cursor-pointer text-lg font-bold text-[#F4F6FB] hover:text-[#00D4FF]"
                      >
                        {title}
                      </h2>

                      <p className="line-clamp-3 text-xs leading-relaxed text-[#98A0B8]">
                        {excerpt}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-white/10 pt-4">
                      <button
                        type="button"
                        onClick={() => onSelectPost(post.slug)}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:underline"
                      >
                        {pick(lang, "Read Full Article", "पूरा लेख पढ़ें")}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
