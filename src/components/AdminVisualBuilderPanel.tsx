import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Monitor,
  Plus,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  Video,
  X,
} from "lucide-react";
import type {
  CmsDraftStatus,
  CmsPage,
  CmsSection,
  CmsSectionLayoutVariant,
  Language,
} from "../types";
import { pick, safeAssetOrHttpUrl } from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";
import { MediaPickerModal } from "./MediaPickerModal";
import { RichTextEditor } from "./RichTextEditor";
import { SectionMediaBlock, hasSectionMedia } from "./SectionMediaBlock";

interface AdminVisualBuilderPanelProps {
  lang: Language;
  token: string;
  sections: CmsSection[];
  draftSections: CmsSection[] | null;
  pages: CmsPage[];
  draftStatus: CmsDraftStatus;
  canRedo: boolean;
  onRefresh: () => void;
  onPreviewDraft?: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

const LAYOUT_VARIANTS: Array<{ id: CmsSectionLayoutVariant; label: string }> = [
  { id: "default", label: "Standard" },
  { id: "centered", label: "Centered" },
  { id: "split-left", label: "Media Left" },
  { id: "split-right", label: "Media Right" },
  { id: "banner", label: "Top Banner" },
  { id: "card", label: "Card Box" },
];

type ViewportMode = "desktop" | "tablet" | "mobile";
type EditFocus = "all" | "text" | "media" | "button" | "style";

export function AdminVisualBuilderPanel({
  lang,
  token,
  sections,
  draftSections,
  pages,
  draftStatus,
  canRedo,
  onRefresh,
  onPreviewDraft,
  onMessage,
}: AdminVisualBuilderPanelProps) {
  const [sourceMode, setSourceMode] = useState<"live" | "draft">(
    draftStatus.hasUnpublishedChanges && draftSections ? "draft" : "live"
  );
  const [pageFilter, setPageFilter] = useState("home");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editFocus, setEditFocus] = useState<EditFocus>("all");
  const [formState, setFormState] = useState<CmsSection | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsSection | null>(null);
  const [pickerTarget, setPickerTarget] = useState<"imageUrl" | "bannerUrl" | "videoUrl" | null>(
    null
  );

