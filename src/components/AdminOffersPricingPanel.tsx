import { useState, type FormEvent } from "react";
import { BadgePercent, Eye, Pencil, Plus, Tag, TicketPercent, Trash2, X } from "lucide-react";
import type {
  CmsDraftStatus,
  CouponRecord,
  DiscountType,
  Language,
  OfferRecord,
  PricingPlan,
  ServiceItem,
} from "../types";
import { formatINR, pick } from "../lib/format";
import { computeOfferDiscountInr, formatOfferBadge, isOfferActive } from "../lib/offers";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminOffersPricingPanelProps {
  lang: Language;
  token: string;
  offers: OfferRecord[];
  coupons: CouponRecord[];
  draftOffers?: OfferRecord[] | null;
  draftCoupons?: CouponRecord[] | null;
  draftStatus?: CmsDraftStatus;
  onPreviewDraft?: () => void;
  services: ServiceItem[];
  pricingPlans: PricingPlan[];
  onOpenCatalog: () => void;
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

const EMPTY_OFFER = {
  titleEn: "",
  titleHi: "",
  badgeEn: "",
  badgeHi: "",
  bannerTextEn: "",
  bannerTextHi: "",
  discountType: "PERCENTAGE" as DiscountType,
  discountValue: 15,
  appliesTo: "ALL" as OfferRecord["appliesTo"],
  targetIds: [] as string[],
  startDate: "",
  endDate: "",
  showTopBanner: true,
  isActive: true,
};

const EMPTY_COUPON = {
  code: "",
  descriptionEn: "",
  descriptionHi: "",
  discountType: "PERCENTAGE" as DiscountType,
  discountValue: 10,
  minOrderInr: 0,
  maxUses: 0,
  expiresAt: "",
  isActive: true,
};

export function AdminOffersPricingPanel({
  lang,
  token,
  offers,
  coupons,
  draftOffers = null,
  draftCoupons = null,
  draftStatus,
  onPreviewDraft,
  services,
  pricingPlans,
  onOpenCatalog,
  onRefresh,
  onMessage,
}: AdminOffersPricingPanelProps) {
  const [subTab, setSubTab] = useState<"offers" | "coupons">("offers");
  const [editMode, setEditMode] = useState<"live" | "draft">(
    draftStatus?.hasUnpublishedChanges && (draftOffers || draftCoupons) ? "draft" : "live"
  );

  // Offers form state
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState({ ...EMPTY_OFFER });
  const [deleteOfferTarget, setDeleteOfferTarget] = useState<OfferRecord | null>(null);

  // Coupons form state
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState({ ...EMPTY_COUPON });
  const [deleteCouponTarget, setDeleteCouponTarget] = useState<CouponRecord | null>(null);

  const [busy, setBusy] = useState(false);

  const activeOffers = editMode === "draft" && draftOffers ? draftOffers : offers;
  const activeCoupons = editMode === "draft" && draftCoupons ? draftCoupons : coupons;

  async function publishDraftNow() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/cms/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: "Published from Offers & Coupons" }),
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

  function openNewOffer() {
    setEditingOfferId(null);
    setOfferForm({ ...EMPTY_OFFER });
    setShowOfferForm(true);
  }

  function openEditOffer(o: OfferRecord) {
    setEditingOfferId(o.id);
    setOfferForm({
      titleEn: o.titleEn,
      titleHi: o.titleHi,
      badgeEn: o.badgeEn,
      badgeHi: o.badgeHi,
      bannerTextEn: o.bannerTextEn,
      bannerTextHi: o.bannerTextHi,
      discountType: o.discountType,
      discountValue: o.discountValue,
      appliesTo: o.appliesTo,
      targetIds: [...(o.targetIds || [])],
      startDate: o.startDate || "",
      endDate: o.endDate || "",
      showTopBanner: o.showTopBanner,
      isActive: o.isActive,
    });
    setShowOfferForm(true);
  }

  async function saveOffer(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const url = editingOfferId
        ? `/api/admin/offers/${editingOfferId}`
        : "/api/admin/offers";
      const method = editingOfferId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: editMode,
          ...offerForm,
          discountValue: Number(offerForm.discountValue),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save offer.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? editingOfferId
            ? "Offer updated in draft (publish when ready)."
            : "Discount offer staged in draft (publish when ready)."
          : editingOfferId
            ? "Offer updated."
            : "Discount offer created."
      );
      setShowOfferForm(false);
      setEditingOfferId(null);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteOffer() {
    if (!deleteOfferTarget) return;
    const target = deleteOfferTarget;
    setDeleteOfferTarget(null);
    const modeQuery = editMode === "draft" ? "?mode=draft" : "";
    const res = await fetch(`/api/admin/offers/${target.id}${modeQuery}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(
        editMode === "draft"
          ? `Removed offer "${target.titleEn}" from draft.`
          : `Deleted offer "${target.titleEn}".`
      );
      onRefresh();
    } else {
      onMessage("Could not delete offer.", true);
    }
  }

  function openNewCoupon() {
    setEditingCouponId(null);
    setCouponForm({ ...EMPTY_COUPON });
    setShowCouponForm(true);
  }

  function openEditCoupon(c: CouponRecord) {
    setEditingCouponId(c.id);
    setCouponForm({
      code: c.code,
      descriptionEn: c.descriptionEn,
      descriptionHi: c.descriptionHi,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderInr: c.minOrderInr,
      maxUses: c.maxUses,
      expiresAt: c.expiresAt || "",
      isActive: c.isActive,
    });
    setShowCouponForm(true);
  }

  async function saveCoupon(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const url = editingCouponId
        ? `/api/admin/coupons/${editingCouponId}`
        : "/api/admin/coupons";
      const method = editingCouponId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: editMode,
          ...couponForm,
          code: couponForm.code.trim().toUpperCase(),
          discountValue: Number(couponForm.discountValue),
          minOrderInr: Number(couponForm.minOrderInr) || 0,
          maxUses: Number(couponForm.maxUses) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save coupon.", true);
        return;
      }
      onMessage(
        editMode === "draft"
          ? editingCouponId
            ? "Coupon updated in draft."
            : `Coupon ${data.coupon?.code || couponForm.code} staged in draft.`
          : editingCouponId
            ? "Coupon updated."
            : `Coupon ${data.coupon?.code} created.`
      );
      setShowCouponForm(false);
      setEditingCouponId(null);
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteCoupon() {
    if (!deleteCouponTarget) return;
    const target = deleteCouponTarget;
    setDeleteCouponTarget(null);
    const modeQuery = editMode === "draft" ? "?mode=draft" : "";
    const res = await fetch(`/api/admin/coupons/${target.id}${modeQuery}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onMessage(
        editMode === "draft"
          ? `Removed coupon "${target.code}" from draft.`
          : `Deleted coupon "${target.code}".`
      );
      onRefresh();
    } else {
      onMessage("Could not delete coupon.", true);
    }
  }

  const sampleBase = pricingPlans[1]?.priceInr || services[0]?.startingPriceInr || 25000;
  const previewDiscount = computeOfferDiscountInr(sampleBase, {
    id: "preview",
    createdAt: "",
    updatedAt: "",
    ...offerForm,
    discountValue: Number(offerForm.discountValue) || 0,
  });

  function toggleTargetId(id: string) {
    setOfferForm((prev) => {
      const exists = prev.targetIds.includes(id);
      return {
        ...prev,
        targetIds: exists ? prev.targetIds.filter((x) => x !== id) : [...prev.targetIds, id],
      };
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div>
          <h2 className="font-display flex items-center gap-2 text-xl font-bold text-[#F4F6FB]">
            <BadgePercent className="h-5 w-5 text-[#00D4FF]" />
            {pick(lang, "Pricing Offers, Banners & Coupons", "ऑफर, प्रमोशनल बैनर और कूपन")}
          </h2>
          <p className="mt-1 text-xs text-[#98A0B8]">
            Manage INR discount campaigns, top announcement banners, and validated coupon codes. Base service &amp; plan prices are edited in Services &amp; Pricing.
          </p>
        </div>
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

          <button
            type="button"
            onClick={onOpenCatalog}
            className="cursor-pointer rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20"
          >
            Edit Base INR Prices
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/10 bg-[#0C0E18] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab("offers")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 font-medium ${
              subTab === "offers"
                ? "bg-[#00D4FF] text-[#05050A]"
                : "text-[#98A0B8] hover:text-[#F4F6FB]"
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Offers &amp; Banners ({activeOffers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("coupons")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 font-medium ${
              subTab === "coupons"
                ? "bg-[#00D4FF] text-[#05050A]"
                : "text-[#98A0B8] hover:text-[#F4F6FB]"
            }`}
          >
            <TicketPercent className="h-3.5 w-3.5" />
            Coupon Codes ({activeCoupons.length})
          </button>
        </div>

        <button
          type="button"
          onClick={subTab === "offers" ? openNewOffer : openNewCoupon}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
        >
          <Plus className="h-3.5 w-3.5" />
          {subTab === "offers" ? "Create Offer" : "Create Coupon"}
        </button>
      </div>

      {/* Offers Tab */}
      {subTab === "offers" && (
        <div className="space-y-5">
          {showOfferForm && (
            <form
              onSubmit={saveOffer}
              className="rounded-xl border border-[#00D4FF]/45 bg-[#0C0E18] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  {editingOfferId ? "Edit Discount Offer" : "Create Discount Offer"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowOfferForm(false)}
                  className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Offer Title (EN)</span>
                  <input
                    required
                    value={offerForm.titleEn}
                    onChange={(e) => setOfferForm({ ...offerForm, titleEn: e.target.value })}
                    placeholder="e.g. Festive Website Launch Offer"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Offer Title (HI)</span>
                  <input
                    value={offerForm.titleHi}
                    onChange={(e) => setOfferForm({ ...offerForm, titleHi: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Badge Label (EN)</span>
                  <input
                    value={offerForm.badgeEn}
                    onChange={(e) => setOfferForm({ ...offerForm, badgeEn: e.target.value })}
                    placeholder="Leave blank for auto (e.g. 15% OFF)"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Badge Label (HI)</span>
                  <input
                    value={offerForm.badgeHi}
                    onChange={(e) => setOfferForm({ ...offerForm, badgeHi: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Top Banner Message (EN)</span>
                  <input
                    value={offerForm.bannerTextEn}
                    onChange={(e) => setOfferForm({ ...offerForm, bannerTextEn: e.target.value })}
                    placeholder="Limited time: Save on website & app projects!"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Top Banner Message (HI)</span>
                  <input
                    value={offerForm.bannerTextHi}
                    onChange={(e) => setOfferForm({ ...offerForm, bannerTextHi: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Discount Type</span>
                  <select
                    value={offerForm.discountType}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, discountType: e.target.value as DiscountType })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_INR">Fixed Amount (₹)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">
                    Value ({offerForm.discountType === "PERCENTAGE" ? "1–95%" : "INR ₹"})
                  </span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={offerForm.discountType === "PERCENTAGE" ? 95 : 10000000}
                    value={offerForm.discountValue}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, discountValue: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Start Date</span>
                  <input
                    type="date"
                    value={offerForm.startDate}
                    onChange={(e) => setOfferForm({ ...offerForm, startDate: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Expiry Date</span>
                  <input
                    type="date"
                    value={offerForm.endDate}
                    onChange={(e) => setOfferForm({ ...offerForm, endDate: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <label className="block space-y-1 max-w-xs">
                  <span className="text-[#98A0B8]">Applies To</span>
                  <select
                    value={offerForm.appliesTo}
                    onChange={(e) =>
                      setOfferForm({
                        ...offerForm,
                        appliesTo: e.target.value as OfferRecord["appliesTo"],
                        targetIds: [],
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  >
                    <option value="ALL">All Services &amp; Pricing Plans</option>
                    <option value="SERVICE">Specific Services Only</option>
                    <option value="PLAN">Specific Pricing Plans Only</option>
                  </select>
                </label>

                {offerForm.appliesTo === "SERVICE" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {services.map((s) => (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#05050A] px-3 py-1.5 text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={offerForm.targetIds.includes(s.id)}
                          onChange={() => toggleTargetId(s.id)}
                          className="accent-[#00D4FF]"
                        />
                        <span>{s.titleEn}</span>
                      </label>
                    ))}
                  </div>
                )}

                {offerForm.appliesTo === "PLAN" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {pricingPlans.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-[#05050A] px-3 py-1.5 text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={offerForm.targetIds.includes(p.id)}
                          onChange={() => toggleTargetId(p.id)}
                          className="accent-[#00D4FF]"
                        />
                        <span>{p.nameEn}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Live Original vs Discounted Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <div className="space-y-0.5">
                  <p className="text-[11px] text-emerald-200/80">Sample Price Preview</p>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs line-through text-[#98A0B8]">
                      {formatINR(sampleBase)}
                    </span>
                    <span className="font-mono text-base font-bold text-emerald-300">
                      {formatINR(Math.max(0, sampleBase - previewDiscount))}
                    </span>
                    <span className="rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-[#05050A]">
                      {offerForm.badgeEn ||
                        (offerForm.discountType === "PERCENTAGE"
                          ? `${offerForm.discountValue}% OFF`
                          : `₹${offerForm.discountValue} OFF`)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                    <input
                      type="checkbox"
                      checked={offerForm.showTopBanner}
                      onChange={(e) =>
                        setOfferForm({ ...offerForm, showTopBanner: e.target.checked })
                      }
                      className="accent-[#00D4FF]"
                    />
                    Show Top Banner
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                    <input
                      type="checkbox"
                      checked={offerForm.isActive}
                      onChange={(e) => setOfferForm({ ...offerForm, isActive: e.target.checked })}
                      className="accent-[#00D4FF]"
                    />
                    Enabled
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowOfferForm(false)}
                  className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-[#98A0B8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 font-semibold text-[#05050A]"
                >
                  {editingOfferId
                    ? editMode === "draft"
                      ? "Save Offer Draft"
                      : "Save Offer"
                    : editMode === "draft"
                      ? "Stage Offer in Draft"
                      : "Publish Offer"}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
            {activeOffers.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#98A0B8]">
                No promotional offers created yet. Click “Create Offer” to launch a discount campaign or top announcement banner.
              </p>
            ) : (
              activeOffers.map((o) => {
                const liveNow = isOfferActive(o);
                return (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#F4F6FB]">{o.titleEn}</p>
                        <span className="rounded bg-[#00D4FF]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#00D4FF]">
                          {formatOfferBadge(o, lang)}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            liveNow
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-white/10 text-[#98A0B8]"
                          }`}
                        >
                          {liveNow ? "LIVE NOW" : o.isActive ? "SCHEDULED / EXPIRED" : "DISABLED"}
                        </span>
                        {o.showTopBanner && (
                          <span className="rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-[#C4B5FD]">
                            Top Banner
                          </span>
                        )}
                      </div>
                      <p className="text-[#98A0B8]">
                        Scope: {o.appliesTo}
                        {o.startDate ? ` · From ${o.startDate}` : ""}
                        {o.endDate ? ` · Ends ${o.endDate}` : " · No expiry"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditOffer(o)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteOfferTarget(o)}
                        className="cursor-pointer rounded-lg border border-rose-500/25 p-1.5 text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Coupons Tab */}
      {subTab === "coupons" && (
        <div className="space-y-5">
          {showCouponForm && (
            <form
              onSubmit={saveCoupon}
              className="rounded-xl border border-[#00D4FF]/45 bg-[#0C0E18] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="font-display text-base font-bold text-[#F4F6FB]">
                  {editingCouponId ? "Edit Coupon Code" : "Create Coupon Code"}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCouponForm(false)}
                  className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Coupon Code</span>
                  <input
                    required
                    value={couponForm.code}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                      })
                    }
                    placeholder="WELCOME10"
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#00D4FF]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Discount Type</span>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountType: e.target.value as DiscountType,
                      })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_INR">Fixed Amount (₹)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Value</span>
                  <input
                    type="number"
                    required
                    min={1}
                    max={couponForm.discountType === "PERCENTAGE" ? 95 : 10000000}
                    value={couponForm.discountValue}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Min Order (INR ₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.minOrderInr}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, minOrderInr: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Max Uses (0 = Unlimited)</span>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.maxUses}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, maxUses: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-[#F4F6FB]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[#98A0B8]">Expiry Date</span>
                  <input
                    type="date"
                    value={couponForm.expiresAt}
                    onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="Short description (EN)"
                  value={couponForm.descriptionEn}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, descriptionEn: e.target.value })
                  }
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
                <input
                  placeholder="Short description (HI)"
                  value={couponForm.descriptionHi}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, descriptionHi: e.target.value })
                  }
                  className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-[#F4F6FB]"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-[#F4F6FB]">
                  <input
                    type="checkbox"
                    checked={couponForm.isActive}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, isActive: e.target.checked })
                    }
                    className="accent-[#00D4FF]"
                  />
                  Enabled for public validation
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCouponForm(false)}
                    className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-[#98A0B8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 font-semibold text-[#05050A]"
                  >
                    {editingCouponId
                      ? editMode === "draft"
                        ? "Save Coupon Draft"
                        : "Save Coupon"
                      : editMode === "draft"
                        ? "Stage Coupon in Draft"
                        : "Create Coupon"}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
            {activeCoupons.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#98A0B8]">
                No coupon codes created yet. Clients can validate active coupons directly on the Pricing estimator.
              </p>
            ) : (
              activeCoupons.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#00D4FF]/15 px-2.5 py-0.5 font-mono text-xs font-bold text-[#00D4FF]">
                        {c.code}
                      </span>
                      <span className="font-mono text-[#F4F6FB]">
                        {c.discountType === "PERCENTAGE"
                          ? `${c.discountValue}% OFF`
                          : `${formatINR(c.discountValue)} OFF`}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          c.isActive
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-white/10 text-[#98A0B8]"
                        }`}
                      >
                        {c.isActive ? "ACTIVE" : "DISABLED"}
                      </span>
                    </div>
                    <p className="text-[#98A0B8]">
                      {c.descriptionEn || "Valid on eligible quotes"} · Min:{" "}
                      {c.minOrderInr > 0 ? formatINR(c.minOrderInr) : "None"} · Uses:{" "}
                      {c.usedCount}/{c.maxUses > 0 ? c.maxUses : "∞"}
                      {c.expiresAt ? ` · Expires ${c.expiresAt}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditCoupon(c)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCouponTarget(c)}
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

      {deleteOfferTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Offer?"
          message={`Remove promotional offer "${deleteOfferTarget.titleEn}"? Any top banner or discount badge using it will stop immediately.`}
          onConfirm={() => void confirmDeleteOffer()}
          onCancel={() => setDeleteOfferTarget(null)}
        />
      )}

      {deleteCouponTarget && (
        <ConfirmDialog
          lang={lang}
          title="Delete Coupon Code?"
          message={`Delete coupon "${deleteCouponTarget.code}"? Clients will no longer be able to validate it.`}
          onConfirm={() => void confirmDeleteCoupon()}
          onCancel={() => setDeleteCouponTarget(null)}
        />
      )}
    </div>
  );
}
