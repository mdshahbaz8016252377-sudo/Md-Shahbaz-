import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChevronDown,
  Download,
  LogOut,
  Pencil,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AuditLogEntry,
  BlogPostRecord,
  ChatbotKbItem,
  CmsDraftStatus,
  CmsPage,
  CmsRevision,
  CmsSection,
  CouponRecord,
  EnquiryRecord,
  EnquiryStatus,
  FooterConfig,
  InvoiceRecord,
  Language,
  MediaAssetRecord,
  NavMenuItem,
  NotificationRecord,
  OfferRecord,
  PaymentRecord,
  PortfolioItem,
  PricingPlan,
  ProjectMilestone,
  ProjectRecord,
  ProjectStatus,
  PublicUser,
  ServerBackupInfo,
  ServiceItem,
  SiteSetting,
  TestimonialRecord,
  ThemeConfig,
} from "../types";
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_FOUNDER_PHOTO,
  formatDate,
  formatINR,
  getInitials,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";
import { downloadCsv } from "../lib/csv";
import { AdminCrmPanel } from "../components/AdminCrmPanel";
import { AdminBillingPanel } from "../components/AdminBillingPanel";
import { AdminProfilePanel } from "../components/AdminProfilePanel";
import { AdminPagesSeoPanel } from "../components/AdminPagesSeoPanel";
import { AdminThemePanel } from "../components/AdminThemePanel";
import { AdminRevisionsBackupPanel } from "../components/AdminRevisionsBackupPanel";
import { AdminOffersPricingPanel } from "../components/AdminOffersPricingPanel";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { InvoicePrintView } from "../components/InvoicePrintView";
import { ChangePasswordCard } from "../components/ChangePasswordCard";

const AdminCmsPanel = lazy(() =>
  import("../components/AdminCmsPanel").then((m) => ({ default: m.AdminCmsPanel }))
);
const AdminMediaLibraryPanel = lazy(() =>
  import("../components/AdminMediaLibraryPanel").then((m) => ({ default: m.AdminMediaLibraryPanel }))
);
const AdminVisualBuilderPanel = lazy(() =>
  import("../components/AdminVisualBuilderPanel").then((m) => ({ default: m.AdminVisualBuilderPanel }))
);
const AdminContentHubPanel = lazy(() =>
  import("../components/AdminContentHubPanel").then((m) => ({ default: m.AdminContentHubPanel }))
);