  const activeList = useMemo(() => {
    const base = sourceMode === "draft" && draftSections ? draftSections : sections;
    return [...base].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [sourceMode, draftSections, sections]);

  const pageOptions = useMemo(() => {
    const base: Array<{ slug: string; label: string }> = [
      { slug: "home", label: "Home" },
      { slug: "services", label: "Services" },
      { slug: "portfolio", label: "Portfolio" },
      { slug: "pricing", label: "Pricing" },
      { slug: "about", label: "About" },
      { slug: "contact", label: "Contact" },
      { slug: "blog", label: "Blog" },
    ];
    const seen = new Set(base.map((p) => p.slug));
    for (const p of pages) {
      if (!p.isSystemPage && !seen.has(p.slug)) {
        seen.add(p.slug);
        base.push({ slug: p.slug, label: `${p.titleEn} (Custom)` });
      }
    }
    for (const s of activeList) {
      if (s.page && !seen.has(s.page)) {
        seen.add(s.page);
        base.push({ slug: s.page, label: s.page });
      }
    }
    return base;
  }, [pages, activeList]);

  const pageSections = useMemo(
    () => activeList.filter((s) => s.page === pageFilter),
    [activeList, pageFilter]
  );

  function selectSection(sec: CmsSection, focus: EditFocus = "all") {
    setSelectedId(sec.id);
    setEditFocus(focus);
    setFormState({
      ...sec,
      imageUrl: sec.imageUrl || "",
      bannerUrl: sec.bannerUrl || "",
      videoUrl: sec.videoUrl || "",
      ctaUrl: sec.ctaUrl || "",
      bgAccent: sec.bgAccent || "",
      bgColor: sec.bgColor || "",
      layoutVariant: sec.layoutVariant || "default",
      padding: sec.padding || "normal",
      borderStyle: sec.borderStyle || "default",
      animation: sec.animation || "none",
    });
  }

  async function saveSection(mode: "live" | "draft") {
    if (!formState) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sections/${formState.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode,
          page: formState.page,
          sortOrder: formState.sortOrder,
          isVisible: formState.isVisible,
          titleEn: formState.titleEn,
          titleHi: formState.titleHi,
          subtitleEn: formState.subtitleEn,
          subtitleHi: formState.subtitleHi,
          bodyEn: formState.bodyEn,
          bodyHi: formState.bodyHi,
          ctaLabelEn: formState.ctaLabelEn,
          ctaLabelHi: formState.ctaLabelHi,
          ctaUrl: formState.ctaUrl || "",
          imageUrl: formState.imageUrl || "",
          bannerUrl: formState.bannerUrl || "",
          videoUrl: formState.videoUrl || "",
          layoutVariant: formState.layoutVariant || "default",
          bgAccent: formState.bgAccent || "",
          bgColor: formState.bgColor || "",
          padding: formState.padding || "normal",
          borderStyle: formState.borderStyle || "default",
          animation: formState.animation || "none",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Failed to save section.", true);
        return;
      }
      if (mode === "draft") {
        setSourceMode("draft");
        onMessage("Saved section changes to working Draft.");
      } else {
        onMessage(`Section "${formState.titleEn || formState.key}" saved Live.`);
      }
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function addSection() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sections", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: sourceMode,
          page: pageFilter,
          titleEn: "New Visual Section",
          titleHi: "नया सेक्शन",
          subtitleEn: "Editable Block",
          subtitleHi: "संपादन योग्य ब्लॉक",
          bodyEn: "Click any heading, paragraph, media block, or button inside this canvas to customize it visually without code.",
          bodyHi: "बिना कोडिंग के इस सेक्शन को बदलने के लिए क्लिक करें।",
          ctaLabelEn: "Get Started",
          ctaLabelHi: "शुरू करें",
          ctaUrl: "/contact",
          layoutVariant: "card",
          padding: "normal",
          borderStyle: "default",
          animation: "fade-up",
          isVisible: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not add section.", true);
        return;
      }
      if (data.section) selectSection(data.section, "text");
      onMessage(`Added new section to "${pageFilter}".`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function duplicateSection(sec: CmsSection) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sections/${sec.id}/duplicate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: sourceMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not duplicate section.", true);
        return;
      }
      if (data.section) selectSection(data.section, "all");
      onMessage(`Duplicated "${sec.titleEn || sec.key}".`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleVisibility(sec: CmsSection) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sections/${sec.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: sourceMode,
          page: sec.page,
          sortOrder: sec.sortOrder,
          isVisible: !sec.isVisible,
          titleEn: sec.titleEn,
          titleHi: sec.titleHi,
          subtitleEn: sec.subtitleEn,
          subtitleHi: sec.subtitleHi,
          bodyEn: sec.bodyEn,
          bodyHi: sec.bodyHi,
          ctaLabelEn: sec.ctaLabelEn,
          ctaLabelHi: sec.ctaLabelHi,
          ctaUrl: sec.ctaUrl || "",
          imageUrl: sec.imageUrl || "",
          bannerUrl: sec.bannerUrl || "",
          videoUrl: sec.videoUrl || "",
          layoutVariant: sec.layoutVariant || "default",
          bgAccent: sec.bgAccent || "",
          bgColor: sec.bgColor || "",
          padding: sec.padding || "normal",
          borderStyle: sec.borderStyle || "default",
          animation: sec.animation || "none",
        }),
      });
      if (res.ok) {
        if (formState?.id === sec.id) {
          setFormState({ ...formState, isVisible: !sec.isVisible });
        }
        onMessage(`${sec.titleEn || sec.key} is now ${!sec.isVisible ? "Visible" : "Hidden"}.`);
        onRefresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function reorderList(nextPageIds: string[]) {
    // Keep other pages' section order intact while applying the new page order
    const otherIds = activeList.filter((s) => s.page !== pageFilter).map((s) => s.id);
    const orderedIds = [...nextPageIds, ...otherIds];
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sections/reorder", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mode: sourceMode, orderedIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not reorder sections.", true);
        return;
      }
      onMessage("Section order updated.");
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  function moveSection(id: string, delta: -1 | 1) {
    const ids = pageSections.map((s) => s.id);
    const idx = ids.indexOf(id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= ids.length) return;
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    void reorderList(ids);
  }

  function handleDrop(targetId: string) {
    setDragOverId(null);
    if (!dragId || dragId === targetId) {
      setDragId(null);
      return;
    }
    const ids = pageSections.map((s) => s.id);
    const fromIdx = ids.indexOf(dragId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDragId(null);
      return;
    }
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    setDragId(null);
    void reorderList(ids);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sections/${target.id}?mode=${sourceMode}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onMessage(data.error || "Could not delete section.", true);
        return;
      }
      if (selectedId === target.id) {
        setSelectedId(null);
        setFormState(null);
      }
      onMessage(`Deleted section "${target.titleEn || target.key}".`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/undo", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(`Undid last change (restored "${data.restoredLabel}").`);
        onRefresh();
      } else {
        onMessage(data.error || "Nothing to undo.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRedo() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/redo", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage("Redid previous CMS change.");
        onRefresh();
      } else {
        onMessage(data.error || "Nothing to redo.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishLive() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: "Published from Visual Builder" }),
      });
      const data = await res.json();
      if (res.ok) {
        const backupFilename = data.prePublishBackup?.filename || data.backup?.filename;
        setSourceMode("live");
        onMessage(
          backupFilename
            ? `Published live! Automatic backup saved: ${backupFilename}`
            : "Published draft changes live!"
        );
        onRefresh();
      } else {
        onMessage(data.error || "Publish failed.", true);
      }
    } finally {
      setBusy(false);
    }
  }

  const canvasWidthClass =
    viewport === "mobile"
      ? "mx-auto max-w-[390px]"
      : viewport === "tablet"
        ? "mx-auto max-w-[768px]"
        : "w-full";

  return (
    <div className="space-y-5">
      {/* Builder Toolbar */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F4F6FB]">
              <Layers className="h-5 w-5 text-[#00D4FF]" />
              {pick(lang, "Visual Website Builder", "विज़ुअल वेबसाइट बिल्डर")}
            </h2>
            <p className="text-xs text-[#98A0B8]">
              {pick(
                lang,
                "Drag sections to reorder, click any text/media/button to edit inline, preview Desktop/Tablet/Mobile, and publish safely with auto-backup.",
                "सेक्शन ड्रैग करके क्रम बदलें, टेक्स्ट/इमेज/बटन पर क्लिक कर संपादित करें और ऑटो-बैकअप के साथ लाइव पब्लिश करें।"
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleUndo()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
              title="Undo last live CMS change"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              disabled={busy || !canRedo}
              onClick={() => void handleRedo()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
              title="Redo undone CMS change"
            >
              <Redo2 className="h-3.5 w-3.5" />
              Redo
            </button>
            {onPreviewDraft && (
              <button
                type="button"
                onClick={onPreviewDraft}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Site
              </button>
            )}
            <button
              type="button"
              disabled={busy || !draftStatus.hasUnpublishedChanges}
              onClick={() => void handlePublishLive()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#05050A] hover:opacity-90 disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Publish Live
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pageFilter}
              onChange={(e) => {
                setPageFilter(e.target.value);
                setSelectedId(null);
                setFormState(null);
              }}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs font-medium text-[#F4F6FB]"
            >
              {pageOptions.map((opt) => (
                <option key={opt.slug} value={opt.slug}>
                  Page: {opt.label}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-white/15 bg-[#05050A] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setSourceMode("live")}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                  sourceMode === "live"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setSourceMode("draft")}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                  sourceMode === "draft"
                    ? "bg-amber-400 text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Draft{draftStatus.hasUnpublishedChanges ? " *" : ""}
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-white/15 bg-[#05050A] p-0.5">
              {(
                [
                  ["desktop", Monitor, "Desktop"],
                  ["tablet", Tablet, "Tablet"],
                  ["mobile", Smartphone, "Mobile"],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewport(mode)}
                  title={`${label} preview`}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    viewport === mode
                      ? "bg-white/15 text-[#00D4FF]"
                      : "text-[#98A0B8] hover:text-[#F4F6FB]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void addSection()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-1.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Section
          </button>
        </div>
      </div>

      {/* Two-Column Canvas + Inspector */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Live Interactive Canvas */}
        <div className={formState ? "xl:col-span-8" : "xl:col-span-12"}>
          <div className="rounded-2xl border border-white/10 bg-[#05050A] p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between text-[11px] text-[#98A0B8]">
              <span>
                Canvas: <strong className="text-[#F4F6FB]">{pageFilter}</strong> ·{" "}
                {viewport === "desktop" ? "100% Desktop" : viewport === "tablet" ? "768px Tablet" : "390px Mobile"} ·{" "}
                {pageSections.length} section(s)
              </span>
              <span>Drag handle to reorder · Click element to edit</span>
            </div>

            <div className={`${canvasWidthClass} space-y-4 transition-all duration-200`}>
              {pageSections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#0C0E18]/50 p-12 text-center space-y-3">
                  <p className="text-sm text-[#98A0B8]">
                    No sections assigned to <strong className="text-[#F4F6FB]">{pageFilter}</strong> yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => void addSection()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add First Section
                  </button>
                </div>
              ) : (
                pageSections.map((sec, idx) => {
                  const preview = formState?.id === sec.id ? formState : sec;
                  const isSelected = selectedId === sec.id;
                  const isDragOver = dragOverId === sec.id && dragId !== sec.id;
                  const safeAccent =
                    preview.bgAccent && /^#[0-9a-fA-F]{6}$/.test(preview.bgAccent)
                      ? preview.bgAccent
                      : "#00D4FF";
                  const safeBg =
                    preview.bgColor && /^#[0-9a-fA-F]{6}$/.test(preview.bgColor)
                      ? preview.bgColor
                      : undefined;
                  const padClass =
                    preview.padding === "compact"
                      ? "p-4"
                      : preview.padding === "spacious"
                        ? "p-8 sm:p-10"
                        : "p-6";
                  const borderClass =
                    preview.borderStyle === "none"
                      ? "border-transparent"
                      : preview.borderStyle === "glow"
                        ? "border-[#00D4FF]/60 shadow-[0_0_24px_-8px_rgba(0,212,255,0.45)]"
                        : "border-white/10";
                  const title = pick(lang, preview.titleEn, preview.titleHi) || "(Untitled Section)";
                  const subtitle = pick(lang, preview.subtitleEn, preview.subtitleHi);
                  const body = pick(lang, preview.bodyEn, preview.bodyHi);
                  const cta = pick(lang, preview.ctaLabelEn, preview.ctaLabelHi);

                  return (
                    <div
                      key={sec.id}
                      draggable
                      onDragStart={() => setDragId(sec.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setDragOverId(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverId(sec.id);
                      }}
                      onDrop={() => handleDrop(sec.id)}
                      className={`group relative rounded-2xl border transition-all ${
                        isSelected
                          ? "border-[#00D4FF] ring-2 ring-[#00D4FF]/25"
                          : isDragOver
                            ? "border-amber-400 ring-2 ring-amber-400/30"
                            : borderClass
                      } ${!preview.isVisible ? "opacity-50" : ""}`}
                      style={{
                        backgroundColor: safeBg || "#0C0E18",
                        borderColor:
                          !isSelected && !isDragOver && preview.borderStyle === "glow"
                            ? `${safeAccent}99`
                            : undefined,
                      }}
                    >
                      {/* Section Quick Controls Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#05050A]/75 px-3 py-2 text-[11px] rounded-t-2xl">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="inline-flex cursor-grab items-center text-[#98A0B8] hover:text-[#00D4FF] active:cursor-grabbing"
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                          <span className="font-mono text-[#00D4FF]">#{sec.sectionNumber}</span>
                          <span className="truncate font-medium text-[#F4F6FB]">{sec.key}</span>
                          {!preview.isVisible && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                              Hidden
                            </span>
                          )}
                          {preview.isCustom && (
                            <span className="rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-[#C4B5FD]">
                              Custom
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0 || busy}
                            onClick={() => moveSection(sec.id, -1)}
                            className="cursor-pointer rounded p-1 text-[#98A0B8] hover:bg-white/10 hover:text-[#F4F6FB] disabled:opacity-30"
                            title="Move Up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pageSections.length - 1 || busy}
                            onClick={() => moveSection(sec.id, 1)}
                            className="cursor-pointer rounded p-1 text-[#98A0B8] hover:bg-white/10 hover:text-[#F4F6FB] disabled:opacity-30"
                            title="Move Down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleVisibility(sec)}
                            className="cursor-pointer rounded p-1 text-[#98A0B8] hover:bg-white/10 hover:text-[#F4F6FB]"
                            title={preview.isVisible ? "Hide Section" : "Show Section"}
                          >
                            {preview.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void duplicateSection(sec)}
                            className="cursor-pointer rounded p-1 text-[#98A0B8] hover:bg-white/10 hover:text-[#00D4FF]"
                            title="Duplicate Section"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => selectSection(sec, "all")}
                            className="cursor-pointer rounded border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#00D4FF]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(sec)}
                            className="cursor-pointer rounded p-1 text-rose-400 hover:bg-rose-500/15"
                            title="Delete Section"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Click-to-Edit Visual Body */}
                      <div
                        className={`${padClass} space-y-4 ${
                          preview.layoutVariant === "centered" ? "text-center" : ""
                        }`}
                        onClick={() => selectSection(sec, "all")}
                      >
                        <div
                          className={`grid gap-5 ${
                            hasSectionMedia(preview) &&
                            (preview.layoutVariant === "split-left" ||
                              preview.layoutVariant === "split-right") &&
                            viewport !== "mobile"
                              ? "md:grid-cols-2 md:items-center"
                              : ""
                          }`}
                        >
                          {hasSectionMedia(preview) &&
                            (preview.layoutVariant === "split-left" ||
                              preview.layoutVariant === "banner") && (
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectSection(sec, "media");
                                }}
                                className="cursor-pointer rounded-xl ring-1 ring-transparent transition hover:ring-[#00D4FF]/60"
                                title="Click to edit media"
                              >
                                <SectionMediaBlock
                                  bannerUrl={preview.bannerUrl}
                                  imageUrl={preview.imageUrl}
                                  videoUrl={preview.videoUrl}
                                  alt={title}
                                  compact
                                />
                              </div>
                            )}

                          <div className="space-y-2">
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                selectSection(sec, "text");
                              }}
                              className="cursor-pointer rounded-lg p-1.5 -m-1.5 transition hover:bg-white/5 hover:ring-1 hover:ring-[#00D4FF]/40"
                              title="Click to edit text"
                            >
                              {subtitle && (
                                <p className="text-xs font-medium" style={{ color: safeAccent }}>
                                  {subtitle}
                                </p>
                              )}
                              <h3 className="font-display mt-1 text-xl font-bold text-[#F4F6FB]">
                                {title}
                              </h3>
                              {body && (
                                <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[#98A0B8]">
                                  {body}
                                </p>
                              )}
                            </div>

                            {cta && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    selectSection(sec, "button");
                                  }}
                                  className="cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold text-[#05050A] ring-2 ring-transparent transition hover:ring-white/60"
                                  style={{ backgroundColor: safeAccent }}
                                  title="Click to edit button label & link"
                                >
                                  {cta}
                                </button>
                              </div>
                            )}
                          </div>

                          {hasSectionMedia(preview) &&
                            preview.layoutVariant !== "split-left" &&
                            preview.layoutVariant !== "banner" && (
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  selectSection(sec, "media");
                                }}
                                className="cursor-pointer rounded-xl ring-1 ring-transparent transition hover:ring-[#00D4FF]/60"
                                title="Click to edit media"
                              >
                                <SectionMediaBlock
                                  bannerUrl={preview.bannerUrl}
                                  imageUrl={preview.imageUrl}
                                  videoUrl={preview.videoUrl}
                                  alt={title}
                                  compact
                                />
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Inspector Drawer */}
        {formState && (
          <div className="xl:col-span-4">
            <div className="sticky top-20 max-h-[82vh] overflow-y-auto rounded-2xl border border-[#00D4FF]/40 bg-[#0C0E18] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#00D4FF]">
                    Editing #{formState.sectionNumber} · {formState.key}
                  </p>
                  <h3 className="font-display text-sm font-bold text-[#F4F6FB] truncate">
                    {formState.titleEn || "Section Inspector"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setFormState(null);
                  }}
                  className="cursor-pointer rounded-lg p-1 text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Focus Pills */}
              <div className="flex flex-wrap gap-1 border-b border-white/10 pb-3">
                {(
                  [
                    ["all", "All"],
                    ["text", "Text"],
                    ["media", "Media"],
                    ["button", "Button"],
                    ["style", "Style"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setEditFocus(id)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      editFocus === id
                        ? "bg-[#00D4FF]/20 text-[#00D4FF]"
                        : "bg-white/5 text-[#98A0B8] hover:text-[#F4F6FB]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Text Controls */}
              {(editFocus === "all" || editFocus === "text") && (
                <div className="space-y-3 text-xs">
                  <label className="block space-y-1">
                    <span className="text-[#98A0B8]">Title (EN)</span>
                    <input
                      value={formState.titleEn}
                      onChange={(e) => setFormState({ ...formState, titleEn: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#98A0B8]">Title (HI)</span>
                    <input
                      value={formState.titleHi}
                      onChange={(e) => setFormState({ ...formState, titleHi: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#98A0B8]">Subtitle / Eyebrow (EN)</span>
                    <input
                      value={formState.subtitleEn}
                      onChange={(e) => setFormState({ ...formState, subtitleEn: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[#98A0B8]">Subtitle / Eyebrow (HI)</span>
                    <input
                      value={formState.subtitleHi}
                      onChange={(e) => setFormState({ ...formState, subtitleHi: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                    />
                  </label>
                  <RichTextEditor
                    label="Body Copy (EN)"
                    rows={4}
                    value={formState.bodyEn}
                    onChange={(next) => setFormState({ ...formState, bodyEn: next })}
                  />
                  <RichTextEditor
                    label="Body Copy (HI)"
                    rows={4}
                    value={formState.bodyHi}
                    onChange={(next) => setFormState({ ...formState, bodyHi: next })}
                  />
                </div>
              )}

              {/* Media Controls */}
              {(editFocus === "all" || editFocus === "media") && (
                <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
                  <p className="font-semibold text-[#00D4FF]">Images, Banners &amp; Video</p>
                  {(
                    [
                      ["bannerUrl", "Banner Image URL", ImageIcon],
                      ["imageUrl", "Section Image URL", ImageIcon],
                      ["videoUrl", "Video URL (MP4/YouTube/Vimeo)", Video],
                    ] as const
                  ).map(([field, label, Icon]) => {
                    const current = formState[field] || "";
                    return (
                      <div key={field} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[#98A0B8]">{label}</span>
                          {current && (
                            <button
                              type="button"
                              onClick={() => setFormState({ ...formState, [field]: "" })}
                              className="cursor-pointer text-[10px] text-rose-300 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            value={current}
                            onChange={(e) =>
                              setFormState({ ...formState, [field]: e.target.value })
                            }
                            placeholder={field === "videoUrl" ? "/uploads/... or https://youtube.com/..." : "/uploads/..."}
                            className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                          />
                          <button
                            type="button"
                            onClick={() => setPickerTarget(field)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#00D4FF]"
                          >
                            <Icon className="h-3 w-3" />
                            Pick
                          </button>
                        </div>
                        {field !== "videoUrl" && current && safeAssetOrHttpUrl(current) && (
                          <img
                            src={safeAssetOrHttpUrl(current)!}
                            alt={label}
                            className="h-20 w-full rounded-lg border border-white/10 object-cover"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Button / CTA Controls */}
              {(editFocus === "all" || editFocus === "button") && (
                <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
                  <p className="font-semibold text-[#00D4FF]">Button &amp; Link</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Label (EN)</span>
                      <input
                        value={formState.ctaLabelEn}
                        onChange={(e) => setFormState({ ...formState, ctaLabelEn: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Label (HI)</span>
                      <input
                        value={formState.ctaLabelHi}
                        onChange={(e) => setFormState({ ...formState, ctaLabelHi: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[#98A0B8]">Button Link (/contact, /pricing, or https://...)</span>
                    <input
                      value={formState.ctaUrl || ""}
                      onChange={(e) => setFormState({ ...formState, ctaUrl: e.target.value })}
                      placeholder="/contact"
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 font-mono text-[#00D4FF]"
                    />
                  </label>
                </div>
              )}

              {/* Style & Layout Controls */}
              {(editFocus === "all" || editFocus === "style") && (
                <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
                  <p className="font-semibold text-[#00D4FF]">Layout, Colors, Spacing &amp; Motion</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Layout</span>
                      <select
                        value={formState.layoutVariant || "default"}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            layoutVariant: e.target.value as CmsSectionLayoutVariant,
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      >
                        {LAYOUT_VARIANTS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Assign Page</span>
                      <select
                        value={formState.page}
                        onChange={(e) => setFormState({ ...formState, page: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      >
                        {pageOptions.map((opt) => (
                          <option key={opt.slug} value={opt.slug}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Padding</span>
                      <select
                        value={formState.padding || "normal"}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            padding: e.target.value as CmsSection["padding"],
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      >
                        <option value="compact">Compact</option>
                        <option value="normal">Normal</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Border</span>
                      <select
                        value={formState.borderStyle || "default"}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            borderStyle: e.target.value as CmsSection["borderStyle"],
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      >
                        <option value="default">Default</option>
                        <option value="glow">Accent Glow</option>
                        <option value="none">Borderless</option>
                      </select>
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-[#98A0B8]">Entrance Animation</span>
                      <select
                        value={formState.animation || "none"}
                        onChange={(e) =>
                          setFormState({
                            ...formState,
                            animation: e.target.value as CmsSection["animation"],
                          })
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-[#F4F6FB]"
                      >
                        <option value="none">None</option>
                        <option value="fade-up">Fade Up</option>
                        <option value="zoom-in">Zoom In</option>
                        <option value="slide-left">Slide Left</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Accent Hex</span>
                      <div className="flex gap-1.5">
                        <input
                          type="color"
                          value={
                            formState.bgAccent && /^#[0-9a-fA-F]{6}$/.test(formState.bgAccent)
                              ? formState.bgAccent
                              : "#00D4FF"
                          }
                          onChange={(e) => setFormState({ ...formState, bgAccent: e.target.value })}
                          className="h-8 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                        />
                        <input
                          value={formState.bgAccent || ""}
                          onChange={(e) => setFormState({ ...formState, bgAccent: e.target.value })}
                          placeholder="#00D4FF"
                          className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#05050A] px-2 font-mono text-[11px] text-[#F4F6FB]"
                        />
                      </div>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[#98A0B8]">Background Hex</span>
                      <div className="flex gap-1.5">
                        <input
                          type="color"
                          value={
                            formState.bgColor && /^#[0-9a-fA-F]{6}$/.test(formState.bgColor)
                              ? formState.bgColor
                              : "#0C0E18"
                          }
                          onChange={(e) => setFormState({ ...formState, bgColor: e.target.value })}
                          className="h-8 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                        />
                        <input
                          value={formState.bgColor || ""}
                          onChange={(e) => setFormState({ ...formState, bgColor: e.target.value })}
                          placeholder="#0C0E18"
                          className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#05050A] px-2 font-mono text-[11px] text-[#F4F6FB]"
                        />
                      </div>
                    </label>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                    <input
                      type="checkbox"
                      checked={formState.isVisible}
                      onChange={(e) => setFormState({ ...formState, isVisible: e.target.checked })}
                      className="accent-[#00D4FF]"
                    />
                    Visible on public website
                  </label>
                </div>
              )}

              {/* Save Actions */}
              <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveSection("draft")}
                  className="flex-1 cursor-pointer rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveSection("live")}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#00D4FF] px-3 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Live
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {pickerTarget && formState && (
        <MediaPickerModal
          token={token}
          acceptMedia={pickerTarget === "videoUrl" ? "video" : "image"}
          defaultTag={
            pickerTarget === "bannerUrl"
              ? "banner"
              : pickerTarget === "videoUrl"
                ? "video"
                : "section"
          }
          title={
            pickerTarget === "videoUrl"
              ? "Select or Upload Video (MP4 / WebM / OGG)"
              : pickerTarget === "bannerUrl"
                ? "Select or Upload Banner Image"
                : "Select or Upload Section Image"
          }
          onSelect={(url) => {
            setFormState((prev) => (prev ? { ...prev, [pickerTarget]: url } : prev));
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Section?"
          message={`Remove "${deleteTarget.titleEn || deleteTarget.key}" from page "${deleteTarget.page}"? A revision snapshot will be created before live deletion so you can undo if needed.`}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
