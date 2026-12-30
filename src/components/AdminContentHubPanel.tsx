import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ExternalLink,
  Eye,
  EyeOff,
  FileQuestion,
  Footprints,
  Image as ImageIcon,
  Layers,
  Menu,
  MessageSquareQuote,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type {
  BlogPostRecord,
  ChatbotKbItem,
  CmsDraftStatus,
  CmsPage,
  CmsPublishStatus,
  ContactFormLabels,
  FooterConfig,
  Language,
  NavMenuItem,
  PricingEstimatorRates,
  ProcessStepItem,
  SiteSetting,
  StudioImagesConfig,
  TechStackRow,
  TestimonialRecord,
} from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";
import { MediaPickerModal } from "./MediaPickerModal";
import { RichTextEditor } from "./RichTextEditor";
import {
  STRUCTURED_SETTING_KEYS,
  getContactFormLabels,
  getEstimatorRates,
  getProcessSteps,
  getStudioImages,
  getTechStackRows,
} from "../lib/siteBlocks";

interface AdminContentHubPanelProps {
  lang: Language;
  token: string;
  settings: SiteSetting[];
  navigation: NavMenuItem[];
  footer: FooterConfig | null;
  testimonials: TestimonialRecord[];
  blogPosts: BlogPostRecord[];
  chatbotKb: ChatbotKbItem[];
  pages: CmsPage[];
  draftStatus?: CmsDraftStatus;
  draftNavigation?: NavMenuItem[] | null;
  draftFooter?: FooterConfig | null;
  draftTestimonials?: TestimonialRecord[] | null;
  draftBlogPosts?: BlogPostRecord[] | null;
  onPreviewDraft?: () => void;
  onOpenBlogPost?: (slug: string) => void;
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

type HubTab = "navigation" | "footer" | "testimonials" | "blog" | "faq" | "blocks";

const ROUTE_OPTIONS = [
  "home",
  "services",
  "portfolio",
  "pricing",
  "blog",
  "payment",
  "about",
  "contact",
  "portal",
  "admin",
];

const EMPTY_FOOTER: FooterConfig = {
  taglineEn: "Innovating Ideas. Building the Future.",
  taglineHi: "विचारों में नवाचार। भविष्य का निर्माण।",
  copyrightEn: "All rights reserved.",
  copyrightHi: "सर्वाधिकार सुरक्षित।",
  noteEn: "Built with free & open-source technologies.",
  noteHi: "मुफ़्त और ओपन-सोर्स तकनीकों से निर्मित।",
  showSocials: true,
  showLanguageToggle: true,
  showDirections: true,
};

export function AdminContentHubPanel({
  lang,
  token,
  settings,
  navigation,
  footer,
  testimonials,
  blogPosts,
  chatbotKb,
  pages,
  draftStatus,
  draftNavigation = null,
  draftFooter = null,
  draftTestimonials = null,
  draftBlogPosts = null,
  onPreviewDraft,
  onOpenBlogPost,
  onRefresh,
  onMessage,
}: AdminContentHubPanelProps) {
  const [subTab, setSubTab] = useState<HubTab>("navigation");
  const [busy, setBusy] = useState(false);
  const [editMode, setEditMode] = useState<"live" | "draft">(
    draftStatus?.hasUnpublishedChanges &&
      (draftNavigation || draftFooter || draftTestimonials || draftBlogPosts)
      ? "draft"
      : "live"
  );

  const activeNavigation = editMode === "draft" && draftNavigation ? draftNavigation : navigation;
  const activeFooter = editMode === "draft" && draftFooter ? draftFooter : footer;
  const activeTestimonials =
    editMode === "draft" && draftTestimonials ? draftTestimonials : testimonials;
  const activeBlogPosts = editMode === "draft" && draftBlogPosts ? draftBlogPosts : blogPosts;

  // Navigation Editor state
  const [navDraft, setNavDraft] = useState<NavMenuItem[]>([]);
  useEffect(() => {
    setNavDraft([...activeNavigation].sort((a, b) => a.sortOrder - b.sortOrder));
  }, [activeNavigation]);

  // Footer Editor state
  const [footerDraft, setFooterDraft] = useState<FooterConfig>(activeFooter || EMPTY_FOOTER);
  useEffect(() => {
    if (activeFooter) setFooterDraft(activeFooter);
  }, [activeFooter]);

  // Testimonials state
  const [showTestForm, setShowTestForm] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [testForm, setTestForm] = useState({
    name: "",
    role: "",
    company: "",
    rating: 5,
    quoteEn: "",
    quoteHi: "",
    avatarUrl: "",
    isFeatured: true,
    isPublished: true,
  });
  const [deleteTestTarget, setDeleteTestTarget] = useState<TestimonialRecord | null>(null);

  // Blog state
  const [showBlogForm, setShowBlogForm] = useState(false);
  const [editingBlogId, setEditingBlogId] = useState<string | null>(null);
  const [blogForm, setBlogForm] = useState({
    slug: "",
    titleEn: "",
    titleHi: "",
    category: "Updates",
    excerptEn: "",
    excerptHi: "",
    bodyEn: "",
    bodyHi: "",
    coverImageUrl: "",
    videoUrl: "",
    authorName: "MD SHAHBAZ",
    status: "PUBLISHED" as CmsPublishStatus,
    seoTitleEn: "",
    seoDescEn: "",
  });
  const [deleteBlogTarget, setDeleteBlogTarget] = useState<BlogPostRecord | null>(null);

  // FAQ state (reusing existing chatbotKb)
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqQEn, setFaqQEn] = useState("");
  const [faqQHi, setFaqQHi] = useState("");
  const [faqAEn, setFaqAEn] = useState("");
  const [faqAHi, setFaqAHi] = useState("");
  const [faqKeys, setFaqKeys] = useState("");
  const [faqActive, setFaqActive] = useState(true);
  const [deleteFaqTarget, setDeleteFaqTarget] = useState<ChatbotKbItem | null>(null);