function AdminPanelFallback() {
  return (
    <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-white/10 bg-[#0C0E18] p-8 text-xs text-[#98A0B8]">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#00D4FF]/30 border-t-[#00D4FF]" aria-hidden="true" />
      <span className="ml-3">Loading panel...</span>
    </div>
  );
}

type AdminTab =
  | "overview"
  | "profile"
  | "builder"
  | "offers"
  | "content"
  | "crm"
  | "clients"
  | "projects"
  | "catalog"
  | "portfolio"
  | "billing"
  | "whatsapp"
  | "cms"
  | "pages"
  | "theme"
  | "media"
  | "backups"
  | "settings"
  | "account"
  | "notifications"
  | "chatbot"
  | "audit";

interface AdminDashboardPageProps {
  lang: Language;
  token: string;
  user: PublicUser;
  onUserUpdated: (next: PublicUser) => void;
  onLogout: () => void;
  onLogoutAll: () => void;
  onPublicDataChanged: () => void;
  onPreviewDraft?: () => void;
  onOpenCustomPage?: (slug: string) => void;
  onOpenBlogPost?: (slug: string) => void;
  onNavigate?: (next: "payment", params?: { invoice?: string; amount?: number }) => void;
}

export function AdminDashboardPage({
  lang,
  token,
  user,
  onUserUpdated,
  onLogout,
  onLogoutAll,
  onPublicDataChanged,
  onPreviewDraft,
  onOpenCustomPage,
  onOpenBlogPost,
  onNavigate,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [issuedReset, setIssuedReset] = useState<{
    email: string;
    token: string;
    expiresAt: string;
  } | null>(null);

  const [users, setUsers] = useState<PublicUser[]>([]);
  const [settings, setSettings] = useState<SiteSetting[]>([]);
  const [sections, setSections] = useState<CmsSection[]>([]);
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [themeConfig, setThemeConfig] = useState<ThemeConfig | null>(null);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);
  const [revisions, setRevisions] = useState<Array<Omit<CmsRevision, "snapshot">>>([]);
  const [draftStatus, setDraftStatus] = useState<CmsDraftStatus>({
    hasUnpublishedChanges: false,
    draftUpdatedAt: null,
    draftUpdatedBy: null,
    publishedAt: null,
  });
  const [draftSections, setDraftSections] = useState<CmsSection[] | null>(null);
  const [draftNavigation, setDraftNavigation] = useState<NavMenuItem[] | null>(null);
  const [draftFooter, setDraftFooter] = useState<FooterConfig | null>(null);
  const [draftOffers, setDraftOffers] = useState<OfferRecord[] | null>(null);
  const [draftCoupons, setDraftCoupons] = useState<CouponRecord[] | null>(null);
  const [draftTestimonials, setDraftTestimonials] = useState<TestimonialRecord[] | null>(null);
  const [draftBlogPosts, setDraftBlogPosts] = useState<BlogPostRecord[] | null>(null);
  const [draftServices, setDraftServices] = useState<ServiceItem[] | null>(null);
  const [draftPricingPlans, setDraftPricingPlans] = useState<PricingPlan[] | null>(null);
  const [serverBackups, setServerBackups] = useState<ServerBackupInfo[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [pricingPlans, setPricingPlans] = useState<PricingPlan[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [chatbotKb, setChatbotKb] = useState<ChatbotKbItem[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<NotificationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [navigation, setNavigation] = useState<NavMenuItem[]>([]);
  const [footerConfig, setFooterConfig] = useState<FooterConfig | null>(null);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPostRecord[]>([]);

  const [printInvoice, setPrintInvoice] = useState<InvoiceRecord | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user.photoUrl, settings]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  // Project forms, filters & modals
  const [prjClientId, setPrjClientId] = useState("");
  const [prjTitle, setPrjTitle] = useState("");
  const [prjDesc, setPrjDesc] = useState("");
  const [prjSearch, setPrjSearch] = useState("");
  const [prjStatusFilter, setPrjStatusFilter] = useState("ALL");
  const [msTitleByPrj, setMsTitleByPrj] = useState<Record<string, string>>({});
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [editPrjTitle, setEditPrjTitle] = useState("");
  const [editPrjDesc, setEditPrjDesc] = useState("");
  const [editPrjStatus, setEditPrjStatus] = useState<ProjectStatus>("PLANNING");
  const [editPrjStart, setEditPrjStart] = useState("");
  const [editPrjTarget, setEditPrjTarget] = useState("");
  const [editPrjUrl, setEditPrjUrl] = useState("");
  const [deletePrjTarget, setDeletePrjTarget] = useState<ProjectRecord | null>(null);
  const [deleteMsTarget, setDeleteMsTarget] = useState<{
    projectId: string;
    milestone: ProjectMilestone;
  } | null>(null);
  const [editingMs, setEditingMs] = useState<{
    projectId: string;
    milestoneId: string;
    title: string;
    description: string;
    dueDate: string;
  } | null>(null);

  // Audit filters
  const [auditSearch, setAuditSearch] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("ALL");

  const [ntfTarget, setNtfTarget] = useState("ALL");
  const [ntfTitleEn, setNtfTitleEn] = useState("");
  const [ntfTitleHi, setNtfTitleHi] = useState("");
  const [ntfBodyEn, setNtfBodyEn] = useState("");
  const [ntfBodyHi, setNtfBodyHi] = useState("");

  const [kbQEn, setKbQEn] = useState("");
  const [kbQHi, setKbQHi] = useState("");
  const [kbAEn, setKbAEn] = useState("");
  const [kbAHi, setKbAHi] = useState("");
  const [kbKeys, setKbKeys] = useState("");

  const showMsg = (msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setFeedback("");
    } else {
      setFeedback(msg);
      setError("");
    }
  };

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showMsg(data.error || "Failed to load admin overview.", true);
        return;
      }
      setUsers(data.users || []);
      setSettings(data.settings || []);
      setSections(data.sections || []);
      setPages(data.pages || []);
      setThemeConfig(data.theme || null);
      setMediaAssets(data.mediaAssets || []);
      setRevisions(data.revisions || []);
      if (data.draftStatus) setDraftStatus(data.draftStatus);
      setDraftSections(data.draftSections || null);
      setDraftNavigation(data.draftNavigation || null);
      setDraftFooter(data.draftFooter || null);
      setDraftOffers(data.draftOffers || null);
      setDraftCoupons(data.draftCoupons || null);
      setDraftTestimonials(data.draftTestimonials || null);
      setDraftBlogPosts(data.draftBlogPosts || null);
      setDraftServices(data.draftServices || null);
      setDraftPricingPlans(data.draftPricingPlans || null);
      setServerBackups(data.backups || []);
      setServices(data.services || []);
      setPricingPlans(data.pricingPlans || []);
      setPortfolio(data.portfolio || []);
      setEnquiries(data.enquiries || []);
      setProjects(data.projects || []);
      setInvoices(data.invoices || []);
      setPayments(data.payments || []);
      setChatbotKb(data.chatbotKb || []);
      setAdminNotifications(data.notifications || []);
      setAuditLogs(data.auditLogs || []);
      setAiConfigured(Boolean(data.aiConfigured));
      setCanRedo(Boolean(data.canRedo));
      setNavigation(data.navigation || []);
      setFooterConfig(data.footer || null);
      setOffers(data.offers || []);
      setCoupons(data.coupons || []);
      setTestimonials(data.testimonials || []);
      setBlogPosts(data.blogPosts || []);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const refreshAll = () => {
    void loadAdmin();
    onPublicDataChanged();
  };

  const clients = users.filter((u) => u.role === "CLIENT");
  const verifiedRevenueInr = payments
    .filter((p) => p.status === "VERIFIED")
    .reduce((sum, p) => sum + p.amountInr, 0);
  const pendingVerifications = payments.filter(
    (p) => p.status === "PENDING_VERIFICATION"
  ).length;
  const openLeads = enquiries.filter((e) => e.status !== "WON" && e.status !== "LOST").length;

  const pipelineChartData = (
    ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "WON", "LOST"] as EnquiryStatus[]
  ).map((st) => ({
    stage: st.replace("_", " "),
    count: enquiries.filter((e) => e.status === st).length,
  }));

  async function createProject(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clientId: prjClientId,
        title: prjTitle,
        description: prjDesc,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPrjTitle("");
      setPrjDesc("");
      showMsg("Project created and assigned.");
      void loadAdmin();
    } else {
      showMsg(data.error || "Could not create project.", true);
    }
  }

  function openEditProject(p: ProjectRecord) {
    setEditingProject(p);
    setEditPrjTitle(p.title);
    setEditPrjDesc(p.description);
    setEditPrjStatus(p.status);
    setEditPrjStart(p.startDate || "");
    setEditPrjTarget(p.targetDate || "");
    setEditPrjUrl(p.repoOrStagingUrl || "");
  }

  async function saveEditProject(e: FormEvent) {
    e.preventDefault();
    if (!editingProject) return;
    const res = await fetch(`/api/admin/projects/${editingProject.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: editPrjTitle,
        description: editPrjDesc,
        status: editPrjStatus,
        startDate: editPrjStart,
        targetDate: editPrjTarget,
        repoOrStagingUrl: editPrjUrl,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingProject(null);
      showMsg("Project updated and audited.");
      void loadAdmin();
    } else {
      showMsg(data.error || "Could not save project.", true);
    }
  }

  async function confirmDeleteProject() {
    if (!deletePrjTarget) return;
    const id = deletePrjTarget.id;
    setDeletePrjTarget(null);
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showMsg("Project deleted and logged.");
      void loadAdmin();
    } else {
      showMsg("Could not delete project.", true);
    }
  }

  async function updateProject(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      setMsTitleByPrj((prev) => ({ ...prev, [id]: "" }));
      showMsg("Project updated.");
      void loadAdmin();
    } else {
      showMsg(data.error || "Failed to update project.", true);
    }
  }

  async function saveEditMilestone(e: FormEvent) {
    e.preventDefault();
    if (!editingMs) return;
    await updateProject(editingMs.projectId, {
      editMilestone: {
        milestoneId: editingMs.milestoneId,
        title: editingMs.title,
        description: editingMs.description,
        dueDate: editingMs.dueDate,
      },
    });
    setEditingMs(null);
  }

  async function confirmDeleteMilestone() {
    if (!deleteMsTarget) return;
    const { projectId, milestone } = deleteMsTarget;
    setDeleteMsTarget(null);
    await updateProject(projectId, { deleteMilestoneId: milestone.id });
  }

  async function markAllAdminNotifsRead() {
    await fetch("/api/notifications/read-all", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    void loadAdmin();
  }

  function exportProjectsCsv() {
    downloadCsv(
      `stl-projects-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ID", "Client", "Title", "Status", "Progress %", "Milestones", "Start Date", "Target Date", "Staging URL"],
      filteredProjects.map((p) => [
        p.id,
        p.clientName,
        p.title,
        p.status,
        p.progressPercent,
        p.milestones.length,
        p.startDate,
        p.targetDate,
        p.repoOrStagingUrl,
      ])
    );
    showMsg(`Exported ${filteredProjects.length} project(s) to CSV.`);
  }

  const filteredProjects = projects.filter((p) => {
    if (prjStatusFilter !== "ALL" && p.status !== prjStatusFilter) return false;
    const q = prjSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.clientName.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  const auditActionTypes = Array.from(new Set(auditLogs.map((l) => l.action))).sort();
  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditActionFilter !== "ALL" && log.action !== auditActionFilter) return false;
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q)
    );
  });
  const unreadAdminNotifs = adminNotifications.filter((n) => !n.isRead).length;

  async function sendNotification(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userId: ntfTarget,
        titleEn: ntfTitleEn,
        titleHi: ntfTitleHi || ntfTitleEn,
        bodyEn: ntfBodyEn,
        bodyHi: ntfBodyHi || ntfBodyEn,
      }),
    });
    if (res.ok) {
      setNtfTitleEn("");
      setNtfTitleHi("");
      setNtfBodyEn("");
      setNtfBodyHi("");
      showMsg("Notification sent.");
      void loadAdmin();
    } else {
      showMsg("Could not send notification.", true);
    }
  }

  async function addKbEntry(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/chatbot-kb", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        questionEn: kbQEn,
        questionHi: kbQHi || kbQEn,
        answerEn: kbAEn,
        answerHi: kbAHi || kbAEn,
        keywords: kbKeys,
        isActive: true,
      }),
    });
    if (res.ok) {
      setKbQEn("");
      setKbQHi("");
      setKbAEn("");
      setKbAHi("");
      setKbKeys("");
      showMsg("Knowledge base entry saved.");
      refreshAll();
    } else {
      showMsg("Could not save FAQ entry.", true);
    }
  }

  async function deleteKb(id: string) {
    await fetch(`/api/admin/chatbot-kb/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    refreshAll();
  }

  async function downloadBackup() {
    const res = await fetch("/api/admin/backup", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      showMsg("Backup export failed.", true);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "shahbaz-tech-labs-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showMsg("Sanitized JSON backup exported.");
  }

  const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
  const rawAvatar =
    typeof user.photoUrl === "string"
      ? user.photoUrl.trim()
      : founderPhotoSetting
        ? founderPhotoSetting.valueEn.trim()
        : DEFAULT_FOUNDER_PHOTO;
  const adminAvatar = rawAvatar ? safeAssetOrHttpUrl(rawAvatar) : null;
  const showAvatar = Boolean(adminAvatar) && !avatarLoadError;
  const adminName = user.name || getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const adminDesignation =
    user.designation ||
    settings.find((s) => s.key === "owner_designation")?.valueEn ||
    "Founder & CEO";
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;
  const brandName =
    user.companyName || getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "overview", label: "Website Overview" },
    { id: "builder", label: "Visual Builder" },
    { id: "offers", label: `Offers & Coupons${offers.length ? ` (${offers.length})` : ""}` },
    { id: "content", label: "Nav, Blog & Blocks" },
    { id: "profile", label: "My Profile" },
    { id: "crm", label: `Enquiries (${enquiries.length})` },
    { id: "clients", label: `Clients (${clients.length})` },
    { id: "projects", label: `Projects (${projects.length})` },
    { id: "catalog", label: "Services & Pricing" },
    { id: "portfolio", label: "Portfolio CMS" },
    { id: "billing", label: `Invoices${pendingVerifications ? ` (${pendingVerifications})` : ""}` },
    { id: "whatsapp", label: "WhatsApp Settings" },
    { id: "cms", label: `Website CMS (${sections.length})` },
    { id: "pages", label: `Pages & SEO (${pages.length})` },
    { id: "theme", label: "Theme & Layout" },
    { id: "media", label: `Media Library (${mediaAssets.length})` },
    {
      id: "backups",
      label: draftStatus.hasUnpublishedChanges ? "Drafts & Backups *" : "Drafts & Backups",
    },
    { id: "settings", label: "CMS Settings" },
    { id: "account", label: "Account Settings" },
    { id: "notifications", label: "Notifications" },
    { id: "chatbot", label: "AI FAQ KB" },
    { id: "audit", label: "Audit & Backup" },
  ];

  const activeTabLabel = tabs.find((t) => t.id === tab)?.label || "Website Overview";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Executive Top Admin Dashboard Header */}
      <header className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0C0E18] px-5 py-4 shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={brandLogo}
            alt={brandName}
            referrerPolicy="no-referrer"
            className="h-11 w-[54px] shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#98A0B8]">
              <span className="font-display font-bold tracking-tight text-[#00D4FF] truncate">
                {brandName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{activeTabLabel}</span>
            </div>
            <h1 className="font-display text-lg font-bold tracking-tight text-[#F4F6FB] truncate sm:text-xl">
              {pick(lang, "Personal Admin Dashboard", "व्यक्तिगत एडमिन डैशबोर्ड")}
            </h1>
          </div>
        </div>

        {/* Right: Uploaded Profile Photo + Identity + Profile Dropdown Menu */}
        <div ref={profileMenuRef} className="relative self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/15 bg-[#05050A]/85 px-3 py-2 text-left transition-colors hover:border-[#00D4FF]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF]"
          >
            {showAvatar ? (
              <img
                src={adminAvatar!}
                alt={adminName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarLoadError(true)}
                className="h-11 w-11 shrink-0 rounded-full border border-[#00D4FF]/50 bg-[#E9EEF5] object-cover object-top"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#00D4FF]/45 bg-[#12172D] text-xs font-bold text-[#00D4FF]">
                {getInitials(adminName)}
              </div>
            )}

            <div className="min-w-0 max-w-[200px]">
              <p className="font-display text-sm font-bold text-[#F4F6FB] truncate">
                {adminName}
              </p>
              <p className="text-[11px] font-medium text-[#C4B5FD] truncate">
                {adminDesignation} <span aria-hidden="true">·</span>{" "}
                <span className="text-[#98A0B8]">{brandName}</span>
              </p>
            </div>

            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#98A0B8] transition-transform duration-150 ${
                profileMenuOpen ? "rotate-180 text-[#00D4FF]" : ""
              }`}
            />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              aria-label="Admin Profile Menu"
              className="absolute left-0 z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/15 bg-[#0C0E18] shadow-2xl sm:left-auto sm:right-0"
            >
              <div className="border-b border-white/10 bg-[#05050A]/60 px-4 py-3">
                <p className="font-display text-xs font-bold text-[#F4F6FB] truncate">
                  {adminName}
                </p>
                <p className="text-[11px] text-[#C4B5FD] truncate">{adminDesignation}</p>
                <p className="text-[10px] text-[#98A0B8] truncate">{brandName}</p>
                <p className="mt-1 font-mono text-[10px] text-[#00D4FF] truncate">
                  {user.email}
                </p>
              </div>

              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTab("profile");
                    setProfileMenuOpen(false);
                    setFeedback("");
                    setError("");
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tab === "profile"
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#F4F6FB] hover:bg-white/5"
                  }`}
                >
                  <User className="h-3.5 w-3.5 text-[#00D4FF]" />
                  {pick(lang, "My Profile", "मेरी प्रोफ़ाइल")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTab("whatsapp");
                    setProfileMenuOpen(false);
                    setFeedback("");
                    setError("");
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tab === "whatsapp"
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#F4F6FB] hover:bg-white/5"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 text-emerald-400" />
                  {pick(lang, "WhatsApp Settings", "व्हाट्सएप सेटिंग्स")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTab("cms");
                    setProfileMenuOpen(false);
                    setFeedback("");
                    setError("");
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tab === "cms"
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#F4F6FB] hover:bg-white/5"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 text-[#00D4FF]" />
                  {pick(lang, "Website CMS", "वेबसाइट CMS")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTab("account");
                    setProfileMenuOpen(false);
                    setFeedback("");
                    setError("");
                  }}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tab === "account"
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#F4F6FB] hover:bg-white/5"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 text-[#C4B5FD]" />
                  {pick(lang, "Account Settings", "अकाउंट सेटिंग्स")}
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {pick(lang, "Logout", "लॉगआउट")}
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
            <div className="flex items-center gap-3">
              {showAvatar ? (
                <img
                  src={adminAvatar!}
                  alt={adminName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarLoadError(true)}
                  className="h-12 w-12 shrink-0 rounded-full border border-[#00D4FF]/40 bg-[#E9EEF5] object-cover object-top"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#00D4FF]/40 bg-[#12172D] text-xs font-bold text-[#00D4FF]">
                  {getInitials(adminName)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#8B5CF6] truncate">
                  {adminDesignation}
                </p>
                <p className="font-display text-base font-semibold text-[#F4F6FB] truncate">
                  {adminName}
                </p>
                <p className="text-[11px] text-[#98A0B8] truncate">{brandName}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTab("profile");
                setFeedback("");
                setError("");
              }}
              className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-3 py-1.5 text-[11px] font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
            >
              <Pencil className="h-3 w-3" />
              {pick(lang, "Edit Profile & Photo", "प्रोफ़ाइल और फ़ोटो संपादित करें")}
            </button>

            <nav className="mt-5 flex flex-row flex-nowrap gap-1 overflow-x-auto pb-1.5 lg:flex-col lg:overflow-visible lg:pb-0">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setFeedback("");
                    setError("");
                  }}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tab === item.id
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#98A0B8] hover:bg-white/5 hover:text-[#F4F6FB]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={onLogout}
              className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {pick(lang, "Logout", "लॉगआउट")}
            </button>
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-9 space-y-6">
          {feedback && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              {feedback}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-10 text-sm text-[#98A0B8]">
              Loading Master Admin data...
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <div className="space-y-6">
                  {/* Personal Founder Overview Banner */}
                  <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      {showAvatar ? (
                        <img
                          src={adminAvatar!}
                          alt={adminName}
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarLoadError(true)}
                          className="h-16 w-16 shrink-0 rounded-2xl border border-[#00D4FF]/45 bg-[#E9EEF5] object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#00D4FF]/40 bg-[#12172D] text-base font-bold text-[#00D4FF]">
                          {getInitials(adminName)}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-medium text-[#C4B5FD] truncate">
                          {adminDesignation} · {brandName}
                        </p>
                        <h2 className="font-display text-xl font-bold text-[#F4F6FB] truncate">
                          {adminName}
                        </h2>
                        <p className="font-mono text-xs text-[#98A0B8] truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTab("profile")}
                        className="cursor-pointer whitespace-nowrap rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                      >
                        {pick(lang, "My Profile & Photo", "प्रोफ़ाइल और फ़ोटो")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("account")}
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                      >
                        {pick(lang, "Account Settings", "अकाउंट सेटिंग्स")}
                      </button>
                    </div>
                  </div>

                  {/* Real Database KPI Grid */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">Total Enquiries</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#00D4FF]">
                        {enquiries.length}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-[#98A0B8]">
                        {openLeads} open leads
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">Clients &amp; Projects</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F4F6FB]">
                        {clients.length} / {projects.length}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-[#98A0B8]">
                        {clients.length} clients · {projects.length} active projects
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">Verified Revenue &amp; Invoices</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                        {formatINR(verifiedRevenueInr)}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-[#98A0B8]">
                        {invoices.length} invoices · {pendingVerifications} UPI pending
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">Website Content &amp; Catalog</p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#C4B5FD]">
                        {portfolio.length} Demos
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-[#98A0B8]">
                        {services.length} services · {pricingPlans.length} plans · {sections.length} CMS
                      </p>
                    </div>
                  </div>

                  {/* Quick Management Directory */}
                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                    <h3 className="font-display text-sm font-semibold text-[#F4F6FB]">
                      {pick(lang, "Management Workspaces", "प्रबंधन अनुभाग")}
                    </h3>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {(
                        [
                          { id: "builder", title: "Visual Website Builder", meta: "Drag & drop live editor" },
                          { id: "offers", title: "Offers & Coupons", meta: `${offers.length} offers · ${coupons.length} coupons` },
                          { id: "content", title: "Nav, Blog & Blocks", meta: `${blogPosts.length} posts · site blocks` },
                          { id: "crm", title: "Enquiries (CRM)", meta: `${enquiries.length} recorded` },
                          { id: "clients", title: "Clients & Projects", meta: `${clients.length} clients · ${projects.length} projects` },
                          { id: "catalog", title: "Services & Pricing", meta: `${services.length} services · ${pricingPlans.length} plans` },
                          { id: "portfolio", title: "Portfolio CMS & Projects", meta: `${portfolio.length} projects & demos` },
                          { id: "billing", title: "Invoice Management", meta: `${invoices.length} INR invoices` },
                          { id: "cms", title: "Website CMS", meta: `${sections.length} bilingual sections` },
                          { id: "media", title: "Media Manager", meta: `${mediaAssets.length} images & videos` },
                          { id: "theme", title: "Design & Theme", meta: "Colors, fonts & spacing" },
                          { id: "backups", title: "Drafts & Backups", meta: "Undo, redo & restore" },
                        ] as Array<{ id: AdminTab; title: string; meta: string }>
                      ).map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => setTab(card.id)}
                          className="cursor-pointer rounded-lg border border-white/10 bg-[#05050A]/70 p-3.5 text-left transition-colors hover:border-[#00D4FF]/50"
                        >
                          <p className="text-xs font-semibold text-[#F4F6FB]">{card.title}</p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-[#98A0B8]">
                            {card.meta}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* CRM Pipeline Chart & Recent Enquiries */}
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <h2 className="font-display text-base font-semibold text-[#F4F6FB]">
                          CRM Pipeline Distribution
                        </h2>
                        <span className="text-xs text-[#98A0B8]">
                          AI Assistant: {aiConfigured ? "Gemini Connected" : "FAQ Fallback Only"}
                        </span>
                      </div>
                      <div className="h-60 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={pipelineChartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                            <XAxis dataKey="stage" stroke="#98A0B8" fontSize={11} />
                            <YAxis allowDecimals={false} stroke="#98A0B8" fontSize={11} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "#05050A",
                                border: "1px solid rgba(255,255,255,0.15)",
                                borderRadius: "8px",
                                fontSize: "12px",
                              }}
                            />
                            <Bar dataKey="count" fill="#00D4FF" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0C0E18] p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-base font-semibold text-[#F4F6FB]">
                            Recent Enquiries
                          </h2>
                          <button
                            type="button"
                            onClick={() => setTab("crm")}
                            className="cursor-pointer text-xs font-medium text-[#00D4FF] hover:underline"
                          >
                            View all
                          </button>
                        </div>

                        {enquiries.length === 0 ? (
                          <p className="mt-4 text-xs leading-relaxed text-[#98A0B8]">
                            No client enquiries submitted yet. Real leads from the Contact page or Quote builder will appear here automatically.
                          </p>
                        ) : (
                          <div className="mt-3 divide-y divide-white/10">
                            {enquiries.slice(0, 5).map((eq) => (
                              <div key={eq.id} className="py-2.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-[#F4F6FB] truncate">
                                    {eq.name}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#00D4FF] shrink-0">
                                    {eq.status}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-[#98A0B8] truncate">
                                  {eq.serviceInterest} · {formatDate(eq.createdAt)}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "profile" && (
                <AdminProfilePanel
                  lang={lang}
                  token={token}
                  user={user}
                  settings={settings}
                  onUserUpdated={onUserUpdated}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}

              <Suspense fallback={<AdminPanelFallback />}>
              {(tab === "cms" ||
                tab === "settings" ||
                tab === "whatsapp" ||
                tab === "catalog" ||
                tab === "portfolio") && (
                <AdminCmsPanel
                  mode={tab}
                  lang={lang}
                  token={token}
                  sections={sections}
                  pages={pages}
                  draftStatus={draftStatus}
                  draftSections={draftSections}
                  draftServices={draftServices}
                  draftPricingPlans={draftPricingPlans}
                  onPreviewDraft={onPreviewDraft}
                  settings={settings}
                  services={services}
                  pricingPlans={pricingPlans}
                  portfolio={portfolio}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}

              {tab === "pages" && (
                <AdminPagesSeoPanel
                  lang={lang}
                  token={token}
                  pages={pages}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                  onOpenCustomPage={onOpenCustomPage}
                />
              )}

              {tab === "theme" && themeConfig && (
                <AdminThemePanel
                  lang={lang}
                  token={token}
                  theme={themeConfig}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}

              {tab === "media" && (
                <AdminMediaLibraryPanel
                  lang={lang}
                  token={token}
                  mediaAssets={mediaAssets}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}

              {tab === "builder" && (
                <AdminVisualBuilderPanel
                  lang={lang}
                  token={token}
                  sections={sections}
                  draftSections={draftSections}
                  pages={pages}
                  draftStatus={draftStatus}
                  canRedo={canRedo}
                  onRefresh={refreshAll}
                  onPreviewDraft={() => onPreviewDraft?.()}
                  onMessage={showMsg}
                />
              )}

              {tab === "offers" && (
                <AdminOffersPricingPanel
                  lang={lang}
                  token={token}
                  offers={offers}
                  coupons={coupons}
                  draftOffers={draftOffers}
                  draftCoupons={draftCoupons}
                  draftStatus={draftStatus}
                  onPreviewDraft={onPreviewDraft}
                  services={services}
                  pricingPlans={pricingPlans}
                  onOpenCatalog={() => setTab("catalog")}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}

              {tab === "content" && (
                <AdminContentHubPanel
                  lang={lang}
                  token={token}
                  settings={settings}
                  navigation={navigation}
                  footer={footerConfig}
                  testimonials={testimonials}
                  blogPosts={blogPosts}
                  chatbotKb={chatbotKb}
                  pages={pages}
                  draftStatus={draftStatus}
                  draftNavigation={draftNavigation}
                  draftFooter={draftFooter}
                  draftTestimonials={draftTestimonials}
                  draftBlogPosts={draftBlogPosts}
                  onPreviewDraft={onPreviewDraft}
                  onOpenBlogPost={onOpenBlogPost}
                  onRefresh={refreshAll}
                  onMessage={showMsg}
                />
              )}
              </Suspense>

              {tab === "backups" && (
                <AdminRevisionsBackupPanel
                  lang={lang}
                  token={token}
                  draftStatus={draftStatus}
                  revisions={revisions}
                  backups={serverBackups}
                  canRedo={canRedo}
                  onRefresh={refreshAll}
                  onPreviewDraft={() => onPreviewDraft?.()}
                  onDownloadBackup={() => void downloadBackup()}
                  onMessage={showMsg}
                />
              )}

              {tab === "account" && (
                <div className="space-y-6">
                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                          {pick(lang, "Master Admin Account Settings", "मास्टर एडमिन अकाउंट सेटिंग्स")}
                        </h2>
                        <p className="text-xs text-[#98A0B8]">
                          {pick(
                            lang,
                            "Authenticated session & credential controls. Passwords are always stored hashed and never exposed.",
                            "प्रमाणित सत्र और सुरक्षा नियंत्रण।"
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("profile")}
                        className="cursor-pointer rounded-lg border border-[#00D4FF]/40 px-3.5 py-2 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/10"
                      >
                        {pick(lang, "Edit Profile Details", "प्रोफ़ाइल संपादित करें")}
                      </button>
                    </div>

                    <dl className="grid gap-4 border-t border-white/10 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="text-[#98A0B8]">Account Holder</dt>
                        <dd className="mt-1 font-semibold text-[#F4F6FB]">{adminName}</dd>
                      </div>
                      <div>
                        <dt className="text-[#98A0B8]">Designation &amp; Brand</dt>
                        <dd className="mt-1 text-[#F4F6FB]">{adminDesignation} · {brandName}</dd>
                      </div>
                      <div>
                        <dt className="text-[#98A0B8]">Admin Email</dt>
                        <dd className="mt-1 font-mono text-[#00D4FF] break-all">{user.email}</dd>
                      </div>
                      <div>
                        <dt className="text-[#98A0B8]">Role &amp; Last Login</dt>
                        <dd className="mt-1 text-[#F4F6FB]">
                          {user.role} · {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Active Session"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <ChangePasswordCard
                    lang={lang}
                    token={token}
                    onLogoutAll={onLogoutAll}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0E18] p-5 text-xs">
                    <div>
                      <p className="font-semibold text-[#F4F6FB]">Security Logs &amp; Database Backup</p>
                      <p className="mt-0.5 text-[#98A0B8]">
                        Review audit activity or download a sanitized JSON backup (excluding password hashes).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("audit")}
                      className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                    >
                      Open Audit &amp; Backup
                    </button>
                  </div>
                </div>
              )}

              {tab === "crm" && (
                <AdminCrmPanel
                  lang={lang}
                  token={token}
                  enquiries={enquiries}
                  clients={clients}
                  onRefresh={loadAdmin}
                  onMessage={showMsg}
                />
              )}

              {tab === "clients" && (
                <div className="space-y-4">
                  {issuedReset && (
                    <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-amber-200">
                          One-Time Reset Token for {issuedReset.email}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIssuedReset(null)}
                          className="cursor-pointer text-amber-200/80 hover:text-amber-100 underline"
                        >
                          Dismiss
                        </button>
                      </div>
                      <p className="text-amber-100/85">
                        Shown once only (expires in 30 minutes). Share securely with the client to use in Portal → Reset.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="rounded bg-[#05050A] px-3 py-1.5 font-mono text-xs text-[#00D4FF] select-all">
                          {issuedReset.token}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(issuedReset.token);
                            showMsg("Reset token copied.");
                          }}
                          className="cursor-pointer rounded-lg border border-amber-300/40 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-400/10"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] overflow-x-auto">
                    {clients.length === 0 ? (
                      <p className="p-8 text-sm text-[#98A0B8]">
                        No registered clients yet.
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[#98A0B8]">
                            <th className="px-5 py-3">Client</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Sessions</th>
                            <th className="px-4 py-3">Joined</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {clients.map((c) => (
                            <tr key={c.id}>
                              <td className="px-5 py-3">
                                <p className="text-[#F4F6FB] font-medium">{c.name}</p>
                                <p className="text-[#98A0B8]">{c.email}</p>
                              </td>
                              <td className={`px-4 py-3 font-medium ${c.isActive ? "text-emerald-400" : "text-rose-400"}`}>
                                {c.isActive ? "Active" : "Deactivated"}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F4F6FB]">
                                {c.activeSessionCount ?? 0}
                              </td>
                              <td className="px-4 py-3 text-[#98A0B8]">{formatDate(c.createdAt)}</td>
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void fetch(`/api/admin/users/${c.id}/reset-token`, {
                                        method: "POST",
                                        headers: { Authorization: `Bearer ${token}` },
                                      }).then(async (res) => {
                                        const data = await res.json();
                                        if (res.ok) {
                                          setIssuedReset({
                                            email: data.userEmail,
                                            token: data.resetToken,
                                            expiresAt: data.expiresAt,
                                          });
                                          void loadAdmin();
                                        } else {
                                          showMsg(data.error || "Could not issue reset token.", true);
                                        }
                                      });
                                    }}
                                    className="cursor-pointer whitespace-nowrap rounded border border-[#00D4FF]/40 px-2.5 py-1 text-[11px] text-[#00D4FF] hover:bg-[#00D4FF]/10"
                                  >
                                    Reset Token
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void fetch(`/api/admin/users/${c.id}/revoke-sessions`, {
                                        method: "POST",
                                        headers: { Authorization: `Bearer ${token}` },
                                      }).then(async (res) => {
                                        const data = await res.json();
                                        if (res.ok) {
                                          showMsg(`Revoked ${data.revoked} session(s) for ${c.email}.`);
                                          void loadAdmin();
                                        }
                                      });
                                    }}
                                    className="cursor-pointer whitespace-nowrap rounded border border-white/20 px-2.5 py-1 text-[11px] text-[#F4F6FB] hover:border-white/40"
                                  >
                                    Revoke Sessions
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void fetch(`/api/admin/users/${c.id}/status`, {
                                        method: "PATCH",
                                        headers: {
                                          "Content-Type": "application/json",
                                          Authorization: `Bearer ${token}`,
                                        },
                                        body: JSON.stringify({ isActive: !c.isActive }),
                                      }).then(async (res) => {
                                        const data = await res.json();
                                        if (res.ok) {
                                          showMsg(
                                            `${c.email} is now ${!c.isActive ? "Active" : "Deactivated"}.`
                                          );
                                          void loadAdmin();
                                        } else {
                                          showMsg(data.error || "Status update failed.", true);
                                        }
                                      });
                                    }}
                                    className={`cursor-pointer whitespace-nowrap rounded border px-2.5 py-1 text-[11px] ${
                                      c.isActive
                                        ? "border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                                        : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                                    }`}
                                  >
                                    {c.isActive ? "Deactivate" : "Reactivate"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {tab === "projects" && (
                <div className="space-y-6">
                  <form
                    onSubmit={createProject}
                    className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
                  >
                    <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                      Create Client Project
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <select
                        required
                        value={prjClientId}
                        onChange={(e) => setPrjClientId(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      >
                        <option value="">Select client</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.email})
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        placeholder="Project title"
                        value={prjTitle}
                        onChange={(e) => setPrjTitle(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                    </div>
                    <input
                      required
                      placeholder="Project description & scope"
                      value={prjDesc}
                      onChange={(e) => setPrjDesc(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    />
                    <button
                      type="submit"
                      disabled={clients.length === 0}
                      className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] disabled:opacity-40"
                    >
                      Assign Project
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
                        <input
                          type="search"
                          value={prjSearch}
                          onChange={(e) => setPrjSearch(e.target.value)}
                          placeholder="Search projects..."
                          className="rounded-lg border border-white/15 bg-[#05050A] py-1.5 pl-8 pr-3 text-xs text-[#F4F6FB]"
                        />
                      </label>
                      <select
                        value={prjStatusFilter}
                        onChange={(e) => setPrjStatusFilter(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
                      >
                        <option value="ALL">All Statuses</option>
                        {["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={exportProjectsCsv}
                      disabled={filteredProjects.length === 0}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" /> CSV
                    </button>
                  </div>

                  <div className="space-y-4">
                    {filteredProjects.length === 0 ? (
                      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-8 text-xs text-[#98A0B8]">
                        No projects match your current filter.
                      </div>
                    ) : (
                      filteredProjects.map((p) => (
                        <div key={p.id} className="rounded-xl border border-white/10 bg-[#0C0E18] p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-display text-base font-semibold text-[#F4F6FB]">{p.title}</p>
                              <p className="text-xs text-[#98A0B8]">
                                {p.clientName} · {p.progressPercent}%
                                {p.targetDate ? ` · Target ${formatDate(p.targetDate)}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                value={p.status}
                                onChange={(e) =>
                                  void updateProject(p.id, { status: e.target.value as ProjectStatus })
                                }
                                className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
                              >
                                {["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"].map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => openEditProject(p)}
                                aria-label={`Edit ${p.title}`}
                                className="cursor-pointer rounded-lg border border-white/15 p-1.5 text-[#F4F6FB] hover:border-[#00D4FF]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletePrjTarget(p)}
                                aria-label={`Delete ${p.title}`}
                                className="cursor-pointer rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div className="h-full bg-[#00D4FF]" style={{ width: `${p.progressPercent}%` }} />
                          </div>

                          <div className="divide-y divide-white/10 border-t border-white/10 pt-2">
                            {p.milestones.map((ms) => (
                              <div key={ms.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                                <div>
                                  <span className="text-[#F4F6FB]">{ms.title}</span>
                                  {ms.dueDate && (
                                    <span className="ml-2 text-[11px] text-[#98A0B8]">
                                      Due {formatDate(ms.dueDate)}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <select
                                    value={ms.status}
                                    onChange={(e) =>
                                      void updateProject(p.id, {
                                        toggleMilestone: { milestoneId: ms.id, status: e.target.value },
                                      })
                                    }
                                    className="rounded border border-white/15 bg-[#05050A] px-2 py-1 text-[11px] text-[#F4F6FB]"
                                  >
                                    <option value="PENDING">PENDING</option>
                                    <option value="IN_PROGRESS">IN PROGRESS</option>
                                    <option value="COMPLETED">COMPLETED</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingMs({
                                        projectId: p.id,
                                        milestoneId: ms.id,
                                        title: ms.title,
                                        description: ms.description || "",
                                        dueDate: ms.dueDate || "",
                                      })
                                    }
                                    aria-label={`Edit milestone ${ms.title}`}
                                    className="cursor-pointer text-[#98A0B8] hover:text-[#00D4FF]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteMsTarget({ projectId: p.id, milestone: ms })}
                                    aria-label={`Delete milestone ${ms.title}`}
                                    className="cursor-pointer text-rose-400 hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex gap-2">
                            <input
                              value={msTitleByPrj[p.id] || ""}
                              onChange={(e) =>
                                setMsTitleByPrj((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              placeholder="Add milestone title..."
                              className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const title = (msTitleByPrj[p.id] || "").trim();
                                if (!title) return;
                                void updateProject(p.id, {
                                  addMilestone: { title },
                                });
                              }}
                              className="cursor-pointer rounded-lg border border-white/20 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
                            >
                              Add Milestone
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "billing" && (
                <AdminBillingPanel
                  lang={lang}
                  token={token}
                  clients={clients}
                  invoices={invoices}
                  payments={payments}
                  onRefresh={loadAdmin}
                  onMessage={showMsg}
                  onPrintInvoice={(inv) => setPrintInvoice(inv)}
                />
              )}

              {tab === "notifications" && (
                <div className="space-y-6">
                  <form
                    onSubmit={sendNotification}
                    className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
                  >
                    <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                      Send In-App Notification
                    </h2>
                    <select
                      value={ntfTarget}
                      onChange={(e) => setNtfTarget(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    >
                      <option value="ALL">All Users (Broadcast)</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                      ))}
                    </select>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        required
                        placeholder="Title (EN)"
                        value={ntfTitleEn}
                        onChange={(e) => setNtfTitleEn(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <input
                        placeholder="Title (HI)"
                        value={ntfTitleHi}
                        onChange={(e) => setNtfTitleHi(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <textarea
                        required
                        rows={3}
                        placeholder="Message (EN)"
                        value={ntfBodyEn}
                        onChange={(e) => setNtfBodyEn(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <textarea
                        rows={3}
                        placeholder="Message (HI)"
                        value={ntfBodyHi}
                        onChange={(e) => setNtfBodyHi(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A]"
                    >
                      Send Notification
                    </button>
                  </form>

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
                        Admin Inbox ({unreadAdminNotifs} unread)
                      </h3>
                      {unreadAdminNotifs > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllAdminNotifsRead()}
                          className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#00D4FF] hover:border-[#00D4FF]"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {adminNotifications.length === 0 ? (
                      <p className="text-xs text-[#98A0B8]">No incoming notifications yet.</p>
                    ) : (
                      <div className="divide-y divide-white/10">
                        {adminNotifications.slice(0, 20).map((n) => (
                          <div key={n.id} className="py-3 text-xs">
                            <p className={`font-medium ${n.isRead ? "text-[#98A0B8]" : "text-[#F4F6FB]"}`}>
                              {pick(lang, n.titleEn, n.titleHi)}
                            </p>
                            <p className="mt-0.5 text-[#98A0B8]">{pick(lang, n.bodyEn, n.bodyHi)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === "chatbot" && (
                <div className="space-y-6">
                  <form
                    onSubmit={addKbEntry}
                    className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-3"
                  >
                    <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                      AI Assistant Knowledge Base (EN / HI)
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        required
                        placeholder="Question (EN)"
                        value={kbQEn}
                        onChange={(e) => setKbQEn(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <input
                        placeholder="Question (HI)"
                        value={kbQHi}
                        onChange={(e) => setKbQHi(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <textarea
                        required
                        rows={2}
                        placeholder="Answer (EN)"
                        value={kbAEn}
                        onChange={(e) => setKbAEn(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                      <textarea
                        rows={2}
                        placeholder="Answer (HI)"
                        value={kbAHi}
                        onChange={(e) => setKbAHi(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                      />
                    </div>
                    <input
                      placeholder="Keywords (comma-separated)"
                      value={kbKeys}
                      onChange={(e) => setKbKeys(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    />
                    <button
                      type="submit"
                      className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
                    >
                      Add FAQ Entry
                    </button>
                  </form>

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
                    {chatbotKb.map((k) => (
                      <div key={k.id} className="flex items-start justify-between gap-4 p-4 text-xs">
                        <div>
                          <p className="font-semibold text-[#F4F6FB]">{k.questionEn}</p>
                          <p className="mt-1 text-[#98A0B8]">{k.answerEn}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteKb(k.id)}
                          className="cursor-pointer text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "audit" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0E18] p-6">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                        Audit Logs &amp; Free JSON Backup
                      </h2>
                      <p className="text-xs text-[#98A0B8]">
                        Exports all CMS, CRM, project, invoice, and payment records (password hashes and reset tokens excluded).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void downloadBackup()}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
                    >
                      <Download className="h-4 w-4" />
                      Export JSON Backup
                    </button>
                  </div>

                  <div className="grid gap-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 sm:grid-cols-2">
                    <label className="relative flex items-center">
                      <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
                      <input
                        type="search"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search actor, action, details..."
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-9 pr-3 text-xs text-[#F4F6FB]"
                      />
                    </label>
                    <select
                      value={auditActionFilter}
                      onChange={(e) => setAuditActionFilter(e.target.value)}
                      className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    >
                      <option value="ALL">All Actions</option>
                      {auditActionTypes.map((act) => (
                        <option key={act} value={act}>{act}</option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
                    {filteredAuditLogs.length === 0 ? (
                      <p className="p-6 text-xs text-[#98A0B8]">No audit entries match your filter.</p>
                    ) : (
                      filteredAuditLogs.map((log) => (
                        <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                          <div>
                            <span className="font-mono text-[#00D4FF]">{log.action}</span>{" "}
                            <span className="text-[#F4F6FB]">· {log.actorName}</span>{" "}
                            <span className="text-[#98A0B8]">— {log.details}</span>
                          </div>
                          <span className="text-[11px] text-[#98A0B8]">
                            {formatDate(log.createdAt)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {printInvoice && (
        <InvoicePrintView
          invoice={printInvoice}
          settings={settings}
          lang={lang}
          onClose={() => setPrintInvoice(null)}
          onPayNow={
            onNavigate
              ? (inv) => {
                  setPrintInvoice(null);
                  onNavigate("payment", {
                    invoice: inv.invoiceNumber,
                    amount: inv.balanceDueInr ?? inv.totalInr,
                  });
                }
              : undefined
          }
        />
      )}

      {editingProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveEditProject}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
                Edit Project
              </h3>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={editPrjTitle}
              onChange={(e) => setEditPrjTitle(e.target.value)}
              placeholder="Project title"
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <textarea
              required
              rows={3}
              value={editPrjDesc}
              onChange={(e) => setEditPrjDesc(e.target.value)}
              placeholder="Project description"
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={editPrjStatus}
                onChange={(e) => setEditPrjStatus(e.target.value as ProjectStatus)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              >
                {["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <input
                type="url"
                value={editPrjUrl}
                onChange={(e) => setEditPrjUrl(e.target.value)}
                placeholder="https://staging.example.com"
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <input
                type="date"
                value={editPrjStart}
                onChange={(e) => setEditPrjStart(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <input
                type="date"
                value={editPrjTarget}
                onChange={(e) => setEditPrjTarget(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {editingMs && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveEditMilestone}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
                Edit Milestone
              </h3>
              <button
                type="button"
                onClick={() => setEditingMs(null)}
                className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={editingMs.title}
              onChange={(e) => setEditingMs({ ...editingMs, title: e.target.value })}
              placeholder="Milestone title"
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <textarea
              rows={2}
              value={editingMs.description}
              onChange={(e) => setEditingMs({ ...editingMs, description: e.target.value })}
              placeholder="Description (optional)"
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <input
              type="date"
              value={editingMs.dueDate}
              onChange={(e) => setEditingMs({ ...editingMs, dueDate: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingMs(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save Milestone
              </button>
            </div>
          </form>
        </div>
      )}

      {deletePrjTarget && (
        <ConfirmDialog
          lang={lang}
          title={pick(lang, "Delete Project?", "प्रोजेक्ट हटाएं?")}
          message={pick(
            lang,
            `Permanently delete "${deletePrjTarget.title}" for ${deletePrjTarget.clientName}? This action is logged in the Audit Log.`,
            `"${deletePrjTarget.title}" को स्थायी रूप से हटाएं? यह कार्रवाई ऑडिट लॉग में दर्ज होगी।`
          )}
          onConfirm={() => void confirmDeleteProject()}
          onCancel={() => setDeletePrjTarget(null)}
        />
      )}

      {deleteMsTarget && (
        <ConfirmDialog
          lang={lang}
          title={pick(lang, "Delete Milestone?", "माइलस्टोन हटाएं?")}
          message={pick(
            lang,
            `Remove milestone "${deleteMsTarget.milestone.title}"? Progress % will recalculate automatically.`,
            `माइलस्टोन "${deleteMsTarget.milestone.title}" हटाएं?`
          )}
          onConfirm={() => void confirmDeleteMilestone()}
          onCancel={() => setDeleteMsTarget(null)}
        />
      )}
    </div>
  );
}
