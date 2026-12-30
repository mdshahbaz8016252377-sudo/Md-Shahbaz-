import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { CreditCard, LogOut, Plus, Printer, Search } from "lucide-react";
import type { AppRoute } from "../components/Navbar";
import type {
  EnquiryRecord,
  InvoiceRecord,
  Language,
  NotificationRecord,
  PaymentMethod,
  PaymentRecord,
  ProjectRecord,
  PublicUser,
  SiteSetting,
} from "../types";
import {
  DEFAULT_BRAND_LOGO,
  formatDate,
  formatDateTime,
  formatINR,
  formatPaymentSource,
  getSettingValue,
  getStatusMeta,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";
import { InvoicePrintView } from "../components/InvoicePrintView";
import { ChangePasswordCard } from "../components/ChangePasswordCard";
import { ClientEnquiryModal } from "../components/ClientEnquiryModal";

type ClientTab =
  | "overview"
  | "projects"
  | "invoices"
  | "payments"
  | "enquiries"
  | "notifications"
  | "profile";

interface ClientDashboardPageProps {
  lang: Language;
  token: string;
  user: PublicUser;
  settings: SiteSetting[];
  onUserUpdated: (u: PublicUser) => void;
  onLogout: () => void;
  onLogoutAll: () => void;
  onNavigate: (next: AppRoute, params?: { invoice?: string; amount?: number }) => void;
}

export function ClientDashboardPage({
  lang,
  token,
  user,
  settings,
  onUserUpdated,
  onLogout,
  onLogoutAll,
  onNavigate,
}: ClientDashboardPageProps) {
  const [tab, setTab] = useState<ClientTab>("overview");
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [printInvoice, setPrintInvoice] = useState<InvoiceRecord | null>(null);
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("ALL");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // Comment state
  const [commentByProject, setCommentByProject] = useState<Record<string, string>>({});

  // Payment proof form
  const hasSelectedInvoiceRef = useRef(false);
  const [payInvoiceId, setPayInvoiceId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("UPI");
  const [payUtr, setPayUtr] = useState("");
  const [payNote, setPayNote] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  // Profile form
  const [pName, setPName] = useState(user.name);
  const [pPhone, setPPhone] = useState(user.phone);
  const [pCompany, setPCompany] = useState(user.companyName);
  const [pGst, setPGst] = useState(user.gstNumber);
  const [pAddress, setPAddress] = useState(user.address);

  useEffect(() => {
    setPName(user.name);
    setPPhone(user.phone);
    setPCompany(user.companyName);
    setPGst(user.gstNumber);
    setPAddress(user.address);
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/client/overview", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setProjects(data.projects || []);
        setInvoices(data.invoices || []);
        setPayments(data.payments || []);
        setEnquiries(data.enquiries || []);
        setNotifications(data.notifications || []);
        if (!hasSelectedInvoiceRef.current && data.invoices?.length > 0) {
          const unpaid = data.invoices.find(
            (i: InvoiceRecord) =>
              i.status !== "PAID" && i.status !== "DRAFT" && i.status !== "CANCELLED"
          );
          if (unpaid) {
            hasSelectedInvoiceRef.current = true;
            setPayInvoiceId(unpaid.id);
            setPayAmount(String(unpaid.balanceDueInr ?? unpaid.totalInr));
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function postProjectComment(projectId: string) {
    const message = (commentByProject[projectId] || "").trim();
    if (!message) return;
    setError("");
    const res = await fetch(`/api/client/projects/${projectId}/updates`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message }),
    });
    if (res.ok) {
      setCommentByProject((prev) => ({ ...prev, [projectId]: "" }));
      setFeedback(pick(lang, "Update posted.", "अपडेट भेजा गया।"));
      void loadData();
    } else {
      const data = await res.json();
      setError(data.error || "Could not post comment.");
    }
  }

  async function submitPayment(e: FormEvent) {
    e.preventDefault();
    if (submittingPay) return;
    setSubmittingPay(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch("/api/client/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          invoiceId: payInvoiceId,
          amountInr: Number(payAmount),
          method: payMethod,
          referenceUtr: payUtr,
          proofNote: payNote,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPayUtr("");
        setPayNote("");
        setFeedback(
          pick(
            lang,
            "Payment proof submitted for Admin verification.",
            "भुगतान प्रमाण एडमिन सत्यापन के लिए जमा किया गया।"
          )
        );
        void loadData();
      } else {
        setError(data.error || "Could not submit payment proof.");
      }
    } catch {
      setError(
        pick(
          lang,
          "Network error while submitting payment proof. Please try again.",
          "भुगतान प्रमाण भेजते समय नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"
        )
      );
    } finally {
      setSubmittingPay(false);
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setError("");
    setFeedback("");
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: pName,
        phone: pPhone,
        companyName: pCompany,
        gstNumber: pGst,
        address: pAddress,
        preferredLang: lang,
      }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      onUserUpdated(data.user);
      setFeedback(pick(lang, "Profile updated.", "प्रोफ़ाइल अपडेट हो गई।"));
    } else {
      setError(data.error || "Could not save profile.");
    }
  }

  async function markNotifRead(id: string) {
    await fetch(`/api/notifications/${id}/read`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    void loadData();
  }

  async function markAllNotifsRead() {
    await fetch("/api/notifications/read-all", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    void loadData();
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const dueBalance = invoices
    .filter((i) => i.status === "UNPAID" || i.status === "PARTIAL" || i.status === "OVERDUE")
    .reduce((sum, i) => sum + (i.balanceDueInr ?? i.totalInr), 0);
  const payableInvoices = invoices.filter(
    (i) => i.status !== "DRAFT" && i.status !== "CANCELLED"
  );
  const filteredProjects = projects.filter((prj) => {
    if (projectStatusFilter !== "ALL" && prj.status !== projectStatusFilter) return false;
    const q = projectSearch.trim().toLowerCase();
    if (!q) return true;
    return prj.title.toLowerCase().includes(q) || prj.description.toLowerCase().includes(q);
  });

  const upiId = getSettingValue(settings, "upi_id", lang);
  const bankInfo = getSettingValue(settings, "bank_details", lang);
  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;

  const navItems: Array<{ id: ClientTab; label: string }> = [
    { id: "overview", label: pick(lang, "Overview", "सारांश") },
    { id: "projects", label: pick(lang, `Projects (${projects.length})`, `प्रोजेक्ट (${projects.length})`) },
    { id: "invoices", label: pick(lang, `Invoices (${invoices.length})`, `चालान (${invoices.length})`) },
    { id: "payments", label: pick(lang, "UPI / Payments", "UPI / भुगतान") },
    { id: "enquiries", label: pick(lang, "Enquiries", "पूछताछ") },
    {
      id: "notifications",
      label: pick(
        lang,
        `Notifications${unreadCount ? ` (${unreadCount})` : ""}`,
        `सूचनाएं${unreadCount ? ` (${unreadCount})` : ""}`
      ),
    },
    { id: "profile", label: pick(lang, "Profile", "प्रोफ़ाइल") },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
            <div className="mb-4 flex items-center gap-3 border-b border-white/10 pb-4">
              <img
                src={brandLogo}
                alt={`${brandName} Logo`}
                className="h-10 w-12 shrink-0 rounded-lg border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm"
              />
              <div className="min-w-0">
                <p className="font-display text-xs font-bold tracking-tight text-[#F4F6FB] truncate">
                  {brandName}
                </p>
                <p className="text-[10px] font-medium text-[#00D4FF] truncate">
                  {pick(lang, "Client Workspace", "क्लाइंट वर्कस्पेस")}
                </p>
              </div>
            </div>
            <p className="font-display text-base font-semibold text-[#F4F6FB] truncate">
              {user.name}
            </p>
            <p className="text-xs text-[#98A0B8] truncate">{user.email}</p>

            <nav className="mt-5 flex flex-row flex-nowrap gap-1 overflow-x-auto pb-1.5 lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => (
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
              {pick(lang, "Sign Out", "साइन आउट")}
            </button>
          </div>
        </aside>

        {/* Main Viewport */}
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
              {pick(lang, "Loading workspace...", "डैशबोर्ड लोड हो रहा है...")}
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">{pick(lang, "Active Projects", "सक्रिय प्रोजेक्ट")}</p>
                      <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#F4F6FB]">
                        {projects.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">{pick(lang, "Open Invoice Total", "देय चालान राशि")}</p>
                      <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#00D4FF]">
                        {formatINR(dueBalance)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-5">
                      <p className="text-xs text-[#98A0B8]">{pick(lang, "Unread Updates", "अपठित सूचनाएं")}</p>
                      <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#C4B5FD]">
                        {unreadCount}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[#F4F6FB]">
                          {pick(lang, "Manual Payment Reference", "मैन्युअल भुगतान विवरण")}
                        </h2>
                        <p className="mt-1.5 text-xs text-[#98A0B8]">
                          {pick(
                            lang,
                            "Pay any issued INR invoice directly via UPI or Bank Transfer and log your UTR inside the UPI / Payments tab.",
                            "जारी किए गए चालान का भुगतान UPI या बैंक ट्रांसफर से करें और UTR संख्या दर्ज करें।"
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const firstDue = payableInvoices[0];
                          if (firstDue) {
                            onNavigate("payment", {
                              invoice: firstDue.invoiceNumber,
                              amount: firstDue.balanceDueInr ?? firstDue.totalInr,
                            });
                          } else {
                            onNavigate("payment");
                          }
                        }}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {pick(lang, "Pay Now (UPI / QR)", "अभी भुगतान करें (UPI / QR)")}
                      </button>
                    </div>
                    <dl className="mt-4 space-y-2 text-xs">
                      <p><span className="text-[#98A0B8]">UPI ID:</span> {upiId}</p>
                      <p><span className="text-[#98A0B8]">Bank:</span> {bankInfo}</p>
                    </dl>
                  </div>
                </div>
              )}

              {tab === "projects" && (
                <div className="space-y-4">
                  <div className="grid gap-3 rounded-xl border border-white/10 bg-[#0C0E18] p-4 sm:grid-cols-2">
                    <label className="relative flex items-center">
                      <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
                      <input
                        type="search"
                        value={projectSearch}
                        onChange={(e) => setProjectSearch(e.target.value)}
                        placeholder={pick(lang, "Search projects...", "प्रोजेक्ट खोजें...")}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-9 pr-3 text-xs text-[#F4F6FB]"
                      />
                    </label>
                    <select
                      value={projectStatusFilter}
                      onChange={(e) => setProjectStatusFilter(e.target.value)}
                      className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                    >
                      <option value="ALL">{pick(lang, "All Statuses", "सभी स्थितियाँ")}</option>
                      {["PLANNING", "IN_PROGRESS", "REVIEW", "COMPLETED", "ON_HOLD"].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  {filteredProjects.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-8 text-sm text-[#98A0B8]">
                      {projects.length === 0
                        ? pick(
                            lang,
                            "No projects assigned yet. Once MD SHAHBAZ initializes your build, milestones and updates appear here.",
                            "अभी कोई प्रोजेक्ट आवंटित नहीं है।"
                          )
                        : pick(lang, "No projects match your filter.", "कोई प्रोजेक्ट मेल नहीं खाता।")}
                    </div>
                  ) : (
                    filteredProjects.map((prj) => {
                      const sm = getStatusMeta(prj.status, lang);
                      return (
                        <div key={prj.id} className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
                                {prj.title}
                              </h3>
                              <p className="mt-1 text-xs text-[#98A0B8]">
                                <span className={sm.tone}>{sm.label}</span>{" "}
                                <span aria-hidden="true">·</span> {prj.progressPercent}%
                              </p>
                            </div>
                          </div>
                          <p className="text-sm text-[#98A0B8]">{prj.description}</p>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full bg-[#00D4FF]"
                              style={{ width: `${prj.progressPercent}%` }}
                            />
                          </div>

                          {prj.milestones.length > 0 && (
                            <div className="divide-y divide-white/10 border-t border-white/10 pt-3">
                              {prj.milestones.map((m) => (
                                <div key={m.id} className="flex items-center justify-between py-2 text-xs">
                                  <span className="text-[#F4F6FB]">{m.title}</span>
                                  <span className={getStatusMeta(m.status, lang).tone}>
                                    {getStatusMeta(m.status, lang).label}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="border-t border-white/10 pt-4 space-y-3">
                            {prj.updates.map((upd) => (
                              <div key={upd.id} className="text-xs">
                                <p className="text-[#F4F6FB]">
                                  <span className="font-semibold">{upd.authorName}</span>{" "}
                                  <span className="text-[#98A0B8]">· {formatDate(upd.createdAt)}</span>
                                </p>
                                <p className="mt-0.5 text-[#98A0B8]">{upd.message}</p>
                              </div>
                            ))}

                            <div className="flex gap-2 pt-2">
                              <input
                                type="text"
                                value={commentByProject[prj.id] || ""}
                                onChange={(e) =>
                                  setCommentByProject((prev) => ({
                                    ...prev,
                                    [prj.id]: e.target.value,
                                  }))
                                }
                                placeholder={pick(lang, "Add feedback or question...", "टिप्पणी या प्रश्न लिखें...")}
                                className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void postProjectComment(prj.id)}
                                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
                              >
                                {pick(lang, "Post", "भेजें")}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === "invoices" && (
                <div className="rounded-xl border border-white/10 bg-[#0C0E18] overflow-x-auto">
                  {invoices.length === 0 ? (
                    <p className="p-8 text-sm text-[#98A0B8]">
                      {pick(lang, "No invoices issued yet.", "अभी कोई चालान जारी नहीं हुआ है।")}
                    </p>
                  ) : (
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-xs text-[#98A0B8]">
                          <th className="px-5 py-3">Invoice</th>
                          <th className="px-4 py-3">Issued</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Total</th>
                          <th className="px-4 py-3 text-right">Paid</th>
                          <th className="px-4 py-3 text-right">Balance Due</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {invoices.map((inv) => {
                          const sm = getStatusMeta(inv.status, lang);
                          return (
                            <tr key={inv.id} className="hover:bg-white/[0.02]">
                              <td className="px-5 py-3 font-mono text-xs tabular-nums text-[#F4F6FB]">
                                {inv.invoiceNumber}
                                {inv.isOverdue && (
                                  <span className="block text-[10px] text-rose-400">
                                    {pick(lang, "OVERDUE", "अतिदेय")}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#98A0B8]">
                                {formatDate(inv.issuedAt)}
                              </td>
                              <td className={`px-4 py-3 text-xs font-medium ${sm.tone}`}>
                                {sm.label}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#F4F6FB]">
                                {formatINR(inv.totalInr)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-400">
                                {formatINR(inv.paidAmountInr ?? 0)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#00D4FF]">
                                {formatINR(inv.balanceDueInr ?? inv.totalInr)}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  {inv.status !== "PAID" &&
                                    inv.status !== "CANCELLED" &&
                                    (inv.balanceDueInr ?? inv.totalInr) > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onNavigate("payment", {
                                            invoice: inv.invoiceNumber,
                                            amount: inv.balanceDueInr ?? inv.totalInr,
                                          })
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                                      >
                                        <CreditCard className="h-3.5 w-3.5" />
                                        {pick(lang, "Pay Now", "भुगतान करें")}
                                      </button>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => setPrintInvoice(inv)}
                                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#00D4FF] hover:underline"
                                  >
                                    <Printer className="h-3.5 w-3.5" />
                                    {pick(lang, "View / PDF", "देखें / PDF")}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {tab === "payments" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#00D4FF]/35 bg-[#0C0E18] p-5">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#F4F6FB]">
                        {pick(lang, "Pay Directly via UPI Apps or Official QR Code", "UPI ऐप्स या आधिकारिक QR कोड से भुगतान करें")}
                      </h2>
                      <p className="mt-1 text-xs text-[#98A0B8]">
                        {pick(
                          lang,
                          "Open our dedicated /payment page with your invoice number and balance pre-filled.",
                          "अपने चालान और राशि के साथ समर्पित /payment पेज खोलें।"
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const selected =
                          payableInvoices.find((i) => i.id === payInvoiceId) || payableInvoices[0];
                        if (selected) {
                          onNavigate("payment", {
                            invoice: selected.invoiceNumber,
                            amount: selected.balanceDueInr ?? selected.totalInr,
                          });
                        } else {
                          onNavigate("payment");
                        }
                      }}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {pick(lang, "Pay Now on /payment", "/payment पर भुगतान करें")}
                    </button>
                  </div>

                  <form
                    onSubmit={submitPayment}
                    className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
                  >
                    <h2 className="font-display text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, "Submit Manual UPI / Bank Payment Proof", "मैन्युअल UPI / बैंक भुगतान प्रमाण जमा करें")}
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">{pick(lang, "Invoice", "चालान")}</span>
                        <select
                          required
                          value={payInvoiceId}
                          onChange={(e) => {
                            hasSelectedInvoiceRef.current = true;
                            setPayInvoiceId(e.target.value);
                            const found = payableInvoices.find((i) => i.id === e.target.value);
                            if (found) setPayAmount(String(found.balanceDueInr ?? found.totalInr));
                          }}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2.5 text-sm text-[#F4F6FB]"
                        >
                          <option value="">{pick(lang, "Select invoice", "चालान चुनें")}</option>
                          {payableInvoices.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.invoiceNumber} — Due {formatINR(inv.balanceDueInr ?? inv.totalInr)}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">{pick(lang, "Amount Paid (₹)", "भुगतान राशि (₹)")}</span>
                        <input
                          required
                          type="number"
                          min={1}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2.5 font-mono text-sm tabular-nums text-[#F4F6FB]"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">{pick(lang, "Method", "माध्यम")}</span>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2.5 text-sm text-[#F4F6FB]"
                        >
                          <option value="UPI">UPI</option>
                          <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                          <option value="CASH">Cash</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">{pick(lang, "UTR / Transaction Ref *", "UTR / संदर्भ संख्या *")}</span>
                        <input
                          required
                          minLength={4}
                          type="text"
                          value={payUtr}
                          onChange={(e) => setPayUtr(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2.5 font-mono text-sm text-[#F4F6FB]"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-[#98A0B8]">{pick(lang, "Note (optional)", "टिप्पणी (वैकल्पिक)")}</span>
                      <input
                        type="text"
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={payableInvoices.length === 0 || submittingPay}
                      className="min-h-[42px] cursor-pointer rounded-lg bg-[#00D4FF] px-5 text-xs font-semibold text-[#05050A] disabled:opacity-40"
                    >
                      {submittingPay
                        ? pick(lang, "Submitting...", "भेजा जा रहा है...")
                        : pick(lang, "Submit for Verification", "सत्यापन के लिए भेजें")}
                    </button>
                  </form>

                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] overflow-x-auto">
                    {payments.length === 0 ? (
                      <p className="p-6 text-xs text-[#98A0B8]">
                        {pick(lang, "No payment records submitted yet.", "अभी कोई भुगतान रिकॉर्ड नहीं है।")}
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[#98A0B8]">
                            <th className="px-4 py-3">{pick(lang, "Order ID", "ऑर्डर ID")}</th>
                            <th className="px-4 py-3">{pick(lang, "Invoice", "चालान")}</th>
                            <th className="px-4 py-3">{pick(lang, "Source", "स्रोत")}</th>
                            <th className="px-4 py-3">{pick(lang, "UTR / Ref", "UTR / संदर्भ")}</th>
                            <th className="px-4 py-3">{pick(lang, "Method", "माध्यम")}</th>
                            <th className="px-4 py-3">{pick(lang, "Date & Time", "दिनांक व समय")}</th>
                            <th className="px-4 py-3 text-right">{pick(lang, "Amount", "राशि")}</th>
                            <th className="px-4 py-3">{pick(lang, "Status", "स्थिति")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {payments.map((p) => {
                            const sm = getStatusMeta(p.status, lang);
                            return (
                              <tr key={p.id}>
                                <td className="px-4 py-3 font-mono text-[11px] text-[#00D4FF]">
                                  {p.orderId || p.id}
                                </td>
                                <td className="px-4 py-3 font-mono">{p.invoiceNumber}</td>
                                <td className="px-4 py-3 text-[#98A0B8]">
                                  {formatPaymentSource(p.source, lang)}
                                </td>
                                <td className="px-4 py-3 font-mono">
                                  {p.referenceUtr || pick(lang, "Awaiting UTR", "UTR प्रतीक्षित")}
                                </td>
                                <td className="px-4 py-3">
                                  {p.method}
                                  {p.initiatedApp ? (
                                    <span className="block text-[10px] text-[#98A0B8]">
                                      {p.initiatedApp}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-[#98A0B8]">
                                  {formatDateTime(p.paidAt || p.initiatedAt || "")}
                                </td>
                                <td className="px-4 py-3 text-right font-mono tabular-nums">
                                  {formatINR(p.amountInr)}
                                </td>
                                <td className={`px-4 py-3 font-medium ${sm.tone}`}>{sm.label}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {tab === "enquiries" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, "Your Enquiries", "आपकी पूछताछ")}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowEnquiryModal(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {pick(lang, "New Enquiry", "नई पूछताछ")}
                    </button>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
                    {enquiries.length === 0 ? (
                      <p className="p-8 text-sm text-[#98A0B8]">
                        {pick(lang, "No enquiries linked to your email yet.", "आपके ईमेल से जुड़ी कोई पूछताछ नहीं है।")}
                      </p>
                    ) : (
                      enquiries.map((e) => (
                        <div key={e.id} className="p-5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#F4F6FB]">{e.serviceInterest}</span>
                            <span className={getStatusMeta(e.status, lang).tone}>
                              {getStatusMeta(e.status, lang).label}
                            </span>
                          </div>
                          <p className="text-xs text-[#98A0B8]">{e.message}</p>
                          <p className="text-[11px] text-[#98A0B8]/70">
                            {e.source} · {formatDate(e.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "notifications" && (
                <div className="space-y-3">
                  {unreadCount > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void markAllNotifsRead()}
                        className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#00D4FF] hover:border-[#00D4FF]"
                      >
                        {pick(lang, "Mark all read", "सभी पढ़ी हुई चिह्नित करें")}
                      </button>
                    </div>
                  )}
                  <div className="rounded-xl border border-white/10 bg-[#0C0E18] divide-y divide-white/10">
                    {notifications.length === 0 ? (
                      <p className="p-8 text-sm text-[#98A0B8]">
                        {pick(lang, "No notifications yet.", "अभी कोई सूचना नहीं है।")}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="flex items-start justify-between gap-4 p-5">
                          <div>
                            <p className={`text-sm font-medium ${n.isRead ? "text-[#98A0B8]" : "text-[#F4F6FB]"}`}>
                              {pick(lang, n.titleEn, n.titleHi)}
                            </p>
                            <p className="mt-1 text-xs text-[#98A0B8]">
                              {pick(lang, n.bodyEn, n.bodyHi)}
                            </p>
                          </div>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => void markNotifRead(n.id)}
                              className="shrink-0 cursor-pointer text-xs text-[#00D4FF] hover:underline"
                            >
                              {pick(lang, "Mark read", "पढ़ा हुआ")}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "profile" && (
                <div className="space-y-6">
                  <form
                    onSubmit={saveProfile}
                    className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
                  >
                    <h2 className="font-display text-lg font-semibold text-[#F4F6FB]">
                      {pick(lang, "Billing & Account Profile", "बिलिंग एवं खाता प्रोफ़ाइल")}
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">Name</span>
                        <input
                          value={pName}
                          onChange={(e) => setPName(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                        />
                      </label>
                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">Phone</span>
                        <input
                          value={pPhone}
                          onChange={(e) => setPPhone(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                        />
                      </label>
                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">Company</span>
                        <input
                          value={pCompany}
                          onChange={(e) => setPCompany(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                        />
                      </label>
                      <label className="block space-y-1 text-xs">
                        <span className="text-[#98A0B8]">GSTIN (optional)</span>
                        <input
                          value={pGst}
                          onChange={(e) => setPGst(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1 text-xs">
                      <span className="text-[#98A0B8]">Address</span>
                      <input
                        value={pAddress}
                        onChange={(e) => setPAddress(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB]"
                      />
                    </label>
                    <button
                      type="submit"
                      className="min-h-[40px] cursor-pointer rounded-lg bg-[#00D4FF] px-5 text-xs font-semibold text-[#05050A]"
                    >
                      {pick(lang, "Save Profile", "प्रोफ़ाइल सहेजें")}
                    </button>
                  </form>

                  <ChangePasswordCard
                    lang={lang}
                    token={token}
                    onLogoutAll={onLogoutAll}
                  />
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
          onPayNow={(inv) => {
            setPrintInvoice(null);
            onNavigate("payment", {
              invoice: inv.invoiceNumber,
              amount: inv.balanceDueInr ?? inv.totalInr,
            });
          }}
        />
      )}

      {showEnquiryModal && (
        <ClientEnquiryModal
          lang={lang}
          token={token}
          onCreated={() => {
            setFeedback(
              pick(
                lang,
                "Enquiry submitted and sent to SHAHBAZ TECH LABS.",
                "पूछताछ जमा कर दी गई है।"
              )
            );
            void loadData();
          }}
          onClose={() => setShowEnquiryModal(false)}
        />
      )}
    </div>
  );
}
