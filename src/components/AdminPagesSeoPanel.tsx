import { useState, type FormEvent } from "react";
import { Copy, Globe, Image as ImageIcon, Lock, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import type { CmsPage, CmsPublishStatus, Language, PageSeoSettings } from "../types";
import { pick } from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";
import { MediaPickerModal } from "./MediaPickerModal";

interface AdminPagesSeoPanelProps {
  lang: Language;
  token: string;
  pages: CmsPage[];
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
  onOpenCustomPage?: (slug: string) => void;
}

const EMPTY_SEO: PageSeoSettings = {
  metaTitleEn: "",
  metaTitleHi: "",
  metaDescriptionEn: "",
  metaDescriptionHi: "",
  keywords: "",
  ogImageUrl: "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
  canonicalUrl: "",
  noIndex: false,
};

export function AdminPagesSeoPanel({
  lang,
  token,
  pages,
  onRefresh,
  onMessage,
  onOpenCustomPage,
}: AdminPagesSeoPanelProps) {
  const [editingPage, setEditingPage] = useState<CmsPage | null>(null);
  const [creating, setCreating] = useState(false);
  const [slug, setSlug] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [navLabelEn, setNavLabelEn] = useState("");
  const [navLabelHi, setNavLabelHi] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [bodyHi, setBodyHi] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [showInNav, setShowInNav] = useState(true);
  const [status, setStatus] = useState<CmsPublishStatus>("PUBLISHED");
  const [sortOrder, setSortOrder] = useState(pages.length + 1);
  const [seo, setSeo] = useState<PageSeoSettings>({ ...EMPTY_SEO });
  const [seoOnlyPage, setSeoOnlyPage] = useState<CmsPage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsPage | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"banner" | "og" | "seoOnlyOg" | null>(null);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditingPage(null);
    setCreating(true);
    setSlug("");
    setTitleEn("");
    setTitleHi("");
    setNavLabelEn("");
    setNavLabelHi("");
    setBodyEn("");
    setBodyHi("");
    setBannerUrl("");
    setVideoUrl("");
    setShowInNav(true);
    setStatus("PUBLISHED");
    setSortOrder(pages.length + 1);
    setSeo({ ...EMPTY_SEO });
  }

  function openEdit(p: CmsPage) {
    setCreating(false);
    setEditingPage(p);
    setSlug(p.slug);
    setTitleEn(p.titleEn);
    setTitleHi(p.titleHi);
    setNavLabelEn(p.navLabelEn);
    setNavLabelHi(p.navLabelHi);
    setBodyEn(p.bodyEn);
    setBodyHi(p.bodyHi);
    setBannerUrl(p.bannerUrl || "");
    setVideoUrl(p.videoUrl || "");
    setShowInNav(p.showInNav);
    setStatus(p.status);
    setSortOrder(p.sortOrder);
    setSeo({ ...EMPTY_SEO, ...p.seo });
  }

  async function savePageForm(e: FormEvent, mode: "live" | "draft") {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        mode,
        slug: slug.trim() || undefined,
        titleEn: titleEn.trim(),
        titleHi: titleHi.trim(),
        navLabelEn: navLabelEn.trim(),
        navLabelHi: navLabelHi.trim(),
        bodyEn,
        bodyHi,
        bannerUrl: bannerUrl.trim(),
        videoUrl: videoUrl.trim(),
        showInNav,
        status,
        sortOrder: Number(sortOrder) || 1,
        seo,
      };
      const endpoint = editingPage ? `/api/admin/pages/${editingPage.id}` : "/api/admin/pages";
      const method = editingPage ? "PUT" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save page.", true);
        return;
      }
      onMessage(
        mode === "draft"
          ? `Saved draft for "${titleEn}".`
          : editingPage
            ? `Updated page "${titleEn}".`
            : `Created custom page "/page/${data.page?.slug}".`
      );
      setCreating(false);
      setEditingPage(null);
      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveSeoOnly(e: FormEvent) {
    e.preventDefault();
    if (!seoOnlyPage) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/pages/${seoOnlyPage.id}/seo`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(seoOnlyPage.seo),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not update SEO settings.", true);
        return;
      }
      onMessage(`Updated SEO metadata for "${seoOnlyPage.titleEn}".`);
      setSeoOnlyPage(null);
      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const res = await fetch(`/api/admin/pages/${target.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(`Deleted custom page "/page/${target.slug}".`);
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not delete page.", true);
    }
  }

  async function duplicatePage(p: CmsPage) {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/pages/${p.id}/duplicate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not duplicate page.", true);
        return;
      }
      onMessage(`Duplicated "${p.titleEn}" as draft "/page/${data.page?.slug}".`);
      onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function togglePublishStatus(p: CmsPage) {
    if (p.isSystemPage) return;
    const nextStatus: CmsPublishStatus = p.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/pages/${p.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: "live",
          slug: p.slug,
          titleEn: p.titleEn,
          titleHi: p.titleHi,
          navLabelEn: p.navLabelEn,
          navLabelHi: p.navLabelHi,
          bodyEn: p.bodyEn,
          bodyHi: p.bodyHi,
          bannerUrl: p.bannerUrl || "",
          videoUrl: p.videoUrl || "",
          showInNav: p.showInNav,
          status: nextStatus,
          sortOrder: p.sortOrder,
          seo: p.seo,
        }),
      });
      if (res.ok) {
        onMessage(`"${p.titleEn}" is now ${nextStatus === "PUBLISHED" ? "Published" : "Unpublished (Draft)"}.`);
        onRefresh();
      } else {
        const data = await res.json().catch(() => ({}));
        onMessage(data.error || "Could not change publish status.", true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div>
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F4F6FB]">
            <Globe className="h-5 w-5 text-[#00D4FF]" />
            {pick(lang, "Pages & Per-Page SEO Manager", "पेज और SEO प्रबंधन")}
          </h2>
          <p className="mt-1 text-xs text-[#98A0B8]">
            Create custom pages at <span className="font-mono text-[#00D4FF]">/page/:slug</span>, control navigation visibility, and edit SEO meta titles, descriptions, keywords, and OpenGraph images for every page.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Create Custom Page
        </button>
      </div>

      {/* Create / Edit Page Form */}
      {(creating || editingPage) && (
        <form
          onSubmit={(e) => void savePageForm(e, "live")}
          className="rounded-xl border border-[#00D4FF]/50 bg-[#0C0E18] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-bold text-[#F4F6FB]">
              {editingPage
                ? `Edit Page: ${editingPage.titleEn} ${editingPage.isSystemPage ? "(System)" : ""}`
                : "Create New Custom Page"}
            </h3>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditingPage(null);
              }}
              className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Page Title (English)</span>
              <input
                required
                value={titleEn}
                onChange={(e) => {
                  setTitleEn(e.target.value);
                  if (!editingPage && !slug) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                    );
                  }
                }}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Page Title (Hindi)</span>
              <input
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">URL Slug</span>
              <input
                required
                disabled={Boolean(editingPage?.isSystemPage)}
                value={slug}
                onChange={(e) =>
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                }
                placeholder="e.g. case-studies"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#00D4FF] disabled:opacity-50"
              />
              {editingPage && !editingPage.isSystemPage && (
                <span className="block text-[10px] text-[#98A0B8]">
                  Changing this slug automatically updates sections attached to this page.
                </span>
              )}
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Navigation Order</span>
              <input
                type="number"
                min={1}
                max={200}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Nav Label (EN)</span>
              <input
                value={navLabelEn}
                onChange={(e) => setNavLabelEn(e.target.value)}
                placeholder="Short menu label"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Nav Label (HI)</span>
              <input
                value={navLabelHi}
                onChange={(e) => setNavLabelHi(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Banner Image URL</span>
              <div className="flex gap-2">
                <input
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
                <button
                  type="button"
                  onClick={() => setPickerTarget("banner")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Pick
                </button>
              </div>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Video URL (YouTube, Vimeo, or MP4)</span>
              <input
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Page Body Content (English)</span>
              <textarea
                rows={4}
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
                placeholder="Write page copy or add modular sections assigned to this page in Website CMS."
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Page Body Content (Hindi)</span>
              <textarea
                rows={4}
                value={bodyHi}
                onChange={(e) => setBodyHi(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            <label className="flex items-center gap-2 text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={showInNav}
                onChange={(e) => setShowInNav(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Show in Website Navigation
            </label>
            {!editingPage?.isSystemPage && (
              <label className="flex items-center gap-2 text-[#98A0B8]">
                Status:
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CmsPublishStatus)}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1 text-xs text-[#F4F6FB]"
                >
                  <option value="PUBLISHED">Published (Public)</option>
                  <option value="DRAFT">Draft (Hidden)</option>
                </select>
              </label>
            )}
          </div>

          {/* Embedded SEO Section */}
          <div className="border-t border-white/10 pt-4 space-y-3">
            <p className="text-xs font-semibold text-[#00D4FF]">SEO Settings for this Page</p>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                placeholder="Meta Title (EN)"
                value={seo.metaTitleEn}
                onChange={(e) => setSeo({ ...seo, metaTitleEn: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <input
                placeholder="Meta Title (HI)"
                value={seo.metaTitleHi}
                onChange={(e) => setSeo({ ...seo, metaTitleHi: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <textarea
                rows={2}
                placeholder="Meta Description (EN)"
                value={seo.metaDescriptionEn}
                onChange={(e) => setSeo({ ...seo, metaDescriptionEn: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <textarea
                rows={2}
                placeholder="Meta Description (HI)"
                value={seo.metaDescriptionHi}
                onChange={(e) => setSeo({ ...seo, metaDescriptionHi: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <input
                placeholder="Keywords (comma separated)"
                value={seo.keywords}
                onChange={(e) => setSeo({ ...seo, keywords: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <div className="flex gap-2">
                <input
                  placeholder="OG Share Image URL"
                  value={seo.ogImageUrl}
                  onChange={(e) => setSeo({ ...seo, ogImageUrl: e.target.value })}
                  className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
                <button
                  type="button"
                  onClick={() => setPickerTarget("og")}
                  className="cursor-pointer rounded-lg border border-white/15 px-3 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  Pick
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A]"
            >
              {editingPage ? "Save Page Live" : "Create Page Live"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => void savePageForm(e as unknown as FormEvent, "draft")}
              className="cursor-pointer rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 py-2 text-xs font-semibold text-[#00D4FF]"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditingPage(null);
              }}
              className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#98A0B8]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Pages Directory */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
        {pages.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#F4F6FB]">
                  {pick(lang, p.titleEn, p.titleHi)}
                </p>
                {p.isSystemPage ? (
                  <span className="inline-flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-[#98A0B8]">
                    <Lock className="h-2.5 w-2.5" />
                    System
                  </span>
                ) : (
                  <span className="rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                    Custom
                  </span>
                )}
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    p.status === "PUBLISHED"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {p.status}
                </span>
                {p.showInNav && (
                  <span className="rounded bg-[#00D4FF]/10 px-1.5 py-0.5 text-[10px] text-[#00D4FF]">
                    In Nav
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] text-[#98A0B8]">
                {p.isSystemPage ? `/${p.slug === "home" ? "" : p.slug}` : `/page/${p.slug}`} · SEO:{" "}
                {p.seo.metaTitleEn || "Not set"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!p.isSystemPage && p.status === "PUBLISHED" && onOpenCustomPage && (
                <button
                  type="button"
                  onClick={() => onOpenCustomPage(p.slug)}
                  className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB]"
                >
                  View
                </button>
              )}
              <button
                type="button"
                onClick={() => setSeoOnlyPage({ ...p, seo: { ...EMPTY_SEO, ...p.seo } })}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-3 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
              >
                <Search className="h-3 w-3" />
                SEO
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void duplicatePage(p)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
                title="Duplicate page & all its sections"
              >
                <Copy className="h-3 w-3" />
                Duplicate
              </button>
              {!p.isSystemPage && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void togglePublishStatus(p)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] font-medium disabled:opacity-40 ${
                    p.status === "PUBLISHED"
                      ? "border-amber-500/35 text-amber-300 hover:bg-amber-500/10"
                      : "border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/10"
                  }`}
                >
                  {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                </button>
              )}
              <button
                type="button"
                onClick={() => openEdit(p)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              {!p.isSystemPage && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(p)}
                  className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                  title="Delete custom page"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Dedicated SEO Editor Modal with SERP Preview */}
      {seoOnlyPage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveSeoOnly}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                SEO Settings — {seoOnlyPage.titleEn}
              </h3>
              <button
                type="button"
                onClick={() => setSeoOnlyPage(null)}
                className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Google Search Snippet Preview */}
            <div className="rounded-xl border border-white/10 bg-[#05050A] p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#98A0B8]">
                Search Preview
              </p>
              <p className="text-sm font-medium text-[#70B5F9] truncate">
                {seoOnlyPage.seo.metaTitleEn || seoOnlyPage.titleEn}
              </p>
              <p className="font-mono text-[11px] text-emerald-400 truncate">
                shahbaztechlabs.com
                {seoOnlyPage.isSystemPage
                  ? `/${seoOnlyPage.slug === "home" ? "" : seoOnlyPage.slug}`
                  : `/page/${seoOnlyPage.slug}`}
              </p>
              <p className="text-xs leading-relaxed text-[#98A0B8] line-clamp-2">
                {seoOnlyPage.seo.metaDescriptionEn || "Add a clear meta description for better search visibility."}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Meta Title (English)</span>
                <input
                  value={seoOnlyPage.seo.metaTitleEn}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, metaTitleEn: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Meta Title (Hindi)</span>
                <input
                  value={seoOnlyPage.seo.metaTitleHi}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, metaTitleHi: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Meta Description (English)</span>
                <textarea
                  rows={3}
                  value={seoOnlyPage.seo.metaDescriptionEn}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, metaDescriptionEn: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Meta Description (Hindi)</span>
                <textarea
                  rows={3}
                  value={seoOnlyPage.seo.metaDescriptionHi}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, metaDescriptionHi: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs md:col-span-2">
                <span className="text-[#98A0B8]">Keywords (comma-separated)</span>
                <input
                  value={seoOnlyPage.seo.keywords}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, keywords: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">OG Social Image URL</span>
                <div className="flex gap-2">
                  <input
                    value={seoOnlyPage.seo.ogImageUrl}
                    onChange={(e) =>
                      setSeoOnlyPage({
                        ...seoOnlyPage,
                        seo: { ...seoOnlyPage.seo, ogImageUrl: e.target.value },
                      })
                    }
                    className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget("seoOnlyOg")}
                    className="cursor-pointer rounded-lg border border-white/15 px-3 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    Pick
                  </button>
                </div>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Canonical URL (optional)</span>
                <input
                  type="url"
                  value={seoOnlyPage.seo.canonicalUrl}
                  onChange={(e) =>
                    setSeoOnlyPage({
                      ...seoOnlyPage,
                      seo: { ...seoOnlyPage.seo, canonicalUrl: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={seoOnlyPage.seo.noIndex}
                onChange={(e) =>
                  setSeoOnlyPage({
                    ...seoOnlyPage,
                    seo: { ...seoOnlyPage.seo, noIndex: e.target.checked },
                  })
                }
                className="accent-[#00D4FF]"
              />
              Hide from search engines (noindex, nofollow)
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSeoOnlyPage(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#98A0B8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save SEO Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {pickerTarget && (
        <MediaPickerModal
          token={token}
          defaultTag={pickerTarget === "banner" ? "banner" : "seo"}
          onSelect={(url) => {
            if (pickerTarget === "banner") {
              setBannerUrl(url);
            } else if (pickerTarget === "og") {
              setSeo((prev) => ({ ...prev, ogImageUrl: url }));
            } else if (pickerTarget === "seoOnlyOg" && seoOnlyPage) {
              setSeoOnlyPage({
                ...seoOnlyPage,
                seo: { ...seoOnlyPage.seo, ogImageUrl: url },
              });
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Custom Page?"
          message={`Delete "/page/${deleteTarget.slug}" (${deleteTarget.titleEn})? A revision snapshot will be created first so you can undo if needed.`}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
