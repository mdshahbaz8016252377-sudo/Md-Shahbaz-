import { useState, type ChangeEvent } from "react";
import { ExternalLink, Eye, MessageCircle, Pencil, RefreshCw, Trash2, Upload } from "lucide-react";
import type {
  BillingCycle,
  CmsSection,
  Language,
  PortfolioDemoType,
  PortfolioItem,
  PricingPlan,
  ServiceItem,
  SiteSetting,
} from "../types";
import {
  formatINR,
  isSettingEnabled,
  pick,
  safeAssetOrHttpUrl,
  safeWhatsAppHref,
} from "../lib/format";
import { DEMO_COVER_IMAGES, DEMO_KEYS_BY_TYPE } from "../demos/demoRegistry";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminCmsPanelProps {
  mode: "cms" | "settings" | "whatsapp" | "catalog" | "portfolio";
  lang: Language;
  token: string;
  sections: CmsSection[];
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
  settings,
  services,
  pricingPlans,
  portfolio,
  onRefresh,
  onMessage,
}: AdminCmsPanelProps) {
  const [pageFilter, setPageFilter] = useState("all");
  const [editingSec, setEditingSec] = useState<CmsSection | null>(null);
  const [settingDrafts, setSettingDrafts] = useState<Record<string, { en: string; hi: string }>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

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

  // Portfolio form (create & edit)
  const [editingPfId, setEditingPfId] = useState<string | null>(null);
  const [pfTitleEn, setPfTitleEn] = useState("");
  const [pfTitleHi, setPfTitleHi] = useState("");
  const [pfCategory, setPfCategory] = useState("Web Platform");
  const [pfSummaryEn, setPfSummaryEn] = useState("");
  const [pfSummaryHi, setPfSummaryHi] = useState("");
  const [pfStack, setPfStack] = useState("React, TypeScript, Express");
  const [pfUrl, setPfUrl] = useState("");
  const [pfDemoType, setPfDemoType] = useState<PortfolioDemoType>("EXTERNAL");
  const [pfDemoKey, setPfDemoKey] = useState("");
  const [pfThumbnailUrl, setPfThumbnailUrl] = useState("");
  const [pfIsConceptDemo, setPfIsConceptDemo] = useState(false);
  const [pfIsPublished, setPfIsPublished] = useState(true);
  const [pfSearch, setPfSearch] = useState("");
  const [pfTypeFilter, setPfTypeFilter] = useState<"ALL" | PortfolioDemoType>("ALL");
  const [deleteTarget, setDeleteTarget] = useState<{ endpoint: string; label: string } | null>(null);
  const [seedingDemos, setSeedingDemos] = useState(false);

  async function saveSection() {
    if (!editingSec) return;
    const res = await fetch(`/api/admin/sections/${editingSec.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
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
      }),
    });
    if (res.ok) {
      onMessage(`Saved CMS section #${editingSec.sectionNumber}.`);
      setEditingSec(null);
      onRefresh();
    } else {
      const data = await res.json();
      onMessage(data.error || "Could not save section.", true);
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
      onMessage(editingSrvId ? "Service updated." : "Service added.");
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
      onMessage(editingPlanId ? "Pricing plan updated." : "Pricing plan added.");
      resetPlanForm();
      onRefresh();
    } else {
      const data = await res.json();
      onMessage(data.error || "Could not save pricing plan.", true);
    }
  }

  function resetPortfolioForm() {
    setEditingPfId(null);
    setPfTitleEn("");
    setPfTitleHi("");
    setPfCategory("Web Platform");
    setPfSummaryEn("");
    setPfSummaryHi("");
    setPfStack("React, TypeScript, Express");
    setPfUrl("");
    setPfDemoType("EXTERNAL");
    setPfDemoKey("");
    setPfThumbnailUrl("");
    setPfIsConceptDemo(false);
    setPfIsPublished(true);
  }

  function startEditPortfolio(item: PortfolioItem) {
    setEditingPfId(item.id);
    setPfTitleEn(item.titleEn);
    setPfTitleHi(item.titleHi);
    setPfCategory(item.category);
    setPfSummaryEn(item.summaryEn);
    setPfSummaryHi(item.summaryHi);
    setPfStack(item.techStack.join(", "));
    setPfUrl(item.liveUrl || "");
    setPfDemoType(item.demoType || "EXTERNAL");
    setPfDemoKey(item.demoKey || "");
    setPfThumbnailUrl(item.thumbnailUrl || "");
    setPfIsConceptDemo(Boolean(item.isConceptDemo));
    setPfIsPublished(item.isPublished);
  }

  async function savePortfolioItem() {
    const payload = {
      titleEn: pfTitleEn,
      titleHi: pfTitleHi || pfTitleEn,
      category: pfCategory,
      summaryEn: pfSummaryEn,
      summaryHi: pfSummaryHi || pfSummaryEn,
      techStack: pfStack.split(",").map((x) => x.trim()).filter(Boolean),
      liveUrl: pfUrl.trim(),
      isPlaceholder: false,
      isPublished: pfIsPublished,
      demoType: pfDemoType,
      demoKey: pfDemoType === "EXTERNAL" ? "" : pfDemoKey.trim(),
      thumbnailUrl: pfThumbnailUrl.trim(),
      screenshots: pfThumbnailUrl.trim() ? [pfThumbnailUrl.trim()] : [],
      isConceptDemo: pfIsConceptDemo,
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
      resetPortfolioForm();
      onMessage(editingPfId ? "Portfolio item updated." : "Portfolio item published.");
      onRefresh();
    } else {
      const data = await res.json();
      onMessage(data.error || "Could not save portfolio item.", true);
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
    const visibleList =
      pageFilter === "all"
        ? sections
        : sections.filter((s) => s.page === pageFilter);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F4F6FB]">
              {pick(lang, "Bilingual CMS — All 29 Planned Sections", "द्विभाषी CMS — सभी 29 नियोजित सेक्शन")}
            </h2>
            <p className="text-xs text-[#98A0B8]">
              {pick(lang, "Edit English & Hindi copy, reorder, or toggle visibility live.", "अंग्रेजी और हिंदी सामग्री संपादित करें या दृश्यता बदलें।")}
            </p>
          </div>
          <select
            value={pageFilter}
            onChange={(e) => setPageFilter(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="all">All Pages (29)</option>
            <option value="home">Home (1–12)</option>
            <option value="services">Services (13–16)</option>
            <option value="portfolio">Portfolio (17–18)</option>
            <option value="pricing">Pricing (19–22)</option>
            <option value="about">About (23–25)</option>
            <option value="contact">Contact (26–27)</option>
            <option value="portal">Portal (28–29)</option>
          </select>
        </div>

        {editingSec && (
          <div className="rounded-xl border border-[#00D4FF]/50 bg-[#0C0E18] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-semibold text-[#F4F6FB]">
                #{editingSec.sectionNumber} · {editingSec.page} · {editingSec.key}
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
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Body (English)</span>
                <textarea
                  rows={3}
                  value={editingSec.bodyEn}
                  onChange={(e) => setEditingSec({ ...editingSec, bodyEn: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Body (Hindi)</span>
                <textarea
                  rows={3}
                  value={editingSec.bodyHi}
                  onChange={(e) => setEditingSec({ ...editingSec, bodyHi: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                />
              </label>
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
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void saveSection()}
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save Section
              </button>
              <button
                type="button"
                onClick={() => setEditingSec(null)}
                className="cursor-pointer rounded-lg border border-white/20 px-4 py-2 text-xs text-[#98A0B8]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
          {visibleList.map((sec) => (
            <div key={sec.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs text-[#98A0B8]">
                  <span className="font-mono tabular-nums text-[#00D4FF]">
                    #{String(sec.sectionNumber).padStart(2, "0")}
                  </span>{" "}
                  · {sec.page} · {sec.isVisible ? "Visible" : "Hidden"}
                </p>
                <p className="text-sm font-medium text-[#F4F6FB] truncate">
                  {pick(lang, sec.titleEn, sec.titleHi)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSec({ ...sec })}
                className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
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
        <div className="space-y-3">
          {settings.map((s) => {
            const draft = settingDrafts[s.key] || { en: s.valueEn, hi: s.valueHi };
            const isMultiline = multilineKeys.has(s.key);
            const isBooleanSetting = s.key === "whatsapp_floating_enabled";
            return (
              <div key={s.key} className="rounded-xl border border-white/10 bg-[#0C0E18] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F4F6FB]">{s.labelEn}</span>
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
    return (
      <div className="space-y-8">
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
            {services.map((s) => (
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
                        endpoint: `/api/admin/services/${s.id}`,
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
            {pricingPlans.map((p) => (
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
                        endpoint: `/api/admin/pricing/${p.id}`,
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

  const filteredPortfolio = portfolio.filter((item) => {
    const typeOk =
      pfTypeFilter === "ALL" || (item.demoType || "EXTERNAL") === pfTypeFilter;
    const q = pfSearch.trim().toLowerCase();
    const qOk =
      !q ||
      item.titleEn.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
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

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
              {editingPfId ? "Edit Portfolio / Concept Demo" : "Add Portfolio Item or Concept Demo"}
            </h2>
            <p className="text-xs text-[#98A0B8]">
              Edit titles, replace thumbnails or screenshots, toggle Concept Demo status, or add real client projects.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={seedingDemos}
              onClick={() => void syncDemoThumbnails()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]/50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${seedingDemos ? "animate-spin" : ""}`} />
              Sync 32 Demo Thumbnails
            </button>
            <button
              type="button"
              disabled={seedingDemos}
              onClick={() => void restoreConceptDemos()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-2 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${seedingDemos ? "animate-spin" : ""}`} />
              Restore Missing Concept Demos
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="Title (EN)"
            value={pfTitleEn}
            onChange={(e) => setPfTitleEn(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <input
            placeholder="Title (HI)"
            value={pfTitleHi}
            onChange={(e) => setPfTitleHi(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <input
            placeholder="Category"
            value={pfCategory}
            onChange={(e) => setPfCategory(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <textarea
            rows={2}
            placeholder="Summary (EN)"
            value={pfSummaryEn}
            onChange={(e) => setPfSummaryEn(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <textarea
            rows={2}
            placeholder="Summary (HI)"
            value={pfSummaryHi}
            onChange={(e) => setPfSummaryHi(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <input
            placeholder="Tech stack (comma separated)"
            value={pfStack}
            onChange={(e) => setPfStack(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <input
            placeholder="Live URL (https://... for real projects)"
            value={pfUrl}
            onChange={(e) => setPfUrl(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={pfDemoType}
            onChange={(e) => {
              const next = e.target.value as PortfolioDemoType;
              setPfDemoType(next);
              if (next === "EXTERNAL") setPfDemoKey("");
            }}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="EXTERNAL">External / Real Client Project</option>
            <option value="WEBSITE">Interactive Website Demo</option>
            <option value="GAME">Playable Game Demo</option>
            <option value="APP">Interactive App Demo</option>
          </select>

          {pfDemoType === "EXTERNAL" ? (
            <input
              disabled
              value="Uses external Live URL"
              className="rounded-lg border border-white/10 bg-[#05050A]/50 px-3 py-2 text-xs text-[#98A0B8]"
            />
          ) : (
            <select
              value={pfDemoKey}
              onChange={(e) => setPfDemoKey(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            >
              <option value="">Select Demo Key...</option>
              {DEMO_KEYS_BY_TYPE[pfDemoType].map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          )}

          <div className="flex gap-2">
            <input
              placeholder="Thumbnail URL (https://... or /uploads/...)"
              value={pfThumbnailUrl}
              onChange={(e) => setPfThumbnailUrl(e.target.value)}
              className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-2 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingPhoto ? "..." : "Upload"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingPhoto}
                onChange={(e) =>
                  void handleImageFileUpload(e, "portfolio_thumb", (url) => {
                    setPfThumbnailUrl(url);
                    onMessage("Thumbnail uploaded.");
                  })
                }
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-[#98A0B8]">Quick thumbnail presets:</span>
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

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#F4F6FB]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={pfIsConceptDemo}
              onChange={(e) => setPfIsConceptDemo(e.target.checked)}
              className="accent-[#00D4FF]"
            />
            Label as Concept Demo
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={pfIsPublished}
              onChange={(e) => setPfIsPublished(e.target.checked)}
              className="accent-[#00D4FF]"
            />
            Published on public site
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void savePortfolioItem()}
            className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
          >
            {editingPfId ? "Save Changes" : "Publish Portfolio Item"}
          </button>
          {editingPfId && (
            <button
              type="button"
              onClick={resetPortfolioForm}
              className="cursor-pointer rounded-lg border border-white/20 px-4 py-2 text-xs text-[#98A0B8]"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </div>

      {/* Portfolio List with Filter & Safe Delete */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-[#F4F6FB]">
            Portfolio Entries ({filteredPortfolio.length}/{portfolio.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pfTypeFilter}
              onChange={(e) => setPfTypeFilter(e.target.value as "ALL" | PortfolioDemoType)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
            >
              <option value="ALL">All Types</option>
              <option value="WEBSITE">Websites</option>
              <option value="GAME">Games</option>
              <option value="APP">Apps</option>
              <option value="EXTERNAL">External / Client</option>
            </select>
            <input
              placeholder="Search title, category, key..."
              value={pfSearch}
              onChange={(e) => setPfSearch(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB]"
            />
          </div>
        </div>

        <div className="divide-y divide-white/10 border-t border-white/10">
          {filteredPortfolio.map((item) => {
            const thumb = safeAssetOrHttpUrl(item.thumbnailUrl || "");
            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                <div className="flex min-w-0 items-center gap-3">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt=""
                      className="h-10 w-16 shrink-0 rounded border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded border border-white/10 bg-[#05050A] text-[10px] text-[#98A0B8]">
                      <Eye className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#F4F6FB]">
                      {item.titleEn}
                      {item.isConceptDemo && (
                        <span className="ml-2 rounded border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Concept Demo
                        </span>
                      )}
                      {!item.isPublished && (
                        <span className="ml-2 rounded border border-white/20 px-1.5 py-0.5 text-[10px] text-[#98A0B8]">
                          Hidden
                        </span>
                      )}
                    </p>
                    <p className="text-[#98A0B8]">
                      {item.demoType || "EXTERNAL"}
                      {item.demoKey ? `:${item.demoKey}` : ""} · {item.category}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditPortfolio(item)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        endpoint: `/api/admin/portfolio/${item.id}`,
                        label: item.titleEn,
                      })
                    }
                    className="cursor-pointer rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    aria-label={`Delete ${item.titleEn}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Portfolio Entry?"
          message={`Permanently remove "${deleteTarget.label}" from the Portfolio CMS? This cannot be undone.`}
          confirmLabel="Delete Entry"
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
