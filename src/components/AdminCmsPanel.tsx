import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  BillingCycle,
  CmsDraftStatus,
  CmsPage,
  CmsSection,
  CmsSectionLayoutVariant,
  CompletedPaymentStatus,
  CompletedProjectCategory,
  CompletedProjectStatus,
  Language,
  PortfolioDemoType,
  PortfolioItem,
  PricingPlan,
  ProjectDeliverableFile,
  ServiceItem,
  SiteSetting,
} from "../types";
import {
  formatDate,
  formatINR,
  isSettingEnabled,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
  safeWhatsAppHref,
} from "../lib/format";
import { DEMO_COVER_IMAGES, DEMO_KEYS_BY_TYPE } from "../demos/demoRegistry";
import { ConfirmDialog } from "./ConfirmDialog";
import { MediaPickerModal } from "./MediaPickerModal";
import { RichTextEditor } from "./RichTextEditor";
import { formatBytes, getSafeVideoEmbed } from "../lib/theme";
import { STRUCTURED_SETTING_KEYS } from "../lib/siteBlocks";

interface AdminCmsPanelProps {
  mode: "cms" | "settings" | "whatsapp" | "catalog" | "portfolio";
  lang: Language;
  token: string;
  sections: CmsSection[];
  pages?: CmsPage[];
  draftStatus?: CmsDraftStatus;
  draftSections?: CmsSection[] | null;
  draftServices?: ServiceItem[] | null;
  draftPricingPlans?: PricingPlan[] | null;
  onPreviewDraft?: () => void;
  settings: SiteSetting[];
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  portfolio: PortfolioItem[];
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function AdminCmsPanel({
  mode,
  lang,
  token,
  sections,
  pages = [],
  draftStatus,
  draftSections = null,
  draftServices = null,
  draftPricingPlans = null,
  onPreviewDraft,
  settings,
  services,
  pricingPlans,
  portfolio,
  onRefresh,
  onMessage,
}: AdminCmsPanelProps) {
  const [pageFilter, setPageFilter] = useState("all");
  const [editingSec, setEditingSec] = useState<CmsSection | null>(null);
  const [creatingSec, setCreatingSec] = useState(false);
  const [saveMode, setSaveMode] = useState<"live" | "draft">("live");
  const [catalogMode, setCatalogMode] = useState<"live" | "draft">(
    draftStatus?.hasUnpublishedChanges && (draftServices || draftPricingPlans) ? "draft" : "live"
  );
  const [mediaPickerField, setMediaPickerField] = useState<"imageUrl" | "bannerUrl" | null>(null);
  const [deleteSecTarget, setDeleteSecTarget] = useState<CmsSection | null>(null);
  const [settingDrafts, setSettingDrafts] = useState<Record<string, { en: string; hi: string }>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [qrPreviewFailed, setQrPreviewFailed] = useState(false);

  // Service form (create & edit)
  const [editingSrvId, setEditingSrvId] = useState<string | null>(null);
  const [srvTitleEn, setSrvTitleEn] = useState("");
  const [srvTitleHi, setSrvTitleHi] = useState("");
  const [srvSummaryEn, setSrvSummaryEn] = useState("");
  const [srvSummaryHi, setSrvSummaryHi] = useState("");
  const [srvPrice, setSrvPrice] = useState("15000");
  const [srvTimelineEn, setSrvTimelineEn] = useState("");
  const [srvTimelineHi, setSrvTimelineHi] = useState("");
  const [srvDeliverablesEn, setSrvDeliverablesEn] = useState("");
  const [srvDeliverablesHi, setSrvDeliverablesHi] = useState("");
  const [srvIsFeatured, setSrvIsFeatured] = useState(true);
  const [srvIsActive, setSrvIsActive] = useState(true);

  // Pricing form (create & edit)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planNameEn, setPlanNameEn] = useState("");
  const [planNameHi, setPlanNameHi] = useState("");
  const [planAudienceEn, setPlanAudienceEn] = useState("");
  const [planAudienceHi, setPlanAudienceHi] = useState("");
  const [planPrice, setPlanPrice] = useState("20000");
  const [planIsPlaceholderPrice, setPlanIsPlaceholderPrice] = useState(true);
  const [planBillingCycle, setPlanBillingCycle] = useState<BillingCycle>("ONE_TIME");
  const [planDeliveryEn, setPlanDeliveryEn] = useState("");
  const [planDeliveryHi, setPlanDeliveryHi] = useState("");
  const [planFeaturesEn, setPlanFeaturesEn] = useState("");
  const [planFeaturesHi, setPlanFeaturesHi] = useState("");
  const [planIsPopular, setPlanIsPopular] = useState(false);
  const [planIsActive, setPlanIsActive] = useState(true);

  // Portfolio & Completed Project Upload System (create & edit)
  const [pfFormOpen, setPfFormOpen] = useState(false);
  const [editingPfId, setEditingPfId] = useState<string | null>(null);
  const [pfIsCompletedProject, setPfIsCompletedProject] = useState(true);
  const [pfCustomerName, setPfCustomerName] = useState("");
  const [pfTitleEn, setPfTitleEn] = useState("");
  const [pfTitleHi, setPfTitleHi] = useState("");
  const [pfProjectCategory, setPfProjectCategory] =
    useState<CompletedProjectCategory>("Website");
  const [pfCategory, setPfCategory] = useState("Website");
  const [pfSummaryEn, setPfSummaryEn] = useState("");
  const [pfSummaryHi, setPfSummaryHi] = useState("");
  const [pfStack, setPfStack] = useState("React, TypeScript, Express");
  const [pfUrl, setPfUrl] = useState("");
  const [pfDemoUrl, setPfDemoUrl] = useState("");
  const [pfDemoType, setPfDemoType] = useState<PortfolioDemoType>("EXTERNAL");
  const [pfDemoKey, setPfDemoKey] = useState("");
  const [pfThumbnailUrl, setPfThumbnailUrl] = useState("");
  const [pfScreenshots, setPfScreenshots] = useState<string[]>([]);
  const [pfScreenshotInput, setPfScreenshotInput] = useState("");
  const [pfPriceInr, setPfPriceInr] = useState("");
  const [pfShowPricePublicly, setPfShowPricePublicly] = useState(false);
  const [pfCompletionDate, setPfCompletionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [pfPaymentStatus, setPfPaymentStatus] =
    useState<CompletedPaymentStatus>("PAID");
  const [pfProjectStatus, setPfProjectStatus] =
    useState<CompletedProjectStatus>("PUBLISHED");
  const [pfIsFeatured, setPfIsFeatured] = useState(false);
  const [pfProjectFiles, setPfProjectFiles] = useState<ProjectDeliverableFile[]>([]);
  const [pfUploadingFile, setPfUploadingFile] = useState(false);
  const [pfMediaPickerTarget, setPfMediaPickerTarget] = useState<
    "thumbnail" | "screenshot" | null
  >(null);
  const [pfIsConceptDemo, setPfIsConceptDemo] = useState(false);
  const [pfIsPublished, setPfIsPublished] = useState(true);
  const [pfSearch, setPfSearch] = useState("");
  const [pfTypeFilter, setPfTypeFilter] = useState<
    "ALL" | "COMPLETED" | PortfolioDemoType
  >("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{ endpoint: string; label: string } | null>(null);
  const [seedingDemos, setSeedingDemos] = useState(false);
  const [pfToggleId, setPfToggleId] = useState<string | null>(null);
  const [pfUrlMode, setPfUrlMode] = useState(false);
  const [pfFetchingMeta, setPfFetchingMeta] = useState(false);
  const [pfMetaFetchStatus, setPfMetaFetchStatus] = useState<{
    ok: boolean;
    message: string;
    hostname?: string;
    iframeBlocked?: boolean;
  } | null>(null);
  const pfFormRef = useRef<HTMLDivElement | null>(null);

  async function saveSection(targetMode: "live" | "draft" = saveMode) {
    if (!editingSec) return;
    const isNew = creatingSec;
    const url = isNew ? "/api/admin/sections" : `/api/admin/sections/${editingSec.id}`;
    const method = isNew ? "POST" : "PUT";
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: targetMode,
        page: editingSec.page,
        key: isNew ? editingSec.key : undefined,
        isVisible: editingSec.isVisible,
        sortOrder: editingSec.sortOrder,
        titleEn: editingSec.titleEn,
        titleHi: editingSec.titleHi,
        subtitleEn: editingSec.subtitleEn,
        subtitleHi: editingSec.subtitleHi,
        bodyEn: editingSec.bodyEn,
        bodyHi: editingSec.bodyHi,
        ctaLabelEn: editingSec.ctaLabelEn,
        ctaLabelHi: editingSec.ctaLabelHi,
        ctaUrl: editingSec.ctaUrl || "",
        imageUrl: editingSec.imageUrl || "",
        bannerUrl: editingSec.bannerUrl || "",
        videoUrl: editingSec.videoUrl || "",
        layoutVariant: editingSec.layoutVariant || "default",
        bgAccent: editingSec.bgAccent || "",
        bgColor: editingSec.bgColor || "",
        padding: editingSec.padding || "normal",
        borderStyle: editingSec.borderStyle || "default",
        animation: editingSec.animation || "none",
      }),
    });
    if (res.ok) {
      onMessage(
        targetMode === "draft"
          ? `Saved draft for "${editingSec.titleEn}" (publish when ready).`
          : isNew
            ? `Added new CMS section on "${editingSec.page}".`
            : `Saved CMS section #${editingSec.sectionNumber}.`
      );
      setEditingSec(null);
      setCreatingSec(false);
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not save section.", true);
    }
  }

  async function confirmDeleteSection() {
    if (!deleteSecTarget) return;
    const target = deleteSecTarget;
    setDeleteSecTarget(null);
    const modeQuery = saveMode === "draft" ? "?mode=draft" : "";
    const res = await fetch(`/api/admin/sections/${target.id}${modeQuery}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(
        saveMode === "draft"
          ? `Removed section #${target.sectionNumber} in draft.`
          : `Deleted section #${target.sectionNumber} (auto-snapshot saved for Undo).`
      );
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not delete section.", true);
    }
  }

  async function moveSectionOrder(list: CmsSection[], index: number, delta: -1 | 1) {
    const swapIdx = index + delta;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);
    const orderPayload = reordered.map((sec, idx) => ({
      id: sec.id,
      sortOrder: idx + 1,
    }));
    const res = await fetch("/api/admin/sections/reorder", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: saveMode, order: orderPayload }),
    });
    if (res.ok) {
      onMessage(saveMode === "draft" ? "Section order updated in draft." : "Section order updated live.");
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not reorder sections.", true);
    }
  }

  async function publishCmsDraftNow() {
    const res = await fetch("/api/admin/cms/publish", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ label: "Published from Website CMS" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const backupFilename = data.prePublishBackup?.filename || data.backup?.filename;
      onMessage(
        backupFilename
          ? `All draft CMS changes are now live! Pre-publish backup saved: ${backupFilename}`
          : "All draft CMS changes are now live!"
      );
      onRefresh();
    } else {
      onMessage(data.error || "No draft changes to publish.", true);
    }
  }

  async function discardCmsDraftNow() {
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
  }

  async function saveSetting(s: SiteSetting) {
    const draft = settingDrafts[s.key] || { en: s.valueEn, hi: s.valueHi };
    const res = await fetch(`/api/admin/settings/${s.key}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ valueEn: draft.en, valueHi: draft.hi }),
    });
    if (res.ok) {
      setSettingDrafts((prev) => {
        const next = { ...prev };
        delete next[s.key];
        return next;
      });
      onMessage(`Updated ${s.labelEn}.`);
      onRefresh();
    } else {
      onMessage("Failed to update setting.", true);
    }
  }

  async function resetSettingToDefault(s: SiteSetting) {
    const res = await fetch(`/api/admin/settings/${s.key}/reset`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setSettingDrafts((prev) => {
        const next = { ...prev };
        delete next[s.key];
        return next;
      });
      onMessage(`Reset ${s.labelEn} to verified default.`);
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || `Could not reset ${s.labelEn}.`, true);
    }
  }

  async function handleImageFileUpload(
    e: ChangeEvent<HTMLInputElement>,
    label: string,
    onUrl: (url: string) => Promise<void> | void
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      onMessage("Please select a PNG, JPG, or WEBP image.", true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onMessage("Image size must be under 5 MB.", true);
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/admin/upload-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl, label }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        onMessage(data.error || "Image upload failed.", true);
        return;
      }
      await onUrl(data.url);
    } catch {
      onMessage("Failed to upload image.", true);
    } finally {
      setUploadingPhoto(false);
    }
  }

  function resetServiceForm() {
    setEditingSrvId(null);
    setSrvTitleEn("");
    setSrvTitleHi("");
    setSrvSummaryEn("");
    setSrvSummaryHi("");
    setSrvPrice("15000");
    setSrvTimelineEn("");
    setSrvTimelineHi("");
    setSrvDeliverablesEn("");
    setSrvDeliverablesHi("");
    setSrvIsFeatured(true);
    setSrvIsActive(true);
  }

  function startEditService(srv: ServiceItem) {
    setEditingSrvId(srv.id);
    setSrvTitleEn(srv.titleEn);
    setSrvTitleHi(srv.titleHi);
    setSrvSummaryEn(srv.summaryEn);
    setSrvSummaryHi(srv.summaryHi);
    setSrvPrice(String(srv.startingPriceInr));
    setSrvTimelineEn(srv.timelineLabelEn || "");
    setSrvTimelineHi(srv.timelineLabelHi || "");
    setSrvDeliverablesEn((srv.deliverablesEn || []).join("\n"));
    setSrvDeliverablesHi((srv.deliverablesHi || []).join("\n"));
    setSrvIsFeatured(Boolean(srv.isFeatured));
    setSrvIsActive(srv.isActive !== false);
  }

  async function saveService() {
    const delivEn = srvDeliverablesEn
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const delivHi = srvDeliverablesHi
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch("/api/admin/services", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: catalogMode,
        id: editingSrvId || undefined,
        titleEn: srvTitleEn,
        titleHi: srvTitleHi || srvTitleEn,
        summaryEn: srvSummaryEn,
        summaryHi: srvSummaryHi || srvSummaryEn,
        deliverablesEn: delivEn.length ? delivEn : ["Custom scope confirmed in proposal"],
        deliverablesHi: delivHi.length ? delivHi : delivEn.length ? delivEn : ["प्रस्ताव में निर्धारित कस्टम दायरा"],
        startingPriceInr: Number(srvPrice) || 0,
        timelineLabelEn: srvTimelineEn,
        timelineLabelHi: srvTimelineHi || srvTimelineEn,
        isFeatured: srvIsFeatured,
        isActive: srvIsActive,
      }),
    });
    if (res.ok) {
      onMessage(
        catalogMode === "draft"
          ? editingSrvId
            ? "Service updated in Draft."
            : "Service added to Draft."
          : editingSrvId
            ? "Service updated Live."
            : "Service added Live."
      );
      resetServiceForm();
      onRefresh();
    } else {
      const data = await res.json();
      onMessage(data.error || "Could not save service.", true);
    }
  }

  async function deleteItem(endpoint: string, label: string) {
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(`Removed ${label}.`);
      onRefresh();
    } else {
      onMessage(`Could not remove ${label}.`, true);
    }
  }

  function resetPlanForm() {
    setEditingPlanId(null);
    setPlanNameEn("");
    setPlanNameHi("");
    setPlanAudienceEn("");
    setPlanAudienceHi("");
    setPlanPrice("20000");
    setPlanIsPlaceholderPrice(true);
    setPlanBillingCycle("ONE_TIME");
    setPlanDeliveryEn("");
    setPlanDeliveryHi("");
    setPlanFeaturesEn("");
    setPlanFeaturesHi("");
    setPlanIsPopular(false);
    setPlanIsActive(true);
  }

  function startEditPlan(plan: PricingPlan) {
    setEditingPlanId(plan.id);
    setPlanNameEn(plan.nameEn);
    setPlanNameHi(plan.nameHi);
    setPlanAudienceEn(plan.audienceEn || "");
    setPlanAudienceHi(plan.audienceHi || "");
    setPlanPrice(String(plan.priceInr));
    setPlanIsPlaceholderPrice(Boolean(plan.isPlaceholderPrice));
    setPlanBillingCycle(plan.billingCycle || "ONE_TIME");
    setPlanDeliveryEn(plan.deliveryEn || "");
    setPlanDeliveryHi(plan.deliveryHi || "");
    setPlanFeaturesEn((plan.featuresEn || []).join("\n"));
    setPlanFeaturesHi((plan.featuresHi || []).join("\n"));
    setPlanIsPopular(Boolean(plan.isPopular));
    setPlanIsActive(plan.isActive !== false);
  }

  async function savePlan() {
    const featEn = planFeaturesEn
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const featHi = planFeaturesHi
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: catalogMode,
        id: editingPlanId || undefined,
        nameEn: planNameEn,
        nameHi: planNameHi || planNameEn,
        audienceEn: planAudienceEn || "Editable plan tier",
        audienceHi: planAudienceHi || planAudienceEn || "संपादन योग्य प्लान",
        priceInr: Number(planPrice) || 0,
        isPlaceholderPrice: planIsPlaceholderPrice,
        billingCycle: planBillingCycle,
        deliveryEn: planDeliveryEn,
        deliveryHi: planDeliveryHi || planDeliveryEn,
        featuresEn: featEn.length ? featEn : ["Scope customizable per project"],
        featuresHi: featHi.length ? featHi : featEn.length ? featEn : ["प्रोजेक्ट के अनुसार कस्टमाइज़ करने योग्य"],
        isPopular: planIsPopular,
        isActive: planIsActive,
      }),
    });
    if (res.ok) {
      onMessage(
        catalogMode === "draft"
          ? editingPlanId
            ? "Pricing plan updated in Draft."
            : "Pricing plan added to Draft."
          : editingPlanId
            ? "Pricing plan updated Live."
            : "Pricing plan added Live."
      );
      resetPlanForm();
      onRefresh();
    } else {
      const data = await res.json();
      onMessage(data.error || "Could not save pricing plan.", true);
    }
  }

  function resetPortfolioForm(asCompletedClientProject = true) {
    setEditingPfId(null);
    setPfIsCompletedProject(asCompletedClientProject);
    setPfCustomerName("");
    setPfTitleEn("");
    setPfTitleHi("");
    setPfProjectCategory("Website");
    setPfCategory(asCompletedClientProject ? "Website" : "Web Platform");
    setPfSummaryEn("");
    setPfSummaryHi("");
    setPfStack("React, TypeScript, Tailwind CSS, Express");
    setPfUrl("");
    setPfDemoUrl("");
    setPfDemoType("EXTERNAL");
    setPfDemoKey("");
    setPfThumbnailUrl("");
    setPfScreenshots([]);
    setPfScreenshotInput("");
    setPfPriceInr("");
    setPfShowPricePublicly(false);
    setPfCompletionDate(new Date().toISOString().slice(0, 10));
    setPfPaymentStatus("PAID");
    setPfProjectStatus("PUBLISHED");
    setPfIsFeatured(false);
    setPfProjectFiles([]);
    setPfIsConceptDemo(false);
    setPfIsPublished(true);
    setPfMetaFetchStatus(null);
  }

  function scrollToPortfolioForm() {
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        pfFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function normalizeWebsiteUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  }

  function startNewCompletedProject() {
    resetPortfolioForm(true);
    setPfUrlMode(false);
    setPfFormOpen(true);
    scrollToPortfolioForm();
  }

  function startNewProjectByUrl() {
    resetPortfolioForm(true);
    setPfUrlMode(true);
    setPfFormOpen(true);
    scrollToPortfolioForm();
  }

  async function fetchProjectUrlMetadata(explicitUrl?: string, silentIfEmpty = false) {
    const candidate = normalizeWebsiteUrl(explicitUrl ?? pfUrl);
    if (!candidate) {
      if (!silentIfEmpty) {
        setPfMetaFetchStatus({
          ok: false,
          message: "Enter a Project Website URL first (e.g., https://client-website.com).",
        });
      }
      return;
    }
    const valid = safeHref(candidate);
    if (!valid) {
      setPfMetaFetchStatus({
        ok: false,
        message: "Please enter a valid website URL starting with https:// or http://.",
      });
      return;
    }
    if (candidate !== pfUrl) {
      setPfUrl(valid);
    }
    setPfFetchingMeta(true);
    setPfMetaFetchStatus(null);
    try {
      const res = await fetch("/api/admin/portfolio/fetch-url-metadata", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: valid }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.metadata) {
        const meta = data.metadata as {
          title?: string;
          description?: string;
          imageUrl?: string;
          finalUrl?: string;
          hostname?: string;
          iframeBlocked?: boolean;
        };
        if (meta.finalUrl && safeHref(meta.finalUrl)) {
          setPfUrl(meta.finalUrl);
        }
        if (meta.title && !pfTitleEn.trim()) {
          setPfTitleEn(meta.title);
        }
        if (meta.description && !pfSummaryEn.trim()) {
          setPfSummaryEn(meta.description);
        }
        if (meta.imageUrl && safeAssetOrHttpUrl(meta.imageUrl) && !pfThumbnailUrl.trim()) {
          setPfThumbnailUrl(meta.imageUrl);
        }
        const gotTitle = Boolean(meta.title);
        const gotImg = Boolean(meta.imageUrl);
        setPfMetaFetchStatus({
          ok: true,
          hostname: meta.hostname,
          iframeBlocked: meta.iframeBlocked,
          message:
            gotTitle || gotImg
              ? `Fetched ${[gotTitle ? "website title" : "", gotImg ? "preview image" : ""].filter(Boolean).join(" & ")} from ${meta.hostname || "site"}.${
                  meta.iframeBlocked
                    ? " External site restricts iframe embedding — Live Preview opens safely in a new tab."
                    : ""
                }`
              : `Reached ${meta.hostname || "site"}, but no preview tags were published. Enter Project Name & upload an image manually if desired.`,
        });
      } else {
        setPfMetaFetchStatus({
          ok: false,
          message:
            data.error ||
            "Could not fetch website metadata automatically. You can enter the Project Name and upload a thumbnail manually below.",
        });
      }
    } catch {
      setPfMetaFetchStatus({
        ok: false,
        message:
          "Network timeout while fetching website preview. Please enter the Project Name and upload a thumbnail manually.",
      });
    } finally {
      setPfFetchingMeta(false);
    }
  }

  function startEditPortfolio(item: PortfolioItem) {
    setPfUrlMode(false);
    setPfMetaFetchStatus(null);
    const isRealProject =
      Boolean(item.isCompletedProject) ||
      (!item.isConceptDemo && (!item.demoType || item.demoType === "EXTERNAL"));
    setEditingPfId(item.id);
    setPfIsCompletedProject(isRealProject);
    setPfCustomerName(item.customerName || "");
    setPfTitleEn(item.titleEn);
    setPfTitleHi(item.titleHi);
    setPfProjectCategory(item.projectCategory || "Website");
    setPfCategory(item.category);
    setPfSummaryEn(item.summaryEn);
    setPfSummaryHi(item.summaryHi);
    setPfStack(item.techStack.join(", "));
    setPfUrl(item.liveUrl || "");
    setPfDemoUrl(item.demoUrl || "");
    setPfDemoType(item.demoType || "EXTERNAL");
    setPfDemoKey(item.demoKey || "");
    setPfThumbnailUrl(item.thumbnailUrl || "");
    setPfScreenshots(
      Array.isArray(item.screenshots) && item.screenshots.length > 0
        ? item.screenshots
        : item.thumbnailUrl
          ? [item.thumbnailUrl]
          : []
    );
    setPfScreenshotInput("");
    setPfPriceInr(
      typeof item.priceInr === "number" && !Number.isNaN(item.priceInr)
        ? String(item.priceInr)
        : ""
    );
    setPfShowPricePublicly(Boolean(item.showPricePublicly));
    setPfCompletionDate(item.completionDate || "");
    setPfPaymentStatus(item.paymentStatus || "PAID");
    setPfProjectStatus(
      item.projectStatus || (item.isPublished ? "PUBLISHED" : "UNPUBLISHED")
    );
    setPfIsFeatured(Boolean(item.isFeatured));
    setPfProjectFiles(Array.isArray(item.projectFiles) ? item.projectFiles : []);
    setPfIsConceptDemo(Boolean(item.isConceptDemo));
    setPfIsPublished(item.isPublished);
    setPfFormOpen(true);
    scrollToPortfolioForm();
  }

  async function handleMultipleScreenshotUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setUploadingPhoto(true);
    let added = 0;
    try {
      for (const file of files.slice(0, 10)) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          onMessage(`Skipped "${file.name}" — only PNG, JPG, or WEBP supported.`, true);
          continue;
        }
        if (file.size > 4.5 * 1024 * 1024) {
          onMessage(`Skipped "${file.name}" — must be under 4.5 MB.`, true);
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Read failed"));
          reader.readAsDataURL(file);
        });
        const res = await fetch("/api/admin/upload-image", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            dataUrl,
            label: file.name.replace(/\.[^.]+$/, "").slice(0, 50) || "project_screenshot",
            tag: "portfolio",
            folder: "Portfolio",
          }),
        });
        const data = await res.json();
        if (res.ok && data.url) {
          added += 1;
          setPfScreenshots((prev) => (prev.includes(data.url) ? prev : [...prev, data.url]));
          setPfThumbnailUrl((prev) => prev || data.url);
        } else {
          onMessage(data.error || `Failed to upload ${file.name}.`, true);
        }
      }
      if (added > 0) {
        onMessage(`Uploaded ${added} project screenshot${added > 1 ? "s" : ""}.`);
      }
    } catch {
      onMessage("Screenshot upload interrupted.", true);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleProjectFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 11.5 * 1024 * 1024) {
      onMessage("Project archive or file must be under 11.5 MB.", true);
      return;
    }
    setPfUploadingFile(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/admin/upload-project-file", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl,
          originalName: file.name,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.file) {
        onMessage(data.error || "Could not upload project file.", true);
        return;
      }
      setPfProjectFiles((prev) => [...prev, data.file as ProjectDeliverableFile]);
      onMessage(`Uploaded project file "${file.name}" securely.`);
    } catch {
      onMessage("Failed to upload project file.", true);
    } finally {
      setPfUploadingFile(false);
    }
  }

  async function downloadProjectFile(file: ProjectDeliverableFile) {
    try {
      const res = await fetch(
        `/api/admin/project-files/${encodeURIComponent(file.filename)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        onMessage("Could not download project file.", true);
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = file.originalName || file.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      onMessage("Download failed.", true);
    }
  }

  async function removeProjectFile(file: ProjectDeliverableFile) {
    setPfProjectFiles((prev) => prev.filter((f) => f.id !== file.id));
    try {
      await fetch(`/api/admin/project-files/${encodeURIComponent(file.filename)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // keep UI clean if already removed on disk
    }
  }

  async function savePortfolioItem() {
    const normalizedUrl = pfUrl.trim() ? normalizeWebsiteUrl(pfUrl) : "";
    if (normalizedUrl && normalizedUrl !== pfUrl) {
      setPfUrl(normalizedUrl);
    }
    const validLiveUrl = normalizedUrl ? safeHref(normalizedUrl) : null;

    if (pfUrlMode && !validLiveUrl) {
      onMessage("Project Website URL is required and must start with https:// or http://.", true);
      return;
    }
    if (normalizedUrl && !validLiveUrl) {
      onMessage("Project Website URL must be a valid http:// or https:// address.", true);
      return;
    }

    let derivedTitle = pfTitleEn.trim();
    let derivedHost = "";
    if (validLiveUrl) {
      try {
        derivedHost = new URL(validLiveUrl).hostname.replace(/^www\./, "");
      } catch {
        derivedHost = "";
      }
    }
    if (!derivedTitle && pfUrlMode && derivedHost) {
      derivedTitle = derivedHost;
    }

    if (!derivedTitle || derivedTitle.length < 2) {
      onMessage("Enter a project name (at least 2 characters).", true);
      return;
    }

    let derivedSummary = pfSummaryEn.trim();
    if (!derivedSummary && pfUrlMode && validLiveUrl) {
      derivedSummary = `Live ${pfProjectCategory.toLowerCase()} project delivered for ${
        pfCustomerName.trim() || derivedHost || "client"
      } (${derivedHost || validLiveUrl}).`;
    }

    if (!derivedSummary || derivedSummary.length < 4) {
      onMessage("Enter a project description.", true);
      return;
    }

    const parsedPrice =
      pfPriceInr.trim() !== "" && !Number.isNaN(Number(pfPriceInr))
        ? Math.max(0, Math.round(Number(pfPriceInr)))
        : undefined;

    const mergedShots = Array.from(
      new Set([
        ...(pfThumbnailUrl.trim() ? [pfThumbnailUrl.trim()] : []),
        ...pfScreenshots.map((s) => s.trim()).filter(Boolean),
      ])
    ).slice(0, 15);

    const effectivePublished =
      pfIsCompletedProject
        ? pfProjectStatus === "PUBLISHED"
        : pfIsPublished;

    const payload = {
      titleEn: derivedTitle,
      titleHi: pfTitleHi.trim() || derivedTitle,
      category: pfCategory.trim() || pfProjectCategory,
      summaryEn: derivedSummary,
      summaryHi: pfSummaryHi.trim() || derivedSummary,
      techStack: pfStack.split(",").map((x) => x.trim()).filter(Boolean),
      liveUrl: validLiveUrl || "",
      isPlaceholder: false,
      isPublished: effectivePublished,
      demoType: pfDemoType,
      demoKey: pfDemoType === "EXTERNAL" ? "" : pfDemoKey.trim(),
      thumbnailUrl: pfThumbnailUrl.trim() || mergedShots[0] || "",
      screenshots: mergedShots,
      isConceptDemo: pfIsConceptDemo,
      isCompletedProject: pfIsCompletedProject,
      customerName: pfCustomerName.trim(),
      projectCategory: pfProjectCategory,
      demoUrl: pfDemoUrl.trim(),
      priceInr: parsedPrice,
      showPricePublicly: pfShowPricePublicly,
      completionDate: pfCompletionDate.trim(),
      paymentStatus: pfPaymentStatus,
      projectStatus: pfIsCompletedProject
        ? pfProjectStatus
        : effectivePublished
          ? "PUBLISHED"
          : "UNPUBLISHED",
      isFeatured: pfIsFeatured,
      projectFiles: pfProjectFiles,
    };

    const res = await fetch(
      editingPfId ? `/api/admin/portfolio/${editingPfId}` : "/api/admin/portfolio",
      {
        method: editingPfId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    if (res.ok) {
      const wasEdit = Boolean(editingPfId);
      resetPortfolioForm(true);
      setPfFormOpen(false);
      onMessage(
        wasEdit
          ? "Project updated in database."
          : effectivePublished
            ? "New completed project uploaded & published live."
            : "Completed project saved privately (hidden from public site)."
      );
      onRefresh();
    } else {
      const data = await res.json().catch(() => ({}));
      onMessage(data.error || "Could not save project.", true);
    }
  }

  async function togglePublishPortfolio(item: PortfolioItem) {
    const currentlyLive =
      Boolean(item.isPublished) &&
      (!item.projectStatus || item.projectStatus === "PUBLISHED");
    const nextPublished = !currentlyLive;
    const nextStatus: CompletedProjectStatus = nextPublished ? "PUBLISHED" : "UNPUBLISHED";
    const safeTitleEn = item.titleEn?.trim().length >= 2 ? item.titleEn.trim() : "Untitled Project";
    const safeSummaryEn =
      item.summaryEn?.trim().length >= 4 ? item.summaryEn.trim() : `${safeTitleEn} project summary.`;

    setPfToggleId(item.id);
    try {
      const payload = {
        titleEn: safeTitleEn,
        titleHi: item.titleHi?.trim().length >= 2 ? item.titleHi.trim() : safeTitleEn,
        category: item.category?.trim().length >= 2 ? item.category.trim() : item.projectCategory || "Website",
        summaryEn: safeSummaryEn,
        summaryHi: item.summaryHi?.trim().length >= 4 ? item.summaryHi.trim() : safeSummaryEn,
        techStack: Array.isArray(item.techStack) ? item.techStack.filter(Boolean) : [],
        liveUrl: item.liveUrl || "",
        isPlaceholder: Boolean(item.isPlaceholder),
        isPublished: nextPublished,
        ...(item.demoType ? { demoType: item.demoType } : {}),
        ...(item.demoKey ? { demoKey: item.demoKey } : {}),
        ...(item.thumbnailUrl ? { thumbnailUrl: item.thumbnailUrl } : {}),
        ...(Array.isArray(item.screenshots) ? { screenshots: item.screenshots } : {}),
        ...(typeof item.isConceptDemo === "boolean" ? { isConceptDemo: item.isConceptDemo } : {}),
        ...(typeof item.isCompletedProject === "boolean"
          ? { isCompletedProject: item.isCompletedProject }
          : {}),
        ...(item.customerName !== undefined ? { customerName: item.customerName } : {}),
        ...(item.projectCategory ? { projectCategory: item.projectCategory } : {}),
        ...(item.demoUrl !== undefined ? { demoUrl: item.demoUrl } : {}),
        ...(typeof item.priceInr === "number" ? { priceInr: item.priceInr } : {}),
        ...(typeof item.showPricePublicly === "boolean"
          ? { showPricePublicly: item.showPricePublicly }
          : {}),
        ...(item.completionDate !== undefined ? { completionDate: item.completionDate } : {}),
        ...(item.paymentStatus ? { paymentStatus: item.paymentStatus } : {}),
        projectStatus: nextStatus,
        ...(typeof item.isFeatured === "boolean" ? { isFeatured: item.isFeatured } : {}),
        ...(Array.isArray(item.projectFiles) ? { projectFiles: item.projectFiles } : {}),
      };

      const res = await fetch(`/api/admin/portfolio/${item.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        if (editingPfId === item.id) {
          setPfIsPublished(nextPublished);
          setPfProjectStatus(nextStatus);
        }
        onMessage(
          nextPublished
            ? `"${safeTitleEn}" is now Published live on the website.`
            : `"${safeTitleEn}" is now Unpublished (hidden from public visitors).`
        );
        onRefresh();
      } else {
        const data = await res.json().catch(() => ({}));
        onMessage(data.error || "Could not update publish status.", true);
      }
    } finally {
      setPfToggleId(null);
    }
  }

  async function restoreConceptDemos() {
    setSeedingDemos(true);
    try {
      const res = await fetch("/api/admin/portfolio/seed-demos", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(
          `Concept Demo sync complete: added ${data.added ?? 0}, total ${data.total ?? 0}.`
        );
        onRefresh();
      } else {
        onMessage(data.error || "Could not restore Concept Demos.", true);
      }
    } finally {
      setSeedingDemos(false);
    }
  }

  async function syncDemoThumbnails() {
    setSeedingDemos(true);
    try {
      const res = await fetch("/api/admin/portfolio/sync-thumbnails", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        onMessage(
          `Synced unique thumbnails for ${data.updated ?? 0} built-in demos (custom entries untouched).`
        );
        onRefresh();
      } else {
        onMessage(data.error || "Could not sync thumbnails.", true);
      }
    } finally {
      setSeedingDemos(false);
    }
  }

  if (mode === "cms") {
    const activeSections =
      saveMode === "draft" && draftSections && draftSections.length > 0
        ? draftSections
        : sections;
    const orderedAll = [...activeSections].sort((a, b) => a.sortOrder - b.sortOrder);
    const visibleList =
      pageFilter === "all"
        ? orderedAll
        : orderedAll.filter((s) => s.page === pageFilter);

    const pageOptions: Array<{ slug: string; label: string }> =
      pages.length > 0
        ? pages.map((p) => ({
            slug: p.slug,
            label: `${p.titleEn} (${orderedAll.filter((s) => s.page === p.slug).length})`,
          }))
        : [
            { slug: "home", label: "Home" },
            { slug: "services", label: "Services" },
            { slug: "portfolio", label: "Portfolio" },
            { slug: "pricing", label: "Pricing" },
            { slug: "about", label: "About" },
            { slug: "contact", label: "Contact" },
            { slug: "blog", label: "Blog" },
            { slug: "portal", label: "Portal" },
          ];
    if (!pageOptions.some((o) => o.slug === "blog")) {
      pageOptions.push({
        slug: "blog",
        label: `Blog (${orderedAll.filter((s) => s.page === "blog").length})`,
      });
    }
    if (!pageOptions.some((o) => o.slug === "portal")) {
      pageOptions.push({
        slug: "portal",
        label: `Portal (${orderedAll.filter((s) => s.page === "portal").length})`,
      });
    }

    function openAddSection() {
      const maxNum = orderedAll.reduce((m, s) => Math.max(m, s.sectionNumber), 0);
      const targetPage = pageFilter === "all" ? "home" : pageFilter;
      setCreatingSec(true);
      setEditingSec({
        id: "new",
        sectionNumber: maxNum + 1,
        key: `custom_section_${maxNum + 1}`,
        page: targetPage,
        sortOrder: orderedAll.length + 1,
        isVisible: true,
        titleEn: "",
        titleHi: "",
        subtitleEn: "",
        subtitleHi: "",
        bodyEn: "",
        bodyHi: "",
        ctaLabelEn: "",
        ctaLabelHi: "",
        imageUrl: "",
        bannerUrl: "",
        videoUrl: "",
        layoutVariant: "default",
        bgAccent: "",
        isCustom: true,
        updatedAt: new Date().toISOString(),
      });
    }

    return (
      <div className="space-y-6">
        {/* Draft / Preview / Publish Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0E18] px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#F4F6FB]">Editing Mode:</span>
            <div className="inline-flex rounded-lg border border-white/15 bg-[#05050A] p-0.5">
              <button
                type="button"
                onClick={() => setSaveMode("live")}
                className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-medium ${
                  saveMode === "live"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setSaveMode("draft")}
                className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-medium ${
                  saveMode === "draft"
                    ? "bg-amber-400 text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Draft Mode
              </button>
            </div>
            {draftStatus?.hasUnpublishedChanges && (
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                Unpublished Draft Changes
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onPreviewDraft && (
              <button
                type="button"
                onClick={onPreviewDraft}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Draft
              </button>
            )}
            {draftStatus?.hasUnpublishedChanges && (
              <>
                <button
                  type="button"
                  onClick={() => void discardCmsDraftNow()}
                  className="cursor-pointer rounded-lg border border-rose-500/30 px-3 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/10"
                >
                  Discard Draft
                </button>
                <button
                  type="button"
                  onClick={() => void publishCmsDraftNow()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-[11px] font-semibold text-[#05050A]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Publish Live
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
              {pick(
                lang,
                `No-Code Bilingual CMS — ${orderedAll.length} Sections`,
                `नो-कोड द्विभाषी CMS — ${orderedAll.length} सेक्शन`
              )}
            </h2>
            <p className="text-xs text-[#98A0B8]">
              {pick(
                lang,
                "Add, edit, delete, reorder sections, and manage EN/HI copy, images, banners, videos, and layouts.",
                "सेक्शन जोड़ें, संपादित करें, हटाएं, क्रम बदलें और इमेज, बैनर व वीडियो प्रबंधित करें।"
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            >
              <option value="all">All Pages ({orderedAll.length})</option>
              {pageOptions.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openAddSection}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Section
            </button>
          </div>
        </div>

        {editingSec && (
          <div className="rounded-xl border border-[#00D4FF]/50 bg-[#0C0E18] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-semibold text-[#F4F6FB]">
                {creatingSec
                  ? `Create New Section (#${editingSec.sectionNumber})`
                  : `#${editingSec.sectionNumber} · ${editingSec.page} · ${editingSec.key}`}
              </p>
              <label className="flex items-center gap-2 text-xs text-[#F4F6FB]">
                <input
                  type="checkbox"
                  checked={editingSec.isVisible}
                  onChange={(e) =>
                    setEditingSec({ ...editingSec, isVisible: e.target.checked })
                  }
                  className="accent-[#00D4FF]"
                />
                Visible on public site
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Target Page</span>
                <select
                  value={editingSec.page}
                  onChange={(e) => setEditingSec({ ...editingSec, page: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  {pageOptions.map((o) => (
                    <option key={o.slug} value={o.slug}>
                      {o.slug}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Layout Variant</span>
                <select
                  value={editingSec.layoutVariant || "default"}
                  onChange={(e) =>
                    setEditingSec({
                      ...editingSec,
                      layoutVariant: e.target.value as CmsSectionLayoutVariant,
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="default">Default</option>
                  <option value="split-left">Split (Media Left)</option>
                  <option value="split-right">Split (Media Right)</option>
                  <option value="centered">Centered Stack</option>
                  <option value="banner">Full Banner</option>
                  <option value="card">Elevated Card</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Accent Color (optional hex)</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(editingSec.bgAccent || "") ? editingSec.bgAccent : "#00D4FF"}
                    onChange={(e) => setEditingSec({ ...editingSec, bgAccent: e.target.value })}
                    className="h-8 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                  <input
                    value={editingSec.bgAccent || ""}
                    onChange={(e) => setEditingSec({ ...editingSec, bgAccent: e.target.value })}
                    placeholder="#00D4FF"
                    className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                  />
                </div>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Section Background (optional hex)</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(editingSec.bgColor || "") ? editingSec.bgColor : "#0C0E18"}
                    onChange={(e) => setEditingSec({ ...editingSec, bgColor: e.target.value })}
                    className="h-8 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                  <input
                    value={editingSec.bgColor || ""}
                    onChange={(e) => setEditingSec({ ...editingSec, bgColor: e.target.value })}
                    placeholder="#0C0E18"
                    className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                  />
                </div>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Spacing / Padding</span>
                <select
                  value={editingSec.padding || "normal"}
                  onChange={(e) =>
                    setEditingSec({
                      ...editingSec,
                      padding: e.target.value as CmsSection["padding"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="compact">Compact</option>
                  <option value="normal">Normal</option>
                  <option value="spacious">Spacious</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Border Style</span>
                <select
                  value={editingSec.borderStyle || "default"}
                  onChange={(e) =>
                    setEditingSec({
                      ...editingSec,
                      borderStyle: e.target.value as CmsSection["borderStyle"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="default">Default</option>
                  <option value="glow">Accent Glow</option>
                  <option value="none">Borderless</option>
                </select>
              </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Title (English)</span>
                <input
                  value={editingSec.titleEn}
                  onChange={(e) => setEditingSec({ ...editingSec, titleEn: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Title (Hindi)</span>
                <input
                  value={editingSec.titleHi}
                  onChange={(e) => setEditingSec({ ...editingSec, titleHi: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Subtitle (English)</span>
                <input
                  value={editingSec.subtitleEn}
                  onChange={(e) => setEditingSec({ ...editingSec, subtitleEn: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Subtitle (Hindi)</span>
                <input
                  value={editingSec.subtitleHi}
                  onChange={(e) => setEditingSec({ ...editingSec, subtitleHi: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <RichTextEditor
                label="Body (English)"
                rows={4}
                value={editingSec.bodyEn}
                onChange={(next) => setEditingSec({ ...editingSec, bodyEn: next })}
              />
              <RichTextEditor
                label="Body (Hindi)"
                rows={4}
                value={editingSec.bodyHi}
                onChange={(next) => setEditingSec({ ...editingSec, bodyHi: next })}
              />
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Button Label (EN)</span>
                <input
                  value={editingSec.ctaLabelEn}
                  onChange={(e) => setEditingSec({ ...editingSec, ctaLabelEn: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Button Label (HI)</span>
                <input
                  value={editingSec.ctaLabelHi}
                  onChange={(e) => setEditingSec({ ...editingSec, ctaLabelHi: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Button Link (/contact, /pricing, /blog, or https://...)</span>
                <input
                  value={editingSec.ctaUrl || ""}
                  onChange={(e) => setEditingSec({ ...editingSec, ctaUrl: e.target.value })}
                  placeholder="/contact"
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#00D4FF]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Entrance Animation</span>
                <select
                  value={editingSec.animation || "none"}
                  onChange={(e) =>
                    setEditingSec({
                      ...editingSec,
                      animation: e.target.value as CmsSection["animation"],
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="none">None</option>
                  <option value="fade-up">Fade Up</option>
                  <option value="zoom-in">Zoom In</option>
                  <option value="slide-left">Slide Left</option>
                </select>
              </label>
            </div>

            {/* Media: Image, Banner & Video */}
            <div className="border-t border-white/10 pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#00D4FF]">
                  Section Media (Images, Banner &amp; Video)
                </p>
                <span className="text-[11px] text-[#98A0B8]">
                  Supports Media Library uploads, safe HTTPS images, YouTube, Vimeo, or direct MP4/WebM/OGG URLs
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {/* Section Image */}
                {(() => {
                  const safeImg = editingSec.imageUrl
                    ? safeAssetOrHttpUrl(editingSec.imageUrl)
                    : null;
                  return (
                    <div className="space-y-2 rounded-xl border border-white/10 bg-[#05050A] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F6FB]">Section Image</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMediaPickerField("imageUrl")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[10px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                          >
                            <ImageIcon className="h-3 w-3" />
                            {editingSec.imageUrl ? "Replace" : "Pick"}
                          </button>
                          {editingSec.imageUrl && (
                            <button
                              type="button"
                              onClick={() => setEditingSec({ ...editingSec, imageUrl: "" })}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-rose-500/30 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/10"
                              title="Remove image"
                            >
                              <X className="h-3 w-3" />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        value={editingSec.imageUrl || ""}
                        onChange={(e) => setEditingSec({ ...editingSec, imageUrl: e.target.value })}
                        placeholder="/uploads/... or https://..."
                        className="w-full min-w-0 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-xs text-[#F4F6FB]"
                      />
                      {safeImg ? (
                        <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                          <img
                            src={safeImg}
                            alt="Section image preview"
                            referrerPolicy="no-referrer"
                            className="h-28 w-full object-cover"
                          />
                        </div>
                      ) : editingSec.imageUrl ? (
                        <p className="text-[10px] text-rose-300">
                          Invalid image URL. Use an uploaded /uploads/ path or safe https:// link.
                        </p>
                      ) : (
                        <p className="text-[10px] text-[#98A0B8]">No image attached.</p>
                      )}
                    </div>
                  );
                })()}

                {/* Banner Image */}
                {(() => {
                  const safeBan = editingSec.bannerUrl
                    ? safeAssetOrHttpUrl(editingSec.bannerUrl)
                    : null;
                  return (
                    <div className="space-y-2 rounded-xl border border-white/10 bg-[#05050A] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F6FB]">Banner Image</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMediaPickerField("bannerUrl")}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[10px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                          >
                            <ImageIcon className="h-3 w-3" />
                            {editingSec.bannerUrl ? "Replace" : "Pick"}
                          </button>
                          {editingSec.bannerUrl && (
                            <button
                              type="button"
                              onClick={() => setEditingSec({ ...editingSec, bannerUrl: "" })}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-rose-500/30 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/10"
                              title="Remove banner"
                            >
                              <X className="h-3 w-3" />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        value={editingSec.bannerUrl || ""}
                        onChange={(e) => setEditingSec({ ...editingSec, bannerUrl: e.target.value })}
                        placeholder="/uploads/... or https://..."
                        className="w-full min-w-0 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-xs text-[#F4F6FB]"
                      />
                      {safeBan ? (
                        <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                          <img
                            src={safeBan}
                            alt="Banner preview"
                            referrerPolicy="no-referrer"
                            className="h-28 w-full object-cover"
                          />
                        </div>
                      ) : editingSec.bannerUrl ? (
                        <p className="text-[10px] text-rose-300">
                          Invalid banner URL. Use an uploaded /uploads/ path or safe https:// link.
                        </p>
                      ) : (
                        <p className="text-[10px] text-[#98A0B8]">No banner attached.</p>
                      )}
                    </div>
                  );
                })()}

                {/* Video Embed / Direct Video */}
                {(() => {
                  const vid = editingSec.videoUrl
                    ? getSafeVideoEmbed(editingSec.videoUrl)
                    : null;
                  const vidLabel = vid
                    ? vid.kind === "video"
                      ? "Direct Video"
                      : vid.src.includes("youtube")
                        ? "YouTube Embed"
                        : "Vimeo Embed"
                    : null;
                  return (
                    <div className="space-y-2 rounded-xl border border-white/10 bg-[#05050A] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F6FB]">
                          <Film className="h-3.5 w-3.5 text-[#00D4FF]" />
                          Video URL
                        </span>
                        {editingSec.videoUrl && (
                          <button
                            type="button"
                            onClick={() => setEditingSec({ ...editingSec, videoUrl: "" })}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-rose-500/30 px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/10"
                            title="Remove video"
                          >
                            <X className="h-3 w-3" />
                            Remove
                          </button>
                        )}
                      </div>
                      <input
                        value={editingSec.videoUrl || ""}
                        onChange={(e) => setEditingSec({ ...editingSec, videoUrl: e.target.value })}
                        placeholder="YouTube, Vimeo, or .mp4/.webm URL"
                        className="w-full min-w-0 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-xs text-[#F4F6FB]"
                      />
                      {vid ? (
                        <div className="space-y-1.5">
                          <span className="inline-block rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                            {vidLabel} ready
                          </span>
                          {vid.kind === "video" ? (
                            <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                              <video
                                src={vid.src}
                                controls
                                playsInline
                                preload="metadata"
                                className="h-24 w-full"
                              />
                            </div>
                          ) : (
                            <div className="overflow-hidden rounded-lg border border-white/10 bg-black aspect-video">
                              <iframe
                                src={vid.src}
                                title="Video preview"
                                loading="lazy"
                                className="h-full w-full border-0"
                              />
                            </div>
                          )}
                        </div>
                      ) : editingSec.videoUrl ? (
                        <p className="text-[10px] text-rose-300">
                          Unsupported or unsafe video URL. Use a valid YouTube, Vimeo, or direct .mp4/.webm/.ogg URL.
                        </p>
                      ) : (
                        <p className="text-[10px] text-[#98A0B8]">No video attached.</p>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void saveSection("live")}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A]"
              >
                {creatingSec ? "Create Live" : "Save Live"}
              </button>
              <button
                type="button"
                onClick={() => void saveSection("draft")}
                className="cursor-pointer rounded-lg border border-amber-400/45 bg-amber-400/10 px-4 py-2 text-xs font-semibold text-amber-300"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingSec(null);
                  setCreatingSec(false);
                }}
                className="cursor-pointer rounded-lg border border-white/20 px-4 py-2 text-xs text-[#98A0B8]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
          {visibleList.map((sec, idx) => (
            <div key={sec.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#98A0B8]">
                  <span className="font-mono tabular-nums text-[#00D4FF]">
                    #{String(sec.sectionNumber).padStart(2, "0")}
                  </span>{" "}
                  · {sec.page} · {sec.isVisible ? "Visible" : "Hidden"}
                  {sec.isCustom && (
                    <span className="ml-1.5 rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-[#C4B5FD]">
                      Custom
                    </span>
                  )}
                  {sec.bannerUrl && (
                    <span className="ml-1.5 rounded bg-[#00D4FF]/15 px-1.5 py-0.5 text-[10px] text-[#00D4FF]">
                      Banner
                    </span>
                  )}
                  {sec.imageUrl && (
                    <span className="ml-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      Image
                    </span>
                  )}
                  {sec.videoUrl && (
                    <span className="ml-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                      Video
                    </span>
                  )}
                </p>
                <p className="text-sm font-medium text-[#F4F6FB] truncate">
                  {pick(lang, sec.titleEn, sec.titleHi)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void moveSectionOrder(visibleList, idx, -1)}
                  className="cursor-pointer rounded-lg border border-white/10 p-1.5 text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB] disabled:opacity-30"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === visibleList.length - 1}
                  onClick={() => void moveSectionOrder(visibleList, idx, 1)}
                  className="cursor-pointer rounded-lg border border-white/10 p-1.5 text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB] disabled:opacity-30"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingSec(false);
                    setEditingSec({ ...sec });
                  }}
                  className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteSecTarget(sec)}
                  className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                  title="Delete section"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {mediaPickerField && editingSec && (
          <MediaPickerModal
            token={token}
            defaultTag={mediaPickerField === "bannerUrl" ? "banner" : "section"}
            onSelect={(url) => {
              setEditingSec({ ...editingSec, [mediaPickerField]: url });
              setMediaPickerField(null);
            }}
            onClose={() => setMediaPickerField(null)}
          />
        )}

        {deleteSecTarget && (
          <ConfirmDialog
            lang={lang}
            title="Delete CMS Section?"
            message={`Remove section #${deleteSecTarget.sectionNumber} ("${deleteSecTarget.titleEn}") from "${deleteSecTarget.page}"? A revision snapshot will be created automatically so you can Undo.`}
            onConfirm={() => void confirmDeleteSection()}
            onCancel={() => setDeleteSecTarget(null)}
          />
        )}
      </div>
    );
  }

  if (mode === "settings" || mode === "whatsapp") {
    const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
    const founderPhotoDraft = founderPhotoSetting
      ? settingDrafts.founder_photo?.en || founderPhotoSetting.valueEn
      : "/assets/aistudio/file_00000000184881f48ae204b19038c63e_7f894882.png";
    const resolvedPreview = safeAssetOrHttpUrl(founderPhotoDraft);

    const brandLogoSetting = settings.find((s) => s.key === "brand_logo");
    const brandLogoDraft = brandLogoSetting
      ? settingDrafts.brand_logo?.en || brandLogoSetting.valueEn
      : "/assets/aistudio/IMG_20261223_213523_c17af352.jpg";
    const resolvedLogoPreview = safeAssetOrHttpUrl(brandLogoDraft);

    const multilineKeys = new Set([
      "founder_summary",
      "founder_objective",
      "founder_description",
      "whatsapp_welcome_message",
      "business_address",
      "bank_details",
      "upi_instructions",
    ]);

    const waEnabledSetting = settings.find((s) => s.key === "whatsapp_floating_enabled");
    const waNumberSetting = settings.find((s) => s.key === "whatsapp_number");
    const waWelcomeSetting = settings.find((s) => s.key === "whatsapp_welcome_message");

    const waEnabledDraftRaw =
      settingDrafts.whatsapp_floating_enabled?.en ?? waEnabledSetting?.valueEn ?? "true";
    const waEnabled = !["false", "0", "off", "no", "disabled"].includes(
      waEnabledDraftRaw.trim().toLowerCase()
    );
    const waNumberDraft =
      settingDrafts.whatsapp_number?.en ?? waNumberSetting?.valueEn ?? "+91 8016252377";
    const waWelcomeEnDraft =
      settingDrafts.whatsapp_welcome_message?.en ??
      waWelcomeSetting?.valueEn ??
      "Hello! I want to know more about your website development services.";
    const waWelcomeHiDraft =
      settingDrafts.whatsapp_welcome_message?.hi ??
      waWelcomeSetting?.valueHi ??
      "नमस्ते! मैं आपकी वेबसाइट डेवलपमेंट सेवाओं के बारे में अधिक जानना चाहता हूँ।";
    const waPreviewHref = safeWhatsAppHref(waNumberDraft, waWelcomeEnDraft);

    async function toggleFloatingWhatsApp() {
      const nextVal = waEnabled ? "false" : "true";
      const res = await fetch("/api/admin/settings/whatsapp_floating_enabled", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ valueEn: nextVal, valueHi: nextVal }),
      });
      if (res.ok) {
        setSettingDrafts((prev) => {
          const next = { ...prev };
          delete next.whatsapp_floating_enabled;
          return next;
        });
        onMessage(
          nextVal === "true"
            ? "Floating WhatsApp button enabled."
            : "Floating WhatsApp button disabled."
        );
        onRefresh();
      } else {
        onMessage("Could not update WhatsApp button status.", true);
      }
    }

    async function saveWhatsAppBundle() {
      const numVal = waNumberDraft.trim();
      const numRes = await fetch("/api/admin/settings/whatsapp_number", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ valueEn: numVal, valueHi: numVal }),
      });
      const msgRes = await fetch("/api/admin/settings/whatsapp_welcome_message", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          valueEn: waWelcomeEnDraft.trim(),
          valueHi: waWelcomeHiDraft.trim() || waWelcomeEnDraft.trim(),
        }),
      });
      if (numRes.ok && msgRes.ok) {
        setSettingDrafts((prev) => {
          const next = { ...prev };
          delete next.whatsapp_number;
          delete next.whatsapp_welcome_message;
          return next;
        });
        onMessage("Saved WhatsApp number and welcome message.");
        onRefresh();
      } else {
        onMessage("Failed to save WhatsApp settings.", true);
      }
    }

    async function resetWhatsAppBundle() {
      const keys = ["whatsapp_number", "whatsapp_welcome_message", "whatsapp_floating_enabled"];
      const results = await Promise.all(
        keys.map((k) =>
          fetch(`/api/admin/settings/${k}/reset`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      if (results.every((r) => r.ok)) {
        setSettingDrafts((prev) => {
          const next = { ...prev };
          keys.forEach((k) => delete next[k]);
          return next;
        });
        onMessage("Reset WhatsApp settings to defaults.");
        onRefresh();
      } else {
        onMessage("Could not reset all WhatsApp settings.", true);
      }
    }

    const upiIdSetting = settings.find((s) => s.key === "upi_id");
    const upiQrSetting = settings.find((s) => s.key === "upi_qr_image");
    const upiEnabledSetting = settings.find((s) => s.key === "upi_enabled");
    const upiPayBtnSetting = settings.find((s) => s.key === "upi_pay_button_visible");
    const upiInstrSetting = settings.find((s) => s.key === "upi_instructions");

    const upiIdDraft = settingDrafts.upi_id?.en ?? upiIdSetting?.valueEn ?? "8016252377@ybl";
    const upiQrDraft =
      settingDrafts.upi_qr_image?.en ??
      upiQrSetting?.valueEn ??
      "/assets/aistudio/MY_QR_PAGE_AccountQRCodeState_Bank_of_India_-_2259_LIGHT_THEME_97893562.png";
    const resolvedQrPreview = safeAssetOrHttpUrl(upiQrDraft);
    const upiEnabledDraftRaw =
      settingDrafts.upi_enabled?.en ?? upiEnabledSetting?.valueEn ?? "true";
    const upiEnabled = !["false", "0", "off", "no", "disabled"].includes(
      upiEnabledDraftRaw.trim().toLowerCase()
    );
    const upiPayBtnDraftRaw =
      settingDrafts.upi_pay_button_visible?.en ?? upiPayBtnSetting?.valueEn ?? "true";
    const upiPayBtnVisible = !["false", "0", "off", "no", "disabled"].includes(
      upiPayBtnDraftRaw.trim().toLowerCase()
    );
    const upiInstrEnDraft =
      settingDrafts.upi_instructions?.en ??
      upiInstrSetting?.valueEn ??
      "Pay via any UPI app (PhonePe, Google Pay, Paytm, BHIM) or scan the official QR code. After transfer, share your 12-digit UTR / Reference number for manual verification. Invoices remain Pending until bank credit is confirmed.";
    const upiInstrHiDraft =
      settingDrafts.upi_instructions?.hi ??
      upiInstrSetting?.valueHi ??
      "किसी भी UPI ऐप (PhonePe, Google Pay, Paytm, BHIM) से भुगतान करें या आधिकारिक QR कोड स्कैन करें। भुगतान के बाद सत्यापन हेतु 12-अंकों का UTR नंबर साझा करें। बैंक क्रेडिट की पुष्टि होने तक चालान लंबित (Pending) रहेगा।";

    async function toggleUpiBoolean(
      key: "upi_enabled" | "upi_pay_button_visible",
      current: boolean,
      label: string
    ) {
      const nextVal = current ? "false" : "true";
      const res = await fetch(`/api/admin/settings/${key}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ valueEn: nextVal, valueHi: nextVal }),
      });
      if (res.ok) {
        setSettingDrafts((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        onMessage(`${label} ${nextVal === "true" ? "enabled" : "disabled"}.`);
        onRefresh();
      } else {
        onMessage(`Could not update ${label}.`, true);
      }
    }

    async function saveUpiBundle() {
      const trimmedUpi = upiIdDraft.trim();
      if (!trimmedUpi || !trimmedUpi.includes("@")) {
        onMessage("Please enter a valid UPI ID (e.g. 8016252377@ybl).", true);
        return;
      }
      const updates: Array<[string, string, string]> = [
        ["upi_id", trimmedUpi, trimmedUpi],
        [
          "upi_instructions",
          upiInstrEnDraft.trim(),
          upiInstrHiDraft.trim() || upiInstrEnDraft.trim(),
        ],
      ];
      const results = await Promise.all(
        updates.map(([key, valueEn, valueHi]) =>
          fetch(`/api/admin/settings/${key}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ valueEn, valueHi }),
          })
        )
      );
      if (results.every((r) => r.ok)) {
        setSettingDrafts((prev) => {
          const next = { ...prev };
          delete next.upi_id;
          delete next.upi_instructions;
          return next;
        });
        onMessage("Saved UPI ID and payment instructions.");
        onRefresh();
      } else {
        onMessage("Failed to save UPI settings.", true);
      }
    }

    async function resetUpiBundle() {
      const keys = [
        "upi_id",
        "upi_qr_image",
        "upi_enabled",
        "upi_pay_button_visible",
        "upi_instructions",
      ];
      const results = await Promise.all(
        keys.map((k) =>
          fetch(`/api/admin/settings/${k}/reset`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      if (results.every((r) => r.ok)) {
        setQrPreviewFailed(false);
        setSettingDrafts((prev) => {
          const next = { ...prev };
          keys.forEach((k) => delete next[k]);
          return next;
        });
        onMessage("Reset UPI payment settings and QR code to defaults.");
        onRefresh();
      } else {
        onMessage("Could not reset all UPI settings.", true);
      }
    }

    void isSettingEnabled;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
            {mode === "whatsapp"
              ? pick(lang, "WhatsApp Chat Settings", "व्हाट्सएप चैट सेटिंग्स")
              : pick(
                  lang,
                  "Site Settings, Brand Logo & Founder Profile",
                  "साइट सेटिंग्स, ब्रांड लोगो और संस्थापक प्रोफ़ाइल"
                )}
          </h2>
        </div>

        {/* Dedicated Brand Logo & Founder Photo Uploaders (Site Settings mode) */}
        {mode === "settings" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#D4AF37]/35 bg-[#0C0E18] p-5 flex flex-col gap-4 justify-between">
            <div className="flex items-center gap-4">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[#D4AF37]/40 bg-[#040720] p-1">
                {resolvedLogoPreview ? (
                  <img
                    src={resolvedLogoPreview}
                    alt="Brand Logo Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#98A0B8]">
                    No logo
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F6FB]">
                  {pick(lang, "Brand Logo (Navbar / Footer / Invoices)", "ब्रांड लोगो (हेडर / फ़ुटर / चालान)")}
                </p>
                <p className="mt-0.5 text-xs text-[#98A0B8]">
                  {pick(
                    lang,
                    "Upload PNG, JPG, or WEBP (max 5 MB). Updates Navbar, Footer & PDF Invoices live.",
                    "PNG, JPG या WEBP अपलोड करें (अधिकतम 5 MB)।"
                  )}
                </p>
                <p className="mt-1 font-mono text-[10px] text-[#00D4FF] break-all">
                  {brandLogoDraft}
                </p>
              </div>
            </div>

            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              {uploadingPhoto
                ? pick(lang, "Uploading...", "अपलोड हो रहा है...")
                : pick(lang, "Upload Brand Logo", "ब्रांड लोगो अपलोड करें")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingPhoto}
                onChange={(e) =>
                  void handleImageFileUpload(e, "brand_logo", async (url) => {
                    setSettingDrafts((prev) => ({
                      ...prev,
                      brand_logo: { en: url, hi: url },
                    }));
                    const res = await fetch("/api/admin/settings/brand_logo", {
                      method: "PUT",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ valueEn: url, valueHi: url }),
                    });
                    if (res.ok) {
                      onMessage("Brand logo uploaded and saved.");
                      onRefresh();
                    } else {
                      onMessage("Logo uploaded, click Save on Brand Logo URL to apply.", true);
                    }
                  })
                }
                className="hidden"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#00D4FF]/30 bg-[#0C0E18] p-5 flex flex-col gap-4 justify-between">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#E9EEF5]">
                {resolvedPreview ? (
                  <img
                    src={resolvedPreview}
                    alt="Founder Profile Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#98A0B8]">
                    No photo
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F6FB]">
                  {pick(lang, "Founder & CEO Portrait Photo", "संस्थापक एवं सीईओ प्रोफ़ाइल फ़ोटो")}
                </p>
                <p className="mt-0.5 text-xs text-[#98A0B8]">
                  {pick(
                    lang,
                    "Upload PNG, JPG, or WEBP (max 5 MB). Applied immediately on About and Home pages.",
                    "PNG, JPG या WEBP फ़ोटो अपलोड करें (अधिकतम 5 MB)।"
                  )}
                </p>
                <p className="mt-1 font-mono text-[10px] text-[#00D4FF] break-all">
                  {founderPhotoDraft}
                </p>
              </div>
            </div>

            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              {uploadingPhoto
                ? pick(lang, "Uploading...", "अपलोड हो रहा है...")
                : pick(lang, "Upload Founder Photo", "संस्थापक फ़ोटो अपलोड करें")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingPhoto}
                onChange={(e) =>
                  void handleImageFileUpload(e, "founder_profile", async (url) => {
                    setSettingDrafts((prev) => ({
                      ...prev,
                      founder_photo: { en: url, hi: url },
                    }));
                    const res = await fetch("/api/admin/settings/founder_photo", {
                      method: "PUT",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ valueEn: url, valueHi: url }),
                    });
                    if (res.ok) {
                      onMessage("Founder profile photo uploaded and saved.");
                      onRefresh();
                    } else {
                      onMessage("Photo uploaded, click Save on founder_photo to apply.", true);
                    }
                  })
                }
                className="hidden"
              />
            </label>
          </div>
        </div>
        )}

        {/* Dedicated Floating WhatsApp Chat Button Controls */}
        <div className="rounded-xl border border-emerald-400/30 bg-[#0C0E18] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#F4F6FB]">
                  {pick(lang, "Floating WhatsApp Chat Button", "फ़्लोटिंग व्हाट्सएप चैट बटन")}
                </h3>
                <p className="text-xs text-[#98A0B8]">
                  {pick(
                    lang,
                    "Appears fixed in the bottom-right corner above the AI assistant on every page.",
                    "हर पेज पर AI सहायक के ऊपर दाईं ओर नीचे दिखाई देता है।"
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={waEnabled}
              onClick={() => void toggleFloatingWhatsApp()}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                waEnabled
                  ? "border-emerald-400/50 bg-[#25D366]/15 text-emerald-300"
                  : "border-white/15 bg-white/5 text-[#98A0B8]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  waEnabled ? "bg-[#25D366]" : "bg-[#98A0B8]"
                }`}
              />
              {waEnabled
                ? pick(lang, "Enabled on Website", "वेबसाइट पर सक्रिय")
                : pick(lang, "Disabled", "निष्क्रिय")}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">
                {pick(lang, "WhatsApp Business Number", "व्हाट्सएप नंबर")}
              </span>
              <input
                value={waNumberDraft}
                onChange={(e) =>
                  setSettingDrafts((prev) => ({
                    ...prev,
                    whatsapp_number: { en: e.target.value, hi: e.target.value },
                  }))
                }
                placeholder="+91 8016252377"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">
                {pick(lang, "Welcome Message (English)", "स्वागत संदेश (अंग्रेज़ी)")}
              </span>
              <input
                value={waWelcomeEnDraft}
                onChange={(e) =>
                  setSettingDrafts((prev) => ({
                    ...prev,
                    whatsapp_welcome_message: {
                      en: e.target.value,
                      hi: waWelcomeHiDraft,
                    },
                  }))
                }
                placeholder="Hello! I want to know more about your website development services."
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">
                {pick(lang, "Welcome Message (Hindi)", "स्वागत संदेश (हिंदी)")}
              </span>
              <input
                value={waWelcomeHiDraft}
                onChange={(e) =>
                  setSettingDrafts((prev) => ({
                    ...prev,
                    whatsapp_welcome_message: {
                      en: waWelcomeEnDraft,
                      hi: e.target.value,
                    },
                  }))
                }
                placeholder="नमस्ते! मैं आपकी वेबसाइट डेवलपमेंट सेवाओं के बारे में जानना चाहता हूँ।"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="min-w-0 flex-1 text-[11px] text-[#98A0B8]">
              {waPreviewHref ? (
                <a
                  href={waPreviewHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 font-mono text-emerald-300 hover:underline"
                >
                  <span className="truncate">{waPreviewHref}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ) : (
                <span className="text-amber-300">
                  {pick(lang, "Enter a valid phone number to generate wa.me link.", "मान्य फ़ोन नंबर दर्ज करें।")}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void saveWhatsAppBundle()}
                className="cursor-pointer rounded-lg bg-[#25D366] px-4 py-1.5 text-xs font-semibold text-[#05050A] hover:opacity-95"
              >
                {pick(lang, "Save WhatsApp Settings", "व्हाट्सएप सेटिंग्स सहेजें")}
              </button>
              <button
                type="button"
                onClick={() => void resetWhatsAppBundle()}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-amber-400/50 hover:text-amber-300"
              >
                {pick(lang, "Reset Default", "डिफ़ॉल्ट रीसेट")}
              </button>
            </div>
          </div>
        </div>

        {mode === "settings" && (
          <div className="rounded-xl border border-[#00D4FF]/35 bg-[#0C0E18] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#00D4FF]/35 bg-[#00D4FF]/10 text-[#00D4FF]">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F4F6FB]">
                    {pick(
                      lang,
                      "UPI Payments & Official QR Code",
                      "UPI भुगतान और आधिकारिक QR कोड"
                    )}
                  </h3>
                  <p className="text-xs text-[#98A0B8]">
                    {pick(
                      lang,
                      "Controls /payment page, invoice QR modal, UPI ID, instructions, and Pay Now visibility.",
                      "/payment पेज, चालान QR मॉडल, UPI आईडी, निर्देश और Pay Now बटन नियंत्रण।"
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={upiEnabled}
                  onClick={() =>
                    void toggleUpiBoolean("upi_enabled", upiEnabled, "UPI Payments")
                  }
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    upiEnabled
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                      : "border-rose-400/40 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      upiEnabled ? "bg-emerald-400" : "bg-rose-400"
                    }`}
                  />
                  {upiEnabled
                    ? pick(lang, "UPI Enabled", "UPI सक्रिय")
                    : pick(lang, "UPI Disabled", "UPI निष्क्रिय")}
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={upiPayBtnVisible}
                  onClick={() =>
                    void toggleUpiBoolean(
                      "upi_pay_button_visible",
                      upiPayBtnVisible,
                      "Pay Now Buttons"
                    )
                  }
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    upiPayBtnVisible
                      ? "border-[#00D4FF]/50 bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "border-white/15 bg-white/5 text-[#98A0B8]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      upiPayBtnVisible ? "bg-[#00D4FF]" : "bg-[#98A0B8]"
                    }`}
                  />
                  {upiPayBtnVisible
                    ? pick(lang, "Pay Now Shown", "Pay Now दिखाई दे रहा")
                    : pick(lang, "Pay Now Hidden", "Pay Now छिपा हुआ")}
                </button>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Official QR Code Preview & Upload */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#05050A] p-4">
                <div className="flex items-start gap-4">
                  <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-white p-1.5">
                    {resolvedQrPreview && !qrPreviewFailed ? (
                      <img
                        src={resolvedQrPreview}
                        alt="Official UPI QR Code Preview"
                        referrerPolicy="no-referrer"
                        onError={() => setQrPreviewFailed(true)}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-lg bg-[#0C0E18] text-center text-[10px] text-[#98A0B8] p-1">
                        <QrCode className="h-5 w-5 text-[#00D4FF]" />
                        <span>{pick(lang, "QR unavailable", "QR उपलब्ध नहीं")}</span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-[#F4F6FB]">
                      {pick(lang, "Official QR Code Image", "आधिकारिक QR कोड इमेज")}
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#98A0B8]">
                      {pick(
                        lang,
                        "Upload PNG, JPG, or WEBP (max 5 MB). Immediately replaces QR on /payment and invoice modals.",
                        "PNG, JPG या WEBP अपलोड करें (अधिकतम 5 MB)। /payment और चालान पर तुरंत अपडेट होगा।"
                      )}
                    </p>
                    <p className="font-mono text-[10px] text-[#00D4FF] break-all">
                      {upiQrDraft}
                    </p>
                  </div>
                </div>

                <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingPhoto
                    ? pick(lang, "Uploading...", "अपलोड हो रहा है...")
                    : pick(lang, "Upload / Replace QR Code", "QR कोड अपलोड / बदलें")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingPhoto}
                    onChange={(e) =>
                      void handleImageFileUpload(e, "upi_qr", async (url) => {
                        setQrPreviewFailed(false);
                        setSettingDrafts((prev) => ({
                          ...prev,
                          upi_qr_image: { en: url, hi: url },
                        }));
                        const res = await fetch("/api/admin/settings/upi_qr_image", {
                          method: "PUT",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ valueEn: url, valueHi: url }),
                        });
                        if (res.ok) {
                          onMessage("Official UPI QR code uploaded and saved.");
                          onRefresh();
                        } else {
                          onMessage(
                            "QR uploaded, click Save on UPI QR Code Image URL to apply.",
                            true
                          );
                        }
                      })
                    }
                    className="hidden"
                  />
                </label>
              </div>

              {/* UPI ID & Bilingual Instructions */}
              <div className="lg:col-span-7 space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-[#98A0B8]">
                    {pick(lang, "Official UPI ID", "आधिकारिक UPI आईडी")}
                  </span>
                  <input
                    value={upiIdDraft}
                    onChange={(e) =>
                      setSettingDrafts((prev) => ({
                        ...prev,
                        upi_id: { en: e.target.value, hi: e.target.value },
                      }))
                    }
                    placeholder="8016252377@ybl"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs">
                    <span className="text-[#98A0B8]">
                      {pick(lang, "Payment Instructions (English)", "भुगतान निर्देश (अंग्रेज़ी)")}
                    </span>
                    <textarea
                      rows={3}
                      value={upiInstrEnDraft}
                      onChange={(e) =>
                        setSettingDrafts((prev) => ({
                          ...prev,
                          upi_instructions: {
                            en: e.target.value,
                            hi: upiInstrHiDraft,
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[#98A0B8]">
                      {pick(lang, "Payment Instructions (Hindi)", "भुगतान निर्देश (हिंदी)")}
                    </span>
                    <textarea
                      rows={3}
                      value={upiInstrHiDraft}
                      onChange={(e) =>
                        setSettingDrafts((prev) => ({
                          ...prev,
                          upi_instructions: {
                            en: upiInstrEnDraft,
                            hi: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-[#98A0B8]">
                    {pick(
                      lang,
                      "Invoices never auto-mark Paid. Status stays Pending until admin verifies UTR.",
                      "चालान स्वतः Paid नहीं होते। UTR सत्यापन तक स्थिति Pending रहती है।"
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void saveUpiBundle()}
                      className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-1.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
                    >
                      {pick(lang, "Save UPI Settings", "UPI सेटिंग्स सहेजें")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void resetUpiBundle()}
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-amber-400/50 hover:text-amber-300"
                    >
                      {pick(lang, "Reset Defaults", "डिफ़ॉल्ट रीसेट")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === "settings" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#00D4FF]/25 bg-[#00D4FF]/5 px-4 py-3 text-xs text-[#98A0B8]">
            Structured visual blocks (Home Process Steps, Studio Images, Services Tech Stack, Contact Form Labels, and Pricing Estimator Rates) are edited safely without raw JSON in{" "}
            <strong className="text-[#00D4FF]">Nav, Blog &amp; FAQ → Site Blocks</strong>.
          </div>
          {settings
            .filter(
              (s) =>
                !(Object.values(STRUCTURED_SETTING_KEYS) as string[]).includes(s.key)
            )
            .map((s) => {
            const draft = settingDrafts[s.key] || { en: s.valueEn, hi: s.valueHi };
            const isMultiline = multilineKeys.has(s.key);
            const isBooleanSetting =
              s.key === "whatsapp_floating_enabled" ||
              s.key === "upi_enabled" ||
              s.key === "upi_pay_button_visible";
            return (
              <div key={s.key} className="rounded-xl border border-white/10 bg-[#0C0E18] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#F4F6FB]">{s.labelEn}</span>
                    {s.key === "business_address" && (
                      <p className="mt-0.5 text-[11px] text-[#00D4FF]">
                        Updates MD SHAHBAZ Digital Business Card (plus PNG &amp; PDF downloads), Contact Page, and Footer.
                      </p>
                    )}
                  </div>
                  <span className="text-[#98A0B8]">{s.group}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {isBooleanSetting ? (
                    <select
                      value={
                        ["false", "0", "off", "no", "disabled"].includes(
                          draft.en.trim().toLowerCase()
                        )
                          ? "false"
                          : "true"
                      }
                      onChange={(e) =>
                        setSettingDrafts((prev) => ({
                          ...prev,
                          [s.key]: { en: e.target.value, hi: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] sm:col-span-2"
                    >
                      <option value="true">Enabled (Visible on all pages)</option>
                      <option value="false">Disabled (Hidden from public pages)</option>
                    </select>
                  ) : isMultiline ? (
                    <>
                      <textarea
                        rows={3}
                        value={draft.en}
                        onChange={(e) =>
                          setSettingDrafts((prev) => ({
                            ...prev,
                            [s.key]: { ...draft, en: e.target.value },
                          }))
                        }
                        placeholder="English value"
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <textarea
                        rows={3}
                        value={draft.hi}
                        onChange={(e) =>
                          setSettingDrafts((prev) => ({
                            ...prev,
                            [s.key]: { ...draft, hi: e.target.value },
                          }))
                        }
                        placeholder="Hindi value"
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                    </>
                  ) : (
                    <>
                      <input
                        value={draft.en}
                        onChange={(e) =>
                          setSettingDrafts((prev) => ({
                            ...prev,
                            [s.key]: { ...draft, en: e.target.value },
                          }))
                        }
                        placeholder="English value"
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <input
                        value={draft.hi}
                        onChange={(e) =>
                          setSettingDrafts((prev) => ({
                            ...prev,
                            [s.key]: { ...draft, hi: e.target.value },
                          }))
                        }
                        placeholder="Hindi value"
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void saveSetting(s)}
                    className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-1.5 text-xs font-semibold text-[#05050A]"
                  >
                    Save
                  </button>
                  {settingDrafts[s.key] && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettingDrafts((prev) => {
                          const next = { ...prev };
                          delete next[s.key];
                          return next;
                        })
                      }
                      className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
                    >
                      Discard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void resetSettingToDefault(s)}
                    className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-amber-400/50 hover:text-amber-300"
                  >
                    Reset Default
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>
    );
  }

  if (mode === "catalog") {
    const activeServices =
      catalogMode === "draft" && draftServices ? draftServices : services;
    const activePricingPlans =
      catalogMode === "draft" && draftPricingPlans ? draftPricingPlans : pricingPlans;
    return (
      <div className="space-y-8">
        {/* Draft / Preview / Publish Toolbar for Services & Pricing */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0E18] px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#F4F6FB]">Editing Mode:</span>
            <div className="inline-flex rounded-lg border border-white/15 bg-[#05050A] p-0.5">
              <button
                type="button"
                onClick={() => setCatalogMode("live")}
                className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-medium ${
                  catalogMode === "live"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setCatalogMode("draft")}
                className={`cursor-pointer rounded-md px-3 py-1 text-[11px] font-medium ${
                  catalogMode === "draft"
                    ? "bg-amber-400 text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                Draft Mode
              </button>
            </div>
            {draftStatus?.hasUnpublishedChanges && (
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                Unpublished Draft Changes
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onPreviewDraft && (
              <button
                type="button"
                onClick={onPreviewDraft}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Draft
              </button>
            )}
            {draftStatus?.hasUnpublishedChanges && (
              <>
                <button
                  type="button"
                  onClick={() => void discardCmsDraftNow()}
                  className="cursor-pointer rounded-lg border border-rose-500/30 px-3 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/10"
                >
                  Discard Draft
                </button>
                <button
                  type="button"
                  onClick={() => void publishCmsDraftNow()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-[11px] font-semibold text-[#05050A]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Publish Live
                </button>
              </>
            )}
          </div>
        </div>

        {/* Services Catalog */}
        <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F6FB]">Services Catalog</h2>
              <p className="text-[11px] text-[#98A0B8]">
                {editingSrvId
                  ? "Editing existing service — update fields and click Save Changes."
                  : "Add a new service or click Edit on any row to update it inline."}
              </p>
            </div>
            {editingSrvId && (
              <button
                type="button"
                onClick={resetServiceForm}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              placeholder="Service title (EN)"
              value={srvTitleEn}
              onChange={(e) => setSrvTitleEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Service title (HI)"
              value={srvTitleHi}
              onChange={(e) => setSrvTitleHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              type="number"
              min="0"
              placeholder="Starting INR"
              value={srvPrice}
              onChange={(e) => setSrvPrice(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Summary (EN)"
              value={srvSummaryEn}
              onChange={(e) => setSrvSummaryEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Summary (HI)"
              value={srvSummaryHi}
              onChange={(e) => setSrvSummaryHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Timeline label (EN, e.g., 2–4 weeks)"
              value={srvTimelineEn}
              onChange={(e) => setSrvTimelineEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Timeline label (HI)"
              value={srvTimelineHi}
              onChange={(e) => setSrvTimelineHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              rows={3}
              placeholder="Deliverables EN (one per line)"
              value={srvDeliverablesEn}
              onChange={(e) => setSrvDeliverablesEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <textarea
              rows={3}
              placeholder="Deliverables HI (one per line)"
              value={srvDeliverablesHi}
              onChange={(e) => setSrvDeliverablesHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#98A0B8]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={srvIsFeatured}
                onChange={(e) => setSrvIsFeatured(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Featured on Home
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={srvIsActive}
                onChange={(e) => setSrvIsActive(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Active / Published
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void saveService()}
              className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
            >
              {editingSrvId ? "Save Service Changes" : "Add Service"}
            </button>
            {editingSrvId && (
              <button
                type="button"
                onClick={resetServiceForm}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                Reset
              </button>
            )}
          </div>

          <div className="divide-y divide-white/10 border-t border-white/10 pt-3">
            {activeServices.map((s) => (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs ${
                  editingSrvId === s.id ? "rounded-lg bg-[#00D4FF]/5 px-2 ring-1 ring-[#00D4FF]/30" : ""
                }`}
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#F4F6FB]">{s.titleEn}</span>{" "}
                  <span className="font-mono text-[#00D4FF]">{formatINR(s.startingPriceInr)}</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-[#98A0B8]">
                    {s.timelineLabelEn && <span>{s.timelineLabelEn}</span>}
                    {s.isFeatured && <span className="text-amber-300">Featured</span>}
                    {!s.isActive && <span className="text-rose-300">Hidden</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditService(s)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                    aria-label={`Edit ${s.titleEn}`}
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        endpoint: `/api/admin/services/${s.id}${catalogMode === "draft" ? "?mode=draft" : ""}`,
                        label: s.titleEn,
                      })
                    }
                    className="cursor-pointer rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    aria-label={`Delete ${s.titleEn}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pricing Plans */}
        <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F4F6FB]">INR Pricing Plans</h2>
              <p className="text-[11px] text-[#98A0B8]">
                {editingPlanId
                  ? "Editing existing pricing plan — update fields and click Save Changes."
                  : "Add a new plan or click Edit on any row to update it inline."}
              </p>
            </div>
            {editingPlanId && (
              <button
                type="button"
                onClick={resetPlanForm}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              placeholder="Plan name (EN)"
              value={planNameEn}
              onChange={(e) => setPlanNameEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Plan name (HI)"
              value={planNameHi}
              onChange={(e) => setPlanNameHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              type="number"
              min="0"
              placeholder="Price INR"
              value={planPrice}
              onChange={(e) => setPlanPrice(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
            />
            <select
              value={planBillingCycle}
              onChange={(e) => setPlanBillingCycle(e.target.value as BillingCycle)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            >
              <option value="ONE_TIME">One-Time</option>
              <option value="MONTHLY">Monthly</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Target audience (EN)"
              value={planAudienceEn}
              onChange={(e) => setPlanAudienceEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Target audience (HI)"
              value={planAudienceHi}
              onChange={(e) => setPlanAudienceHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Delivery estimate (EN, e.g., 10–14 days)"
              value={planDeliveryEn}
              onChange={(e) => setPlanDeliveryEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              placeholder="Delivery estimate (HI)"
              value={planDeliveryHi}
              onChange={(e) => setPlanDeliveryHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              rows={3}
              placeholder="Features EN (one per line)"
              value={planFeaturesEn}
              onChange={(e) => setPlanFeaturesEn(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <textarea
              rows={3}
              placeholder="Features HI (one per line)"
              value={planFeaturesHi}
              onChange={(e) => setPlanFeaturesHi(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#98A0B8]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planIsPlaceholderPrice}
                onChange={(e) => setPlanIsPlaceholderPrice(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Mark as Placeholder Price
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planIsPopular}
                onChange={(e) => setPlanIsPopular(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Highlight as Popular
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planIsActive}
                onChange={(e) => setPlanIsActive(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Active / Published
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void savePlan()}
              className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
            >
              {editingPlanId ? "Save Plan Changes" : "Add Pricing Plan"}
            </button>
            {editingPlanId && (
              <button
                type="button"
                onClick={resetPlanForm}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                Reset
              </button>
            )}
          </div>

          <div className="divide-y divide-white/10 border-t border-white/10 pt-3">
            {activePricingPlans.map((p) => (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs ${
                  editingPlanId === p.id ? "rounded-lg bg-[#00D4FF]/5 px-2 ring-1 ring-[#00D4FF]/30" : ""
                }`}
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#F4F6FB]">{p.nameEn}</span>{" "}
                  <span className="font-mono text-[#00D4FF]">{formatINR(p.priceInr)}</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-[#98A0B8]">
                    <span>{p.billingCycle}</span>
                    {p.isPopular && <span className="text-amber-300">Popular</span>}
                    {p.isPlaceholderPrice && <span className="text-[#C4B5FD]">Placeholder</span>}
                    {!p.isActive && <span className="text-rose-300">Hidden</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditPlan(p)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                    aria-label={`Edit ${p.nameEn}`}
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        endpoint: `/api/admin/pricing/${p.id}${catalogMode === "draft" ? "?mode=draft" : ""}`,
                        label: p.nameEn,
                      })
                    }
                    className="cursor-pointer rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    aria-label={`Delete ${p.nameEn}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {deleteTarget && (
          <ConfirmDialog
            lang={lang}
            title="Delete Catalog Item?"
            message={`Permanently remove "${deleteTarget.label}"? This cannot be undone.`}
            confirmLabel="Delete"
            cancelLabel="Cancel"
            danger
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => {
              const target = deleteTarget;
              setDeleteTarget(null);
              void deleteItem(target.endpoint, target.label);
            }}
          />
        )}
      </div>
    );
  }

  const completedProjectsList = portfolio.filter(
    (item) =>
      Boolean(item.isCompletedProject) ||
      (!item.isConceptDemo && (!item.demoType || item.demoType === "EXTERNAL"))
  );

  const filteredPortfolio = portfolio.filter((item) => {
    const isCompleted =
      Boolean(item.isCompletedProject) ||
      (!item.isConceptDemo && (!item.demoType || item.demoType === "EXTERNAL"));
    const typeOk =
      pfTypeFilter === "ALL"
        ? true
        : pfTypeFilter === "COMPLETED"
          ? isCompleted
          : (item.demoType || "EXTERNAL") === pfTypeFilter;
    const q = pfSearch.trim().toLowerCase();
    const qOk =
      !q ||
      item.titleEn.toLowerCase().includes(q) ||
      (item.customerName || "").toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.projectCategory || "").toLowerCase().includes(q) ||
      (item.demoKey || "").toLowerCase().includes(q);
    return typeOk && qOk;
  });

  const coverPresets = [
    { label: "Corporate/SaaS", url: DEMO_COVER_IMAGES.corporateSaas },
    { label: "E-Commerce", url: DEMO_COVER_IMAGES.ecommerceRetail },
    { label: "Hospitality", url: DEMO_COVER_IMAGES.hospitalityFood },
    { label: "Real Estate", url: DEMO_COVER_IMAGES.realestateTravel },
    { label: "Arcade Games", url: DEMO_COVER_IMAGES.arcadeGames },
    { label: "Mobile Apps", url: DEMO_COVER_IMAGES.mobileApps },
  ];

  const publishedCompletedCount = completedProjectsList.filter(
    (p) => p.isPublished && (!p.projectStatus || p.projectStatus === "PUBLISHED")
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Action Bar & Summary */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-5">
        <div className="flex flex-col gap-4 rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
              Portfolio CMS — Completed Projects &amp; 32 Demos
            </h2>
            <p className="mt-1 text-xs text-[#98A0B8]">
              Add new client projects, edit details, upload screenshots or ZIP archives, and Publish / Unpublish entries directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={startNewProjectByUrl}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#8B5CF6]/60 bg-[#8B5CF6]/20 px-4 py-2.5 text-sm font-bold text-[#EDE9FE] shadow-lg shadow-[#8B5CF6]/15 transition-colors hover:border-[#8B5CF6] hover:bg-[#8B5CF6]/30"
            >
              <Link2 className="h-4 w-4 stroke-[2.25]" />
              <span>+ Add Project by URL</span>
            </button>
            <button
              type="button"
              onClick={startNewCompletedProject}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#00D4FF] px-5 py-2.5 text-sm font-bold text-[#05050A] shadow-lg shadow-[#00D4FF]/20 transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add New Completed Project</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-[#98A0B8]">
            Manage built-in concept demo thumbnails or restore defaults without affecting your completed projects:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={seedingDemos}
              onClick={() => void syncDemoThumbnails()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]/50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${seedingDemos ? "animate-spin" : ""}`} />
              Sync 32 Demo Thumbnails
            </button>
            <button
              type="button"
              disabled={seedingDemos}
              onClick={() => void restoreConceptDemos()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${seedingDemos ? "animate-spin" : ""}`} />
              Restore Missing Concept Demos
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-white/10 bg-[#05050A] px-3 py-2.5">
            <p className="text-[11px] text-[#98A0B8]">Completed Projects</p>
            <p className="font-mono mt-1 text-base font-bold tabular-nums text-[#F4F6FB]">
              {completedProjectsList.length}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#05050A] px-3 py-2.5">
            <p className="text-[11px] text-[#98A0B8]">Published Live</p>
            <p className="font-mono mt-1 text-base font-bold tabular-nums text-emerald-400">
              {publishedCompletedCount}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#05050A] px-3 py-2.5">
            <p className="text-[11px] text-[#98A0B8]">Private / Unpublished</p>
            <p className="font-mono mt-1 text-base font-bold tabular-nums text-amber-300">
              {Math.max(0, completedProjectsList.length - publishedCompletedCount)}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#05050A] px-3 py-2.5">
            <p className="text-[11px] text-[#98A0B8]">Concept Demos</p>
            <p className="font-mono mt-1 text-base font-bold tabular-nums text-[#00D4FF]">
              {portfolio.length - completedProjectsList.length}
            </p>
          </div>
        </div>
      </div>

      {/* Add / Edit Completed Project & Portfolio Upload Form */}
      {pfFormOpen && (
        <div
          ref={pfFormRef}
          className="scroll-mt-6 rounded-xl border border-[#00D4FF]/35 bg-[#0C0E18] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                {editingPfId
                  ? `Edit Project: ${pfTitleEn || "Portfolio Item"}`
                  : pfUrlMode
                    ? "Add Completed Project by Website URL"
                    : "Upload New Completed Project"}
              </h3>
              <p className="text-xs text-[#98A0B8]">
                {pfUrlMode
                  ? "Paste any customer website URL to auto-fetch its title & preview image, or fill details manually. Private/unpublished items stay hidden."
                  : "Private, Unpublished, or Internal Completed records stay completely hidden from visitors."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!editingPfId && (
                <button
                  type="button"
                  onClick={() => setPfUrlMode((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  {pfUrlMode ? "Switch to Full Upload Form" : "Switch to Quick URL Mode"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetPortfolioForm(true);
                  setPfUrlMode(false);
                  setPfFormOpen(false);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          {pfUrlMode ? (
            <div className="space-y-4">
              {/* 1. Project Website URL (Required) + Secure Metadata Fetch + Live Preview Link */}
              <div className="rounded-xl border border-[#8B5CF6]/35 bg-[#05050A] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#F4F6FB]">
                    1. Project Website URL <span className="text-rose-400">*</span>
                  </label>
                  {safeHref(normalizeWebsiteUrl(pfUrl)) && (
                    <a
                      href={safeHref(normalizeWebsiteUrl(pfUrl))!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3 py-1 text-[11px] font-bold text-[#05050A] hover:opacity-90"
                    >
                      <ExternalLink className="h-3 w-3" />
                      View Live Website
                    </a>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    required
                    placeholder="https://customer-website.com"
                    value={pfUrl}
                    onChange={(e) => setPfUrl(e.target.value)}
                    onBlur={() => {
                      if (pfUrl.trim() && !pfTitleEn.trim() && !pfFetchingMeta) {
                        void fetchProjectUrlMetadata(pfUrl, true);
                      }
                    }}
                    className="flex-1 rounded-lg border border-white/20 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={pfFetchingMeta}
                    onClick={() => void fetchProjectUrlMetadata()}
                    className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#00D4FF]/50 bg-[#00D4FF]/15 px-4 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/25 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${pfFetchingMeta ? "animate-spin" : ""}`} />
                    <span>{pfFetchingMeta ? "Fetching Preview..." : "Auto-Fetch Title & Preview"}</span>
                  </button>
                </div>
                {pfMetaFetchStatus && (
                  <p
                    className={`text-[11px] ${
                      pfMetaFetchStatus.ok ? "text-emerald-300" : "text-amber-300"
                    }`}
                  >
                    {pfMetaFetchStatus.message}
                  </p>
                )}
              </div>

              {/* 2, 3, 4: Project Name, Customer/Business Name, Project Category */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    2. Project Name
                  </label>
                  <input
                    placeholder="Auto-fetched or enter manually"
                    value={pfTitleEn}
                    onChange={(e) => setPfTitleEn(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    3. Customer / Business Name
                  </label>
                  <input
                    placeholder="e.g., Apex Diagnostics Pvt. Ltd."
                    value={pfCustomerName}
                    onChange={(e) => setPfCustomerName(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    4. Project Category
                  </label>
                  <select
                    value={pfProjectCategory}
                    onChange={(e) => {
                      const val = e.target.value as CompletedProjectCategory;
                      setPfProjectCategory(val);
                      setPfCategory(val);
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  >
                    <option value="Website">Website</option>
                    <option value="App">App</option>
                    <option value="Game">Game</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* 5. Project Description */}
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                  5. Project Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Describe the live project, goals, features built, or leave brief summary..."
                  value={pfSummaryEn}
                  onChange={(e) => setPfSummaryEn(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </div>

              {/* 6, 7, 9: Project Price (INR), Completion Date, Publish / Unpublish */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    6. Project Price (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g., 45000"
                    value={pfPriceInr}
                    onChange={(e) => setPfPriceInr(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F6FB]"
                  />
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#98A0B8]">
                    <input
                      type="checkbox"
                      checked={pfShowPricePublicly}
                      onChange={(e) => setPfShowPricePublicly(e.target.checked)}
                      className="accent-[#00D4FF]"
                    />
                    Show price publicly on site
                  </label>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    7. Completion Date
                  </label>
                  <input
                    type="date"
                    value={pfCompletionDate}
                    onChange={(e) => setPfCompletionDate(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                    9. Publish / Unpublish Option
                  </label>
                  <select
                    value={pfProjectStatus}
                    onChange={(e) => {
                      const next = e.target.value as CompletedProjectStatus;
                      setPfProjectStatus(next);
                      setPfIsPublished(next === "PUBLISHED");
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  >
                    <option value="PUBLISHED">Publish (Visible on Our Completed Projects)</option>
                    <option value="UNPUBLISHED">Unpublish (Hidden Draft)</option>
                    <option value="PRIVATE">Private (Admin Only)</option>
                    <option value="COMPLETED">Completed (Internal Record)</option>
                  </select>
                </div>
              </div>

              {/* 8. Project Thumbnail/Image (Optional) */}
              <div className="space-y-2 rounded-lg border border-white/10 bg-[#05050A] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F4F6FB]">
                    8. Project Thumbnail / Image (Optional)
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingPhoto ? "Uploading..." : "Upload Image"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingPhoto}
                        onChange={(e) =>
                          void handleImageFileUpload(e, "portfolio_thumb", (url) => {
                            setPfThumbnailUrl(url);
                            onMessage("Project thumbnail uploaded.");
                          })
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPfMediaPickerTarget("thumbnail")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Media Library
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    placeholder="Auto-filled preview image URL, uploaded path, or leave blank"
                    value={pfThumbnailUrl}
                    onChange={(e) => setPfThumbnailUrl(e.target.value)}
                    className="min-w-0 w-full flex-1 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB] sm:w-auto sm:min-w-[220px]"
                  />
                  {safeAssetOrHttpUrl(pfThumbnailUrl) && (
                    <img
                      src={safeAssetOrHttpUrl(pfThumbnailUrl) || ""}
                      alt="Website preview thumbnail"
                      referrerPolicy="no-referrer"
                      className="h-12 w-20 rounded-md border border-white/15 object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void savePortfolioItem()}
                  className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
                >
                  {pfProjectStatus === "PUBLISHED" ? "Save & Publish Project" : "Save Project (Hidden)"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetPortfolioForm(true);
                    setPfUrlMode(false);
                    setPfFormOpen(false);
                  }}
                  className="cursor-pointer rounded-lg border border-white/20 px-4 py-2.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>

          {/* Entry Mode */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={pfIsCompletedProject}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPfIsCompletedProject(checked);
                  if (checked) {
                    setPfIsConceptDemo(false);
                    setPfDemoType("EXTERNAL");
                  }
                }}
                className="accent-[#00D4FF]"
              />
              Completed Client Project (Displays in "Our Completed Projects")
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
              <input
                type="checkbox"
                checked={pfIsFeatured}
                onChange={(e) => setPfIsFeatured(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Mark as Featured Project
            </label>
            {!pfIsCompletedProject && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                <input
                  type="checkbox"
                  checked={pfIsConceptDemo}
                  onChange={(e) => setPfIsConceptDemo(e.target.checked)}
                  className="accent-[#00D4FF]"
                />
                Label as Concept Demo
              </label>
            )}
          </div>

          {/* Row 1: Customer, Project Name EN, Project Name HI */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Customer / Business Name
              </label>
              <input
                placeholder="e.g., Apex Diagnostics Pvt. Ltd."
                value={pfCustomerName}
                onChange={(e) => setPfCustomerName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Name (EN) *
              </label>
              <input
                placeholder="e.g., Apex Health Booking Portal"
                value={pfTitleEn}
                onChange={(e) => setPfTitleEn(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Name (HI - Optional)
              </label>
              <input
                placeholder="Hindi title (defaults to EN)"
                value={pfTitleHi}
                onChange={(e) => setPfTitleHi(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
          </div>

          {/* Row 2: Category, Sub-Label, Status, Completion Date */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Category *
              </label>
              <select
                value={pfProjectCategory}
                onChange={(e) => {
                  const val = e.target.value as CompletedProjectCategory;
                  setPfProjectCategory(val);
                  if (!pfCategory || ["Website", "App", "Game", "Other"].includes(pfCategory)) {
                    setPfCategory(val);
                  }
                }}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              >
                <option value="Website">Website</option>
                <option value="App">App</option>
                <option value="Game">Game</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Display Label / Niche
              </label>
              <input
                placeholder="e.g., E-Commerce Website, SaaS App"
                value={pfCategory}
                onChange={(e) => setPfCategory(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Visibility / Status
              </label>
              <select
                value={pfProjectStatus}
                onChange={(e) => {
                  const next = e.target.value as CompletedProjectStatus;
                  setPfProjectStatus(next);
                  setPfIsPublished(next === "PUBLISHED");
                }}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              >
                <option value="PUBLISHED">Published (Visible Publicly)</option>
                <option value="COMPLETED">Completed (Internal / Not Published)</option>
                <option value="UNPUBLISHED">Unpublished (Hidden Draft)</option>
                <option value="PRIVATE">Private (Strict Admin Only)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Completion Date
              </label>
              <input
                type="date"
                value={pfCompletionDate}
                onChange={(e) => setPfCompletionDate(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
          </div>

          {/* Row 3: Live URL (with Auto-Fetch Preview), Demo/Preview URL, Price INR, Payment Status */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-[#98A0B8]">
                  Customer Project Live URL
                </label>
                {safeHref(normalizeWebsiteUrl(pfUrl)) && (
                  <a
                    href={safeHref(normalizeWebsiteUrl(pfUrl))!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#00D4FF] hover:underline"
                  >
                    Live Preview <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  placeholder="https://client-website.com"
                  value={pfUrl}
                  onChange={(e) => setPfUrl(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
                <button
                  type="button"
                  disabled={pfFetchingMeta || !pfUrl.trim()}
                  onClick={() => void fetchProjectUrlMetadata()}
                  title="Fetch website title & preview image"
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-2.5 py-2 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-40"
                >
                  <RefreshCw className={`h-3 w-3 ${pfFetchingMeta ? "animate-spin" : ""}`} />
                  Fetch
                </button>
              </div>
              {pfMetaFetchStatus && (
                <p
                  className={`mt-1 text-[10px] ${
                    pfMetaFetchStatus.ok ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {pfMetaFetchStatus.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Demo / Preview URL
              </label>
              <input
                placeholder="https://demo.client-website.com"
                value={pfDemoUrl}
                onChange={(e) => setPfDemoUrl(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Price (INR)
              </label>
              <input
                type="number"
                min={0}
                placeholder="e.g., 45000"
                value={pfPriceInr}
                onChange={(e) => setPfPriceInr(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Payment Status (Admin Only)
              </label>
              <select
                value={pfPaymentStatus}
                onChange={(e) => setPfPaymentStatus(e.target.value as CompletedPaymentStatus)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              >
                <option value="PAID">Paid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 rounded-lg border border-white/10 bg-[#05050A] px-4 py-2.5 text-xs text-[#F4F6FB]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={pfShowPricePublicly}
                onChange={(e) => setPfShowPricePublicly(e.target.checked)}
                className="accent-[#00D4FF]"
              />
              Show project INR price publicly on website & detail page
            </label>
            <span className="text-[11px] text-[#98A0B8]">
              (When unchecked, pricing stays private and is omitted from public API responses.)
            </span>
          </div>

          {/* Tech stack & Descriptions */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
              Technologies Used (comma-separated)
            </label>
            <input
              placeholder="React, TypeScript, Node.js, Tailwind CSS, Razorpay"
              value={pfStack}
              onChange={(e) => setPfStack(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Description (EN) *
              </label>
              <textarea
                rows={4}
                placeholder="Describe the project goals, delivered features, architecture, and outcomes..."
                value={pfSummaryEn}
                onChange={(e) => setPfSummaryEn(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                Project Description (HI - Optional)
              </label>
              <textarea
                rows={4}
                placeholder="Hindi description (defaults to EN)"
                value={pfSummaryHi}
                onChange={(e) => setPfSummaryHi(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
          </div>

          {/* Thumbnail Upload & Media Picker */}
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#05050A] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#F4F6FB]">Project Thumbnail</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhoto ? "Uploading..." : "Upload Thumbnail"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingPhoto}
                    onChange={(e) =>
                      void handleImageFileUpload(e, "portfolio_thumb", (url) => {
                        setPfThumbnailUrl(url);
                        onMessage("Project thumbnail uploaded.");
                      })
                    }
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPfMediaPickerTarget("thumbnail")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Media Library
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                placeholder="Thumbnail URL (https://... or /uploads/...)"
                value={pfThumbnailUrl}
                onChange={(e) => setPfThumbnailUrl(e.target.value)}
                className="min-w-0 w-full flex-1 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB] sm:w-auto sm:min-w-[220px]"
              />
              {safeAssetOrHttpUrl(pfThumbnailUrl) && (
                <img
                  src={safeAssetOrHttpUrl(pfThumbnailUrl) || ""}
                  alt="Thumbnail preview"
                  className="h-12 w-20 rounded-md border border-white/15 object-cover"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[#98A0B8]">Quick presets:</span>
              {coverPresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPfThumbnailUrl(preset.url)}
                  className={`cursor-pointer rounded border px-2 py-1 ${
                    pfThumbnailUrl === preset.url
                      ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "border-white/15 text-[#98A0B8] hover:text-[#F4F6FB]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Multiple Screenshots Uploader & Gallery Order */}
          <div className="space-y-3 rounded-lg border border-white/10 bg-[#05050A] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#F4F6FB]">
                  Project Screenshots Gallery ({pfScreenshots.length}/15)
                </p>
                <p className="text-[11px] text-[#98A0B8]">
                  Upload multiple screenshots or pick existing images from the Media Library.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-1.5 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhoto ? "Uploading..." : "Upload Screenshot(s)"}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingPhoto}
                    onChange={(e) => void handleMultipleScreenshotUpload(e)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPfMediaPickerTarget("screenshot")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Add from Media
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                placeholder="Paste screenshot URL (https://... or /uploads/...)"
                value={pfScreenshotInput}
                onChange={(e) => setPfScreenshotInput(e.target.value)}
                className="flex-1 rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = pfScreenshotInput.trim();
                  if (!clean) return;
                  if (!safeAssetOrHttpUrl(clean)) {
                    onMessage("Screenshot URL must be https:// or a valid uploaded/asset path.", true);
                    return;
                  }
                  setPfScreenshots((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
                  setPfScreenshotInput("");
                }}
                className="cursor-pointer rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                Add URL
              </button>
            </div>

            {pfScreenshots.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4">
                {pfScreenshots.map((shot, idx) => {
                  const safeShot = safeAssetOrHttpUrl(shot);
                  return (
                    <div
                      key={`${shot}-${idx}`}
                      className="overflow-hidden rounded-lg border border-white/15 bg-[#0C0E18]"
                    >
                      <div className="aspect-video w-full bg-[#05050A]">
                        {safeShot ? (
                          <img
                            src={safeShot}
                            alt={`Screenshot ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => {
                            setPfThumbnailUrl(shot);
                            onMessage("Set as main thumbnail.");
                          }}
                          className={`cursor-pointer truncate ${
                            pfThumbnailUrl === shot
                              ? "font-semibold text-[#00D4FF]"
                              : "text-[#98A0B8] hover:text-[#F4F6FB]"
                          }`}
                        >
                          {pfThumbnailUrl === shot ? "Cover" : "Set Cover"}
                        </button>
                        <div className="flex items-center gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPfScreenshots((prev) => {
                                  const next = [...prev];
                                  [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                  return next;
                                })
                              }
                              aria-label="Move screenshot earlier"
                              className="cursor-pointer rounded p-0.5 text-[#98A0B8] hover:text-[#F4F6FB]"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPfScreenshots((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove screenshot"
                            className="cursor-pointer rounded p-0.5 text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Project Deliverables / ZIP Files Uploader */}
          <div className="space-y-3 rounded-lg border border-white/10 bg-[#05050A] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#F4F6FB]">
                  Project Files & ZIP Archives (Admin Vault)
                </p>
                <p className="text-[11px] text-[#98A0B8]">
                  Upload source ZIP packages, handover PDFs, or spec documents (.zip, .pdf, .txt, .md, .csv, .json up to 11.5 MB). Protected & never exposed publicly.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3 py-1.5 text-[11px] font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/25">
                <FileArchive className="h-3.5 w-3.5" />
                <span>{pfUploadingFile ? "Uploading..." : "Upload Project File / ZIP"}</span>
                <input
                  type="file"
                  accept=".zip,.pdf,.txt,.md,.csv,.json"
                  disabled={pfUploadingFile}
                  onChange={(e) => void handleProjectFileUpload(e)}
                  className="hidden"
                />
              </label>
            </div>

            {pfProjectFiles.length > 0 && (
              <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0C0E18]">
                {pfProjectFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FolderOpen className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#F4F6FB]">{file.originalName}</p>
                        <p className="text-[10px] text-[#98A0B8]">
                          {formatBytes(file.sizeBytes)} · Uploaded {formatDate(file.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void downloadProjectFile(file)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] text-[#F4F6FB] hover:border-[#00D4FF]"
                      >
                        <Download className="h-3 w-3" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeProjectFile(file)}
                        className="cursor-pointer rounded border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/10"
                        aria-label={`Remove ${file.originalName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Concept Demo Mapping (when editing/adding Concept Demo) */}
          {!pfIsCompletedProject && (
            <div className="grid gap-3 rounded-lg border border-white/10 bg-[#05050A] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                  Demo Showcase Type
                </label>
                <select
                  value={pfDemoType}
                  onChange={(e) => {
                    const next = e.target.value as PortfolioDemoType;
                    setPfDemoType(next);
                    if (next === "EXTERNAL") setPfDemoKey("");
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB]"
                >
                  <option value="EXTERNAL">External / Custom Project</option>
                  <option value="WEBSITE">Interactive Website Demo</option>
                  <option value="GAME">Playable Game Demo</option>
                  <option value="APP">Interactive App Demo</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#98A0B8]">
                  Built-In Demo Key
                </label>
                {pfDemoType === "EXTERNAL" ? (
                  <input
                    disabled
                    value="Uses Live URL / Screenshots"
                    className="w-full rounded-lg border border-white/10 bg-[#0C0E18]/50 px-3 py-2 text-xs text-[#98A0B8]"
                  />
                ) : (
                  <select
                    value={pfDemoKey}
                    onChange={(e) => setPfDemoKey(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0C0E18] px-3 py-2 text-xs text-[#F4F6FB]"
                  >
                    <option value="">Select Demo Key...</option>
                    {DEMO_KEYS_BY_TYPE[pfDemoType].map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void savePortfolioItem()}
              className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2.5 text-xs font-semibold text-[#05050A] hover:opacity-90"
            >
              {editingPfId ? "Save Project Changes" : "Save & Upload Project"}
            </button>
            <button
              type="button"
              onClick={() => {
                resetPortfolioForm(true);
                setPfUrlMode(false);
                setPfFormOpen(false);
              }}
              className="cursor-pointer rounded-lg border border-white/20 px-4 py-2.5 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              Cancel
            </button>
          </div>
          </>
          )}
        </div>
      )}

      {/* Portfolio & Completed Projects List with Filter & Quick Management Actions */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F4F6FB]">
              Saved Projects &amp; Demos ({filteredPortfolio.length}/{portfolio.length})
            </h3>
            <p className="text-[11px] text-[#98A0B8]">
              Use Publish / Unpublish, Edit Project, or Delete Project on any item below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              placeholder="Search project, customer, key..."
              value={pfSearch}
              onChange={(e) => setPfSearch(e.target.value)}
              className="w-56 rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: `All (${portfolio.length})` },
              { id: "COMPLETED", label: `Completed Projects (${completedProjectsList.length})` },
              { id: "WEBSITE", label: "Website Demos" },
              { id: "GAME", label: "Game Demos" },
              { id: "APP", label: "App Demos" },
            ] as Array<{ id: "ALL" | "COMPLETED" | PortfolioDemoType; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPfTypeFilter(f.id)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                pfTypeFilter === f.id
                  ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                  : "border-white/15 bg-[#05050A] text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-white/10 border-t border-white/10">
          {filteredPortfolio.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#98A0B8]">
              No matching projects or demos found. Click &ldquo;Add New Completed Project&rdquo; above to upload one.
            </div>
          ) : (
            filteredPortfolio.map((item) => {
              const thumb = safeAssetOrHttpUrl(item.thumbnailUrl || "");
              const isCompleted =
                Boolean(item.isCompletedProject) ||
                (!item.isConceptDemo && (!item.demoType || item.demoType === "EXTERNAL"));
              const effectiveStatus =
                item.projectStatus || (item.isPublished ? "PUBLISHED" : "UNPUBLISHED");
              const isLivePublic = item.isPublished && effectiveStatus === "PUBLISHED";
              const isToggling = pfToggleId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 text-xs lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        className="h-12 w-20 shrink-0 rounded-md border border-white/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#05050A] text-[10px] text-[#98A0B8]">
                        <Eye className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-[#F4F6FB]">{item.titleEn}</p>
                        {item.isFeatured && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                            <Star className="h-3 w-3 fill-amber-300" />
                            Featured
                          </span>
                        )}
                        {item.isConceptDemo && (
                          <span className="text-[10px] font-medium text-amber-300">
                            · Concept Demo
                          </span>
                        )}
                        {isLivePublic ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            {effectiveStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-[#98A0B8]">
                        {isCompleted
                          ? `${item.customerName ? `${item.customerName} · ` : ""}${item.projectCategory || item.category}${item.completionDate ? ` · ${formatDate(item.completionDate)}` : ""}`
                          : `${item.demoType || "EXTERNAL"}${item.demoKey ? `:${item.demoKey}` : ""} · ${item.category}`}
                      </p>
                      {isCompleted && (
                        <p className="text-[11px] text-[#98A0B8]">
                          {typeof item.priceInr === "number"
                            ? `${formatINR(item.priceInr)} (${item.showPricePublicly ? "Public price" : "Private price"}) · `
                            : ""}
                          Payment: {item.paymentStatus || "PAID"}
                          {Array.isArray(item.screenshots) && item.screenshots.length > 0
                            ? ` · ${item.screenshots.length} screenshot${item.screenshots.length > 1 ? "s" : ""}`
                            : ""}
                          {Array.isArray(item.projectFiles) && item.projectFiles.length > 0
                            ? ` · ${item.projectFiles.length} file${item.projectFiles.length > 1 ? "s" : ""}`
                            : ""}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {safeHref(item.liveUrl || "") && (
                      <a
                        href={safeHref(item.liveUrl || "")!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>Live Preview</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => void togglePublishPortfolio(item)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                        isLivePublic
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                      }`}
                    >
                      {isLivePublic ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>{isToggling ? "Updating..." : "Unpublish"}</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{isToggling ? "Updating..." : "Publish"}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditPortfolio(item)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Project</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          endpoint: `/api/admin/portfolio/${item.id}`,
                          label: item.titleEn,
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                      aria-label={`Delete ${item.titleEn}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Project</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {pfMediaPickerTarget && (
        <MediaPickerModal
          token={token}
          title={
            pfMediaPickerTarget === "thumbnail"
              ? "Choose Project Thumbnail"
              : "Add Project Screenshot"
          }
          defaultTag="portfolio"
          acceptMedia="image"
          onSelect={(url) => {
            if (pfMediaPickerTarget === "thumbnail") {
              setPfThumbnailUrl(url);
            } else {
              setPfScreenshots((prev) => (prev.includes(url) ? prev : [...prev, url]));
              setPfThumbnailUrl((prev) => prev || url);
            }
            setPfMediaPickerTarget(null);
          }}
          onClose={() => setPfMediaPickerTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Project Entry?"
          message={`Permanently remove "${deleteTarget.label}" from the Portfolio database? This cannot be undone.`}
          confirmLabel="Delete Project"
          cancelLabel="Cancel"
          danger
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const target = deleteTarget;
            setDeleteTarget(null);
            void deleteItem(target.endpoint, target.label);
          }}
        />
      )}
    </div>
  );
}