  // Structured Site Blocks state (stored via PUT /api/admin/settings/:key)
  const [processSteps, setProcessSteps] = useState<ProcessStepItem[]>(() =>
    getProcessSteps(settings)
  );
  const [studioImages, setStudioImages] = useState<StudioImagesConfig>(() =>
    getStudioImages(settings)
  );
  const [techStackRows, setTechStackRows] = useState<TechStackRow[]>(() =>
    getTechStackRows(settings)
  );
  const [contactLabels, setContactLabels] = useState<ContactFormLabels>(() =>
    getContactFormLabels(settings)
  );
  const [estimatorRates, setEstimatorRates] = useState<PricingEstimatorRates>(() =>
    getEstimatorRates(settings)
  );

  useEffect(() => {
    setProcessSteps(getProcessSteps(settings));
    setStudioImages(getStudioImages(settings));
    setTechStackRows(getTechStackRows(settings));
    setContactLabels(getContactFormLabels(settings));
    setEstimatorRates(getEstimatorRates(settings));
  }, [settings]);

  // Shared media picker
  const [pickerTarget, setPickerTarget] = useState<
    "testAvatar" | "blogCover" | "blogVideo" | "studioArch" | "studioWorkspace" | null
  >(null);

  async function publishDraftNow() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: "Published from Site Content Hub" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const backupFilename = data.prePublishBackup?.filename || data.backup?.filename;
        onMessage(
          backupFilename
            ? `All staged changes are now live! Pre-publish backup saved: ${backupFilename}`
            : "All staged changes are now live!"
        );
        onRefresh();
      } else {
        onMessage(data.error || "No draft changes to publish.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function discardDraftNow() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/discard-draft", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        onMessage("Discarded unpublished CMS draft.");
        onRefresh();
      } else {
        onMessage("Could not discard draft.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveStructuredSetting(key: string, payload: unknown, label: string) {
    setBusy(true);
    try {
      const encoded = JSON.stringify(payload);
      const res = await fetch(`/api/admin/settings/${key}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ valueEn: encoded, valueHi: encoded }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onMessage(data.error || `Could not save ${label}.`, true);
        return;
      }
      onMessage(`${label} saved and published to live pages.`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function resetStructuredSetting(key: string, label: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/settings/${key}/reset`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onMessage(data.error || `Could not reset ${label}.`, true);
        return;
      }
      onMessage(`Reset ${label} to default.`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // ---- Navigation handlers ----
  function addNavLink() {
    const id = `nav_${Date.now()}`;
    setNavDraft((prev) => [
      ...prev,
      {
        id,
        labelEn: "New Link",
        labelHi: "नया लिंक",
        targetType: "route",
        target: "about",
        isVisible: true,
        sortOrder: prev.length + 1,
      },
    ]);
  }

  function moveNavItem(idx: number, delta: -1 | 1) {
    const next = [...navDraft];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setNavDraft(next.map((item, i) => ({ ...item, sortOrder: i + 1 })));
  }

  async function saveNavigation() {
    if (navDraft.length === 0) {
      onMessage("Keep at least one navigation menu item.", true);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/navigation", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: editMode,
          items: navDraft.map((item, idx) => ({
            ...item,
            labelEn: item.labelEn.trim() || "Link",
            labelHi: (item.labelHi || item.labelEn).trim(),
            target: item.target.trim(),
            sortOrder: idx + 1,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save navigation menu.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? "Navigation menu staged in draft (publish when ready)."
          : "Navigation menu saved live."
      );
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // ---- Footer handler ----
  async function saveFooter(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/footer", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: editMode, ...footerDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save footer settings.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? "Footer customization staged in draft (publish when ready)."
          : "Footer customization saved live."
      );
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  // ---- Testimonials handlers ----
  function openNewTestimonial() {
    setEditingTestId(null);
    setTestForm({
      name: "",
      role: "",
      company: "",
      rating: 5,
      quoteEn: "",
      quoteHi: "",
      avatarUrl: "",
      isFeatured: true,
      isPublished: true,
    });
    setShowTestForm(true);
  }

  function openEditTestimonial(t: TestimonialRecord) {
    setEditingTestId(t.id);
    setTestForm({
      name: t.name,
      role: t.role,
      company: t.company,
      rating: t.rating,
      quoteEn: t.quoteEn,
      quoteHi: t.quoteHi,
      avatarUrl: t.avatarUrl || "",
      isFeatured: t.isFeatured,
      isPublished: t.isPublished,
    });
    setShowTestForm(true);
  }

  async function saveTestimonial(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const url = editingTestId
        ? `/api/admin/testimonials/${editingTestId}`
        : "/api/admin/testimonials";
      const method = editingTestId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: editMode, ...testForm, rating: Number(testForm.rating) }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save testimonial.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? editingTestId
            ? "Testimonial updated in draft."
            : "Testimonial staged in draft."
          : editingTestId
            ? "Testimonial updated."
            : "Testimonial added."
      );
      setShowTestForm(false);
      setEditingTestId(null);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteTestimonial() {
    if (!deleteTestTarget) return;
    const t = deleteTestTarget;
    setDeleteTestTarget(null);
    const modeQuery = editMode === "draft" ? "?mode=draft" : "";
    const res = await fetch(`/api/admin/testimonials/${t.id}${modeQuery}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(
        editMode === "draft"
          ? `Removed testimonial by ${t.name} from draft.`
          : `Deleted testimonial by ${t.name}.`
      );
      onRefresh();
    } else {
      onMessage("Could not delete testimonial.", true);
    }
  }

  // ---- Blog handlers ----
  function openNewBlog() {
    setEditingBlogId(null);
    setBlogForm({
      slug: "",
      titleEn: "",
      titleHi: "",
      category: "Updates",
      excerptEn: "",
      excerptHi: "",
      bodyEn: "",
      bodyHi: "",
      coverImageUrl: "",
      videoUrl: "",
      authorName: "MD SHAHBAZ",
      status: "PUBLISHED",
      seoTitleEn: "",
      seoDescEn: "",
    });
    setShowBlogForm(true);
  }

  function openEditBlog(b: BlogPostRecord) {
    setEditingBlogId(b.id);
    setBlogForm({
      slug: b.slug,
      titleEn: b.titleEn,
      titleHi: b.titleHi,
      category: b.category,
      excerptEn: b.excerptEn,
      excerptHi: b.excerptHi,
      bodyEn: b.bodyEn,
      bodyHi: b.bodyHi,
      coverImageUrl: b.coverImageUrl || "",
      videoUrl: b.videoUrl || "",
      authorName: b.authorName,
      status: b.status,
      seoTitleEn: b.seo?.metaTitleEn || "",
      seoDescEn: b.seo?.metaDescriptionEn || "",
    });
    setShowBlogForm(true);
  }

  async function saveBlog(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const url = editingBlogId ? `/api/admin/blog/${editingBlogId}` : "/api/admin/blog";
      const method = editingBlogId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: editMode,
          slug: blogForm.slug,
          titleEn: blogForm.titleEn,
          titleHi: blogForm.titleHi,
          category: blogForm.category,
          excerptEn: blogForm.excerptEn,
          excerptHi: blogForm.excerptHi,
          bodyEn: blogForm.bodyEn,
          bodyHi: blogForm.bodyHi,
          coverImageUrl: blogForm.coverImageUrl,
          videoUrl: blogForm.videoUrl,
          authorName: blogForm.authorName,
          status: blogForm.status,
          seo: {
            metaTitleEn: blogForm.seoTitleEn || `${blogForm.titleEn} | SHAHBAZ TECH LABS`,
            metaTitleHi: blogForm.titleHi || blogForm.titleEn,
            metaDescriptionEn: (blogForm.seoDescEn || blogForm.excerptEn || blogForm.bodyEn).slice(0, 155),
            metaDescriptionHi: (blogForm.excerptHi || blogForm.bodyHi || blogForm.bodyEn).slice(0, 155),
            keywords: blogForm.category,
            ogImageUrl: blogForm.coverImageUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
            canonicalUrl: "",
            noIndex: false,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save blog post.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? editingBlogId
            ? "Blog post updated in draft."
            : "Blog post staged in draft."
          : editingBlogId
            ? "Blog post updated."
            : "Blog post published."
      );
      setShowBlogForm(false);
      setEditingBlogId(null);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteBlog() {
    if (!deleteBlogTarget) return;
    const b = deleteBlogTarget;
    setDeleteBlogTarget(null);
    const modeQuery = editMode === "draft" ? "?mode=draft" : "";
    const res = await fetch(`/api/admin/blog/${b.id}${modeQuery}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(
        editMode === "draft"
          ? `Removed blog post "${b.titleEn}" from draft.`
          : `Deleted blog post "${b.titleEn}".`
      );
      onRefresh();
    } else {
      onMessage("Could not delete blog post.", true);
    }
  }

  // ---- FAQ handlers (reuses existing chatbotKb endpoint) ----
  function startEditFaq(k: ChatbotKbItem) {
    setEditingFaqId(k.id);
    setFaqQEn(k.questionEn);
    setFaqQHi(k.questionHi);
    setFaqAEn(k.answerEn);
    setFaqAHi(k.answerHi);
    setFaqKeys(k.keywords);
    setFaqActive(k.isActive);
  }

  function resetFaqForm() {
    setEditingFaqId(null);
    setFaqQEn("");
    setFaqQHi("");
    setFaqAEn("");
    setFaqAHi("");
    setFaqKeys("");
    setFaqActive(true);
  }

  async function saveFaq(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/chatbot-kb", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(editingFaqId ? { id: editingFaqId } : {}),
          questionEn: faqQEn.trim(),
          questionHi: (faqQHi || faqQEn).trim(),
          answerEn: faqAEn.trim(),
          answerHi: (faqAHi || faqAEn).trim(),
          keywords: faqKeys.trim(),
          isActive: faqActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save FAQ entry.", true);
        return;
      }
      onMessage(
        editingFaqId
          ? "FAQ updated (synced to Homepage & Chatbot)."
          : "FAQ added (synced to Homepage & Chatbot)."
      );
      resetFaqForm();
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteFaq() {
    if (!deleteFaqTarget) return;
    const f = deleteFaqTarget;
    setDeleteFaqTarget(null);
    const res = await fetch(`/api/admin/chatbot-kb/${f.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage("FAQ removed.");
      onRefresh();
    } else {
      onMessage("Could not delete FAQ.", true);
    }
  }

  const customPagesList = pages.filter((p) => !p.isSystemPage);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
              {pick(lang, "Navigation, Footer, Testimonials, Blog, FAQ & Site Blocks", "मेनू, फुटर, समीक्षाएं, ब्लॉग, FAQ और साइट ब्लॉक")}
            </h2>
            <p className="mt-1 text-xs text-[#98A0B8]">
              Control navigation links, footer copy, client testimonials, rich-text blog articles, FAQ entries, and page-specific blocks (process steps, studio media, tech stack, contact labels &amp; estimator rates).
            </p>
          </div>

          {subTab !== "faq" && subTab !== "blocks" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-white/10 bg-[#05050A] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEditMode("live")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                    editMode === "live"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "text-[#98A0B8] hover:text-[#F4F6FB]"
                  }`}
                >
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode("draft")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                    editMode === "draft"
                      ? "bg-amber-500/20 text-amber-300"
                      : "text-[#98A0B8] hover:text-[#F4F6FB]"
                  }`}
                >
                  Draft Mode
                </button>
              </div>
              {draftStatus?.hasUnpublishedChanges && (
                <>
                  {onPreviewDraft && (
                    <button
                      type="button"
                      onClick={onPreviewDraft}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview Draft
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void discardDraftNow()}
                    className="cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
                  >
                    Discard Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void publishDraftNow()}
                    className="cursor-pointer rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A]"
                  >
                    Publish Live
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(
            [
              ["navigation", "Navigation Menu", Menu],
              ["footer", "Footer", Footprints],
              ["testimonials", `Testimonials (${activeTestimonials.length})`, MessageSquareQuote],
              ["blog", `Blog (${activeBlogPosts.length})`, BookOpen],
              ["faq", `FAQ (${chatbotKb.length})`, FileQuestion],
              ["blocks", "Site Blocks", Layers],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                subTab === id
                  ? "bg-[#00D4FF] text-[#05050A]"
                  : "border border-white/10 bg-[#05050A] text-[#98A0B8] hover:text-[#F4F6FB]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Navigation Editor */}
      {subTab === "navigation" && (
        <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                Header Navigation Menu
              </h3>
              <p className="text-xs text-[#98A0B8]">
                Reorder, rename, hide, or add links. Payments (/payment) stays accessible whenever kept visible.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addNavLink}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Link
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveNavigation()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                <Save className="h-3.5 w-3.5" />
                Save Menu
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {navDraft.map((item, idx) => (
              <div
                key={item.id}
                className="grid gap-2 rounded-xl border border-white/10 bg-[#05050A] p-3 text-xs md:grid-cols-12 md:items-center"
              >
                <div className="flex items-center gap-1 md:col-span-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveNavItem(idx, -1)}
                    className="cursor-pointer rounded p-1 text-[#98A0B8] hover:text-[#F4F6FB] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === navDraft.length - 1}
                    onClick={() => moveNavItem(idx, 1)}
                    className="cursor-pointer rounded p-1 text-[#98A0B8] hover:text-[#F4F6FB] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                <input
                  value={item.labelEn}
                  onChange={(e) => {
                    const next = [...navDraft];
                    next[idx] = { ...item, labelEn: e.target.value };
                    setNavDraft(next);
                  }}
                  placeholder="Label (EN)"
                  className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#F4F6FB] md:col-span-2"
                />
                <input
                  value={item.labelHi}
                  onChange={(e) => {
                    const next = [...navDraft];
                    next[idx] = { ...item, labelHi: e.target.value };
                    setNavDraft(next);
                  }}
                  placeholder="Label (HI)"
                  className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#F4F6FB] md:col-span-2"
                />
                <select
                  value={item.targetType}
                  onChange={(e) => {
                    const nextType = e.target.value as NavMenuItem["targetType"];
                    const next = [...navDraft];
                    next[idx] = {
                      ...item,
                      targetType: nextType,
                      target:
                        nextType === "route"
                          ? "home"
                          : nextType === "page"
                            ? customPagesList[0]?.slug || ""
                            : "https://",
                    };
                    setNavDraft(next);
                  }}
                  className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#F4F6FB] md:col-span-2"
                >
                  <option value="route">System Route</option>
                  <option value="page">Custom Page</option>
                  <option value="url">External URL</option>
                </select>

                <div className="md:col-span-3">
                  {item.targetType === "route" ? (
                    <select
                      value={item.target}
                      onChange={(e) => {
                        const next = [...navDraft];
                        next[idx] = { ...item, target: e.target.value };
                        setNavDraft(next);
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#00D4FF]"
                    >
                      {ROUTE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          /{r === "home" ? "" : r}
                        </option>
                      ))}
                    </select>
                  ) : item.targetType === "page" ? (
                    <select
                      value={item.target}
                      onChange={(e) => {
                        const next = [...navDraft];
                        next[idx] = { ...item, target: e.target.value };
                        setNavDraft(next);
                      }}
                      className="w-full rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#00D4FF]"
                    >
                      {customPagesList.length === 0 ? (
                        <option value="">No custom pages yet</option>
                      ) : (
                        customPagesList.map((p) => (
                          <option key={p.id} value={p.slug}>
                            /page/{p.slug}
                          </option>
                        ))
                      )}
                    </select>
                  ) : (
                    <input
                      value={item.target}
                      onChange={(e) => {
                        const next = [...navDraft];
                        next[idx] = { ...item, target: e.target.value };
                        setNavDraft(next);
                      }}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 font-mono text-[#00D4FF]"
                    />
                  )}
                </div>

                <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...navDraft];
                      next[idx] = { ...item, isVisible: !item.isVisible };
                      setNavDraft(next);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${
                      item.isVisible
                        ? "border-emerald-500/35 text-emerald-300"
                        : "border-white/15 text-[#98A0B8]"
                    }`}
                  >
                    {item.isVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    {item.isVisible ? "Shown" : "Hidden"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavDraft((prev) => prev.filter((_, i) => i !== idx))}
                    className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    title="Remove link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Editor */}
      {subTab === "footer" && (
        <form
          onSubmit={saveFooter}
          className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F6FB]">Footer Customization</h3>
              <p className="text-[#98A0B8]">
                Official logo, contact email, phone, LinkedIn, Instagram, and WhatsApp links remain synced from Site Settings.
              </p>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 font-semibold text-[#05050A]"
            >
              <Save className="h-3.5 w-3.5" />
              Save Footer
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Tagline (EN)</span>
              <input
                value={footerDraft.taglineEn}
                onChange={(e) => setFooterDraft({ ...footerDraft, taglineEn: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Tagline (HI)</span>
              <input
                value={footerDraft.taglineHi}
                onChange={(e) => setFooterDraft({ ...footerDraft, taglineHi: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Copyright Line (EN)</span>
              <input
                value={footerDraft.copyrightEn}
                onChange={(e) => setFooterDraft({ ...footerDraft, copyrightEn: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Copyright Line (HI)</span>
              <input
                value={footerDraft.copyrightHi}
                onChange={(e) => setFooterDraft({ ...footerDraft, copyrightHi: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Bottom Note (EN)</span>
              <input
                value={footerDraft.noteEn}
                onChange={(e) => setFooterDraft({ ...footerDraft, noteEn: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#98A0B8]">Bottom Note (HI)</span>
              <input
                value={footerDraft.noteHi}
                onChange={(e) => setFooterDraft({ ...footerDraft, noteHi: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-white/10 pt-3">
            <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={footerDraft.showSocials}
                onChange={(e) => setFooterDraft({ ...footerDraft, showSocials: e.target.checked })}
                className="accent-[#00D4FF]"
              />
              Show Social Buttons (WhatsApp, Instagram, LinkedIn)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={footerDraft.showLanguageToggle}
                onChange={(e) =>
                  setFooterDraft({ ...footerDraft, showLanguageToggle: e.target.checked })
                }
                className="accent-[#00D4FF]"
              />
              Show Language Switcher
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={footerDraft.showDirections}
                onChange={(e) =>
                  setFooterDraft({ ...footerDraft, showDirections: e.target.checked })
                }
                className="accent-[#00D4FF]"
              />
              Show Get Directions Link
            </label>
          </div>
        </form>
      )}

      {/* Testimonials Manager */}
      {subTab === "testimonials" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#98A0B8]">
              Only add genuine client reviews. Published items appear automatically on the homepage.
            </p>
            <button
              type="button"
              onClick={openNewTestimonial}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Testimonial
            </button>
          </div>

          {showTestForm && (
            <form
              onSubmit={saveTestimonial}
              className="rounded-xl border border-[#00D4FF]/45 bg-[#0C0E18] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  {editingTestId ? "Edit Testimonial" : "Add Client Testimonial"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowTestForm(false)}
                  className="cursor-pointer text-[#98A0B8]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  required
                  placeholder="Client Name"
                  value={testForm.name}
                  onChange={(e) => setTestForm({ ...testForm, name: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="Role / Title"
                  value={testForm.role}
                  onChange={(e) => setTestForm({ ...testForm, role: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="Company"
                  value={testForm.company}
                  onChange={(e) => setTestForm({ ...testForm, company: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <select
                  value={testForm.rating}
                  onChange={(e) => setTestForm({ ...testForm, rating: Number(e.target.value) })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Star{n > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <textarea
                  required
                  rows={3}
                  placeholder="Review Quote (EN)"
                  value={testForm.quoteEn}
                  onChange={(e) => setTestForm({ ...testForm, quoteEn: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <textarea
                  rows={3}
                  placeholder="Review Quote (HI)"
                  value={testForm.quoteHi}
                  onChange={(e) => setTestForm({ ...testForm, quoteHi: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  placeholder="Avatar URL (optional)"
                  value={testForm.avatarUrl}
                  onChange={(e) => setTestForm({ ...testForm, avatarUrl: e.target.value })}
                  className="min-w-0 w-full flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB] sm:w-auto sm:min-w-[200px]"
                />
                <button
                  type="button"
                  onClick={() => setPickerTarget("testAvatar")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Pick Photo
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-5">
                  <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                    <input
                      type="checkbox"
                      checked={testForm.isPublished}
                      onChange={(e) => setTestForm({ ...testForm, isPublished: e.target.checked })}
                      className="accent-[#00D4FF]"
                    />
                    Published
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                    <input
                      type="checkbox"
                      checked={testForm.isFeatured}
                      onChange={(e) => setTestForm({ ...testForm, isFeatured: e.target.checked })}
                      className="accent-[#00D4FF]"
                    />
                    Featured
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTestForm(false)}
                    className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-[#98A0B8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 font-semibold text-[#05050A]"
                  >
                    Save Testimonial
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
            {activeTestimonials.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#98A0B8]">
                No testimonials published yet. No fake reviews are shown publicly.
              </p>
            ) : (
              activeTestimonials.map((t) => (
                <div key={t.id} className="flex flex-wrap items-start justify-between gap-4 p-5 text-xs">
                  <div className="flex items-start gap-3 min-w-0 max-w-2xl">
                    {t.avatarUrl && safeAssetOrHttpUrl(t.avatarUrl) ? (
                      <img
                        src={safeAssetOrHttpUrl(t.avatarUrl)!}
                        alt={t.name}
                        className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                      />
                    ) : null}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[#F4F6FB]">{t.name}</p>
                        <span className="text-[#98A0B8]">
                          {[t.role, t.company].filter(Boolean).join(" · ")}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <Star className="h-3 w-3 fill-amber-300" />
                          {t.rating}
                        </span>
                        {!t.isPublished && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            Draft
                          </span>
                        )}
                      </div>
                      <p className="leading-relaxed text-[#98A0B8]">“{t.quoteEn}”</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditTestimonial(t)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTestTarget(t)}
                      className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Blog / Updates Manager */}
      {subTab === "blog" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#98A0B8]">
              Publish articles, release announcements, or case studies with SEO metadata and media.
            </p>
            <button
              type="button"
              onClick={openNewBlog}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Blog Post
            </button>
          </div>

          {showBlogForm && (
            <form
              onSubmit={saveBlog}
              className="rounded-xl border border-[#00D4FF]/45 bg-[#0C0E18] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  {editingBlogId ? "Edit Blog Post" : "Create Blog Post"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowBlogForm(false)}
                  className="cursor-pointer text-[#98A0B8]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  required
                  placeholder="Title (EN)"
                  value={blogForm.titleEn}
                  onChange={(e) => setBlogForm({ ...blogForm, titleEn: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="Title (HI)"
                  value={blogForm.titleHi}
                  onChange={(e) => setBlogForm({ ...blogForm, titleHi: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="URL Slug (auto-generated if blank)"
                  value={blogForm.slug}
                  onChange={(e) =>
                    setBlogForm({
                      ...blogForm,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#00D4FF]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Category"
                    value={blogForm.category}
                    onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                    className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                  <select
                    value={blogForm.status}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, status: e.target.value as CmsPublishStatus })
                    }
                    className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  >
                    <option value="PUBLISHED">Published</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                </div>
                <input
                  placeholder="Short Excerpt (EN)"
                  value={blogForm.excerptEn}
                  onChange={(e) => setBlogForm({ ...blogForm, excerptEn: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="Author Name"
                  value={blogForm.authorName}
                  onChange={(e) => setBlogForm({ ...blogForm, authorName: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="flex gap-2">
                  <input
                    placeholder="Cover Image URL"
                    value={blogForm.coverImageUrl}
                    onChange={(e) => setBlogForm({ ...blogForm, coverImageUrl: e.target.value })}
                    className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget("blogCover")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Pick
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Video URL (optional)"
                    value={blogForm.videoUrl}
                    onChange={(e) => setBlogForm({ ...blogForm, videoUrl: e.target.value })}
                    className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget("blogVideo")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Pick
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <RichTextEditor
                  label="Article Body (EN)"
                  required
                  rows={6}
                  placeholder="Write formatted article content (supports **bold**, *italic*, headings, lists, links)..."
                  value={blogForm.bodyEn}
                  onChange={(val) => setBlogForm({ ...blogForm, bodyEn: val })}
                />
                <RichTextEditor
                  label="Article Body (HI)"
                  rows={6}
                  placeholder="हिंदी में लेख सामग्री लिखें..."
                  value={blogForm.bodyHi}
                  onChange={(val) => setBlogForm({ ...blogForm, bodyHi: val })}
                />
              </div>

              <div className="grid gap-3 md:grid-cols-2 border-t border-white/10 pt-3">
                <input
                  placeholder="SEO Meta Title (EN)"
                  value={blogForm.seoTitleEn}
                  onChange={(e) => setBlogForm({ ...blogForm, seoTitleEn: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="SEO Meta Description (EN)"
                  value={blogForm.seoDescEn}
                  onChange={(e) => setBlogForm({ ...blogForm, seoDescEn: e.target.value })}
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBlogForm(false)}
                  className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-[#98A0B8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 font-semibold text-[#05050A]"
                >
                  {editingBlogId
                    ? editMode === "draft"
                      ? "Save Post Draft"
                      : "Update Post"
                    : editMode === "draft"
                      ? "Stage Post in Draft"
                      : "Publish Post"}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
            {activeBlogPosts.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#98A0B8]">
                No blog posts yet. Published posts appear on /blog and in the Updates section on the homepage.
              </p>
            ) : (
              activeBlogPosts.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#F4F6FB]">{b.titleEn}</p>
                      <span className="rounded bg-[#00D4FF]/10 px-1.5 py-0.5 text-[10px] text-[#00D4FF]">
                        {b.category}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          b.status === "PUBLISHED"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <p className="text-[#98A0B8] line-clamp-1">{b.excerptEn}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {onOpenBlogPost && (
                      <button
                        type="button"
                        onClick={() => onOpenBlogPost(b.slug)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#00D4FF] hover:border-[#00D4FF]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View Article
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditBlog(b)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteBlogTarget(b)}
                      className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* FAQ Manager (Reuses existing chatbotKb store) */}
      {subTab === "faq" && (
        <div className="space-y-5">
          <form
            onSubmit={saveFaq}
            className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  {editingFaqId ? "Edit FAQ Entry" : "Add FAQ Entry"}
                </h3>
                <p className="text-[#98A0B8]">
                  Uses the unified Knowledge Base — updates appear on both the Homepage FAQ accordion and the AI Chatbot.
                </p>
              </div>
              {editingFaqId && (
                <button
                  type="button"
                  onClick={resetFaqForm}
                  className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB] underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                required
                placeholder="Question (EN)"
                value={faqQEn}
                onChange={(e) => setFaqQEn(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
              <input
                placeholder="Question (HI)"
                value={faqQHi}
                onChange={(e) => setFaqQHi(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
              <textarea
                required
                rows={2}
                placeholder="Answer (EN)"
                value={faqAEn}
                onChange={(e) => setFaqAEn(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
              <textarea
                rows={2}
                placeholder="Answer (HI)"
                value={faqAHi}
                onChange={(e) => setFaqAHi(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                placeholder="Keywords (comma-separated)"
                value={faqKeys}
                onChange={(e) => setFaqKeys(e.target.value)}
                className="min-w-0 w-full flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB] sm:w-auto sm:min-w-[220px]"
              />
              <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                <input
                  type="checkbox"
                  checked={faqActive}
                  onChange={(e) => setFaqActive(e.target.checked)}
                  className="accent-[#00D4FF]"
                />
                Active
              </label>
              <button
                type="submit"
                disabled={busy}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 font-semibold text-[#05050A]"
              >
                {editingFaqId ? "Update FAQ" : "Add FAQ"}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
            {chatbotKb.map((k) => (
              <div key={k.id} className="flex items-start justify-between gap-4 p-4 text-xs">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-[#F4F6FB]">
                    {k.questionEn}{" "}
                    {!k.isActive && (
                      <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#98A0B8]">
                        Hidden
                      </span>
                    )}
                  </p>
                  <p className="text-[#98A0B8]">{k.answerEn}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEditFaq(k)}
                    className="cursor-pointer rounded-lg border border-white/15 p-1.5 text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB]"
                    title="Edit FAQ"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteFaqTarget(k)}
                    className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    title="Delete FAQ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Site Blocks Editor (Home Process Steps, Studio Images, Services Tech Stack, Contact Form Labels, Pricing Estimator Rates) */}
      {subTab === "blocks" && (
        <div className="space-y-6">
          {/* 1. Home Process Steps */}
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  Home Process Steps (Workflow Roadmap)
                </h3>
                <p className="text-[#98A0B8]">
                  Add, remove, reorder, or customize the numbered engineering steps rendered on the Home page.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setProcessSteps((prev) => [
                      ...prev,
                      {
                        num: String(prev.length + 1).padStart(2, "0"),
                        titleEn: "New Process Step",
                        titleHi: "नया चरण",
                        descEn: "",
                        descHi: "",
                      },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Step
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void resetStructuredSetting(
                      STRUCTURED_SETTING_KEYS.homeProcessSteps,
                      "Home Process Steps"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void saveStructuredSetting(
                      STRUCTURED_SETTING_KEYS.homeProcessSteps,
                      processSteps,
                      "Home Process Steps"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-1.5 font-semibold text-[#05050A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Steps
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {processSteps.map((step, idx) => (
                <div
                  key={`${step.num}_${idx}`}
                  className="rounded-xl border border-white/10 bg-[#05050A] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={step.num}
                        onChange={(e) => {
                          const next = [...processSteps];
                          next[idx] = { ...step, num: e.target.value };
                          setProcessSteps(next);
                        }}
                        className="w-16 rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 font-mono text-[#00D4FF]"
                        placeholder="01"
                      />
                      <span className="text-[11px] text-[#98A0B8]">Step #{idx + 1}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...processSteps];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setProcessSteps(next);
                        }}
                        className="cursor-pointer rounded p-1 text-[#98A0B8] hover:text-[#F4F6FB] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === processSteps.length - 1}
                        onClick={() => {
                          const next = [...processSteps];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setProcessSteps(next);
                        }}
                        className="cursor-pointer rounded p-1 text-[#98A0B8] hover:text-[#F4F6FB] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={processSteps.length <= 1}
                        onClick={() =>
                          setProcessSteps((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="cursor-pointer rounded p-1 text-rose-400 hover:bg-rose-500/10 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={step.titleEn}
                      onChange={(e) => {
                        const next = [...processSteps];
                        next[idx] = { ...step, titleEn: e.target.value };
                        setProcessSteps(next);
                      }}
                      placeholder="Step Title (EN)"
                      className="rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-[#F4F6FB]"
                    />
                    <input
                      value={step.titleHi}
                      onChange={(e) => {
                        const next = [...processSteps];
                        next[idx] = { ...step, titleHi: e.target.value };
                        setProcessSteps(next);
                      }}
                      placeholder="Step Title (HI)"
                      className="rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-[#F4F6FB]"
                    />
                    <textarea
                      rows={2}
                      value={step.descEn}
                      onChange={(e) => {
                        const next = [...processSteps];
                        next[idx] = { ...step, descEn: e.target.value };
                        setProcessSteps(next);
                      }}
                      placeholder="Step Description (EN)"
                      className="rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-[#F4F6FB]"
                    />
                    <textarea
                      rows={2}
                      value={step.descHi}
                      onChange={(e) => {
                        const next = [...processSteps];
                        next[idx] = { ...step, descHi: e.target.value };
                        setProcessSteps(next);
                      }}
                      placeholder="Step Description (HI)"
                      className="rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-[#F4F6FB]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Studio & Architecture Images */}
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  Home &amp; About Studio Visuals
                </h3>
                <p className="text-[#98A0B8]">
                  Replace the Home Capabilities Architecture visual and About Founder Workspace image using uploaded Media Library assets or safe HTTPS URLs.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void resetStructuredSetting(
                      STRUCTURED_SETTING_KEYS.studioImages,
                      "Studio Visuals"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void saveStructuredSetting(
                      STRUCTURED_SETTING_KEYS.studioImages,
                      studioImages,
                      "Studio Visuals"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-1.5 font-semibold text-[#05050A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Images
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#05050A] p-4">
                <p className="font-semibold text-[#F4F6FB]">Home Architecture Showcase Image</p>
                <div className="flex gap-2">
                  <input
                    value={studioImages.capabilityArchUrl}
                    onChange={(e) =>
                      setStudioImages({ ...studioImages, capabilityArchUrl: e.target.value })
                    }
                    className="flex-1 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 font-mono text-[#00D4FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget("studioArch")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Pick
                  </button>
                </div>
                {safeAssetOrHttpUrl(studioImages.capabilityArchUrl) && (
                  <img
                    src={safeAssetOrHttpUrl(studioImages.capabilityArchUrl)!}
                    alt="Architecture preview"
                    className="h-28 w-full rounded-lg border border-white/10 object-cover"
                  />
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#05050A] p-4">
                <p className="font-semibold text-[#F4F6FB]">Founder / Studio Workspace Photo (Home &amp; About)</p>
                <div className="flex gap-2">
                  <input
                    value={studioImages.founderWorkspaceUrl}
                    onChange={(e) =>
                      setStudioImages({ ...studioImages, founderWorkspaceUrl: e.target.value })
                    }
                    className="flex-1 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 font-mono text-[#00D4FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget("studioWorkspace")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Pick
                  </button>
                </div>
                {safeAssetOrHttpUrl(studioImages.founderWorkspaceUrl) && (
                  <img
                    src={safeAssetOrHttpUrl(studioImages.founderWorkspaceUrl)!}
                    alt="Workspace preview"
                    className="h-28 w-full rounded-lg border border-white/10 object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 3. Services Technology Stack Matrix */}
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  Services Technology Stack Matrix
                </h3>
                <p className="text-[#98A0B8]">
                  Manage every capability stack row shown at the bottom of the public Services page.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTechStackRows((prev) => [
                      ...prev,
                      { areaEn: "New Layer", areaHi: "नया स्तर", tools: "Technology · Tools" },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void resetStructuredSetting(
                      STRUCTURED_SETTING_KEYS.servicesTechStack,
                      "Tech Stack Matrix"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void saveStructuredSetting(
                      STRUCTURED_SETTING_KEYS.servicesTechStack,
                      techStackRows,
                      "Tech Stack Matrix"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-1.5 font-semibold text-[#05050A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Stack
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {techStackRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-xl border border-white/10 bg-[#05050A] p-3 md:grid-cols-12 md:items-center"
                >
                  <input
                    value={row.areaEn}
                    onChange={(e) => {
                      const next = [...techStackRows];
                      next[idx] = { ...row, areaEn: e.target.value };
                      setTechStackRows(next);
                    }}
                    placeholder="Area (EN)"
                    className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#F4F6FB] md:col-span-3"
                  />
                  <input
                    value={row.areaHi}
                    onChange={(e) => {
                      const next = [...techStackRows];
                      next[idx] = { ...row, areaHi: e.target.value };
                      setTechStackRows(next);
                    }}
                    placeholder="Area (HI)"
                    className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#F4F6FB] md:col-span-3"
                  />
                  <input
                    value={row.tools}
                    onChange={(e) => {
                      const next = [...techStackRows];
                      next[idx] = { ...row, tools: e.target.value };
                      setTechStackRows(next);
                    }}
                    placeholder="Tools & Stack"
                    className="rounded-lg border border-white/15 bg-[#0C0E18] px-2.5 py-1.5 text-[#00D4FF] md:col-span-5"
                  />
                  <div className="flex justify-end md:col-span-1">
                    <button
                      type="button"
                      disabled={techStackRows.length <= 1}
                      onClick={() =>
                        setTechStackRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="cursor-pointer rounded p-1.5 text-rose-400 hover:bg-rose-500/10 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Contact Form Labels & Map Heading */}
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  Contact Form Labels &amp; Office Map Copy
                </h3>
                <p className="text-[#98A0B8]">
                  Customize every field label, brief placeholder, submit CTA button, and map heading on the Contact page.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void resetStructuredSetting(
                      STRUCTURED_SETTING_KEYS.contactFormLabels,
                      "Contact Form Labels"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void saveStructuredSetting(
                      STRUCTURED_SETTING_KEYS.contactFormLabels,
                      contactLabels,
                      "Contact Form Labels"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-1.5 font-semibold text-[#05050A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Contact Labels
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  ["nameLabelEn", "Name Label (EN)"],
                  ["nameLabelHi", "Name Label (HI)"],
                  ["emailLabelEn", "Email Label (EN)"],
                  ["emailLabelHi", "Email Label (HI)"],
                  ["phoneLabelEn", "Phone Label (EN)"],
                  ["phoneLabelHi", "Phone Label (HI)"],
                  ["companyLabelEn", "Company Label (EN)"],
                  ["companyLabelHi", "Company Label (HI)"],
                  ["serviceLabelEn", "Service Label (EN)"],
                  ["serviceLabelHi", "Service Label (HI)"],
                  ["budgetLabelEn", "Budget Label (EN)"],
                  ["budgetLabelHi", "Budget Label (HI)"],
                  ["briefLabelEn", "Project Brief Label (EN)"],
                  ["briefLabelHi", "Project Brief Label (HI)"],
                  ["briefPlaceholderEn", "Brief Placeholder (EN)"],
                  ["briefPlaceholderHi", "Brief Placeholder (HI)"],
                  ["submitLabelEn", "Submit Button (EN)"],
                  ["submitLabelHi", "Submit Button (HI)"],
                  ["mapEyebrowEn", "Map Eyebrow (EN)"],
                  ["mapEyebrowHi", "Map Eyebrow (HI)"],
                  ["mapHeadingEn", "Map Heading (EN)"],
                  ["mapHeadingHi", "Map Heading (HI)"],
                ] as Array<[keyof ContactFormLabels, string]>
              ).map(([fieldKey, label]) => (
                <label key={fieldKey} className="block space-y-1">
                  <span className="text-[#98A0B8]">{label}</span>
                  <input
                    value={contactLabels[fieldKey]}
                    onChange={(e) =>
                      setContactLabels({ ...contactLabels, [fieldKey]: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 5. Pricing Estimator Formula Rates */}
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  Pricing Estimator Formula Rates (INR ₹)
                </h3>
                <p className="text-[#98A0B8]">
                  Tune the live interactive INR quote calculator rates shown on the Pricing page.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void resetStructuredSetting(
                      STRUCTURED_SETTING_KEYS.pricingEstimatorRates,
                      "Pricing Estimator Rates"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void saveStructuredSetting(
                      STRUCTURED_SETTING_KEYS.pricingEstimatorRates,
                      estimatorRates,
                      "Pricing Estimator Rates"
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-1.5 font-semibold text-[#05050A]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Formula Rates
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["siteBaseInr", "Business Website Base (₹)", 0],
                  ["cmsBaseInr", "CMS Website Base (₹)", 0],
                  ["portalBaseInr", "Full-Stack Portal Base (₹)", 0],
                  ["includedPages", "Included Pages Count", 1],
                  ["extraPageInr", "Extra Page Rate (₹)", 0],
                  ["bilingualAddonInr", "EN + HI Add-on (₹)", 0],
                  ["aiBotAddonInr", "AI FAQ Bot Add-on (₹)", 0],
                  ["billingAddonInr", "Invoice + UPI Add-on (₹)", 0],
                ] as Array<[keyof PricingEstimatorRates, string, number]>
              ).map(([rateKey, label, minVal]) => (
                <label key={rateKey} className="block space-y-1">
                  <span className="text-[#98A0B8]">{label}</span>
                  <input
                    type="number"
                    min={minVal}
                    value={estimatorRates[rateKey]}
                    onChange={(e) =>
                      setEstimatorRates({
                        ...estimatorRates,
                        [rateKey]: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#00D4FF]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {pickerTarget && (
        <MediaPickerModal
          token={token}
          acceptMedia={pickerTarget === "blogVideo" ? "video" : "image"}
          defaultTag={
            pickerTarget === "testAvatar"
              ? "testimonials"
              : pickerTarget === "blogVideo"
                ? "video"
                : pickerTarget === "blogCover"
                  ? "blog"
                  : "section"
          }
          onSelect={(url) => {
            if (pickerTarget === "testAvatar") {
              setTestForm((p) => ({ ...p, avatarUrl: url }));
            } else if (pickerTarget === "blogCover") {
              setBlogForm((p) => ({ ...p, coverImageUrl: url }));
            } else if (pickerTarget === "blogVideo") {
              setBlogForm((p) => ({ ...p, videoUrl: url }));
            } else if (pickerTarget === "studioArch") {
              setStudioImages((p) => ({ ...p, capabilityArchUrl: url }));
            } else if (pickerTarget === "studioWorkspace") {
              setStudioImages((p) => ({ ...p, founderWorkspaceUrl: url }));
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {deleteTestTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Testimonial?"
          message={`Remove the testimonial by "${deleteTestTarget.name}"?`}
          onConfirm={() => void confirmDeleteTestimonial()}
          onCancel={() => setDeleteTestTarget(null)}
        />
      )}
      {deleteBlogTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Blog Post?"
          message={`Permanently delete "${deleteBlogTarget.titleEn}"?`}
          onConfirm={() => void confirmDeleteBlog()}
          onCancel={() => setDeleteBlogTarget(null)}
        />
      )}
      {deleteFaqTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete FAQ Entry?"
          message={`Remove "${deleteFaqTarget.questionEn}" from both the Homepage FAQ and the AI Assistant Knowledge Base?`}
          onConfirm={() => void confirmDeleteFaq()}
          onCancel={() => setDeleteFaqTarget(null)}
        />
      )}
    </div>
  );
}
