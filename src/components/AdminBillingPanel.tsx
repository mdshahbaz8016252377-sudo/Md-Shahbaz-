import { useMemo, useState, type FormEvent } from "react";
import { Download, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import type {
  InvoiceRecord,
  InvoiceStatus,
  Language,
  PaymentMethod,
  PaymentRecord,
  PublicUser,
} from "../types";
import {
  formatDate,
  formatDateTime,
  formatINR,
  formatPaymentSource,
  getStatusMeta,
  pick,
} from "../lib/format";
import { downloadCsv } from "../lib/csv";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminBillingPanelProps {
  lang: Language;
  token: string;
  clients: PublicUser[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
  onPrintInvoice: (inv: InvoiceRecord) => void;
}

interface DraftItem {
  description: string;
  quantity: string;
  unitPriceInr: string;
}

const INVOICE_STATUSES: InvoiceStatus[] = [
  "DRAFT",
  "UNPAID",
  "PARTIAL",
  "PAID",
  "OVERDUE",
  "CANCELLED",
];

export function AdminBillingPanel({
  lang,
  token,
  clients,
  invoices,
  payments,
  onRefresh,
  onMessage,
  onPrintInvoice,
}: AdminBillingPanelProps) {
  // Create invoice
  const [invClientId, setInvClientId] = useState("");
  const [invTax, setInvTax] = useState("18");
  const [invDue, setInvDue] = useState("");
  const [invNotes, setInvNotes] = useState("");
  const [createItems, setCreateItems] = useState<DraftItem[]>([
    { description: "Web Application Development", quantity: "1", unitPriceInr: "25000" },
  ]);

  // Edit invoice modal
  const [editingInv, setEditingInv] = useState<InvoiceRecord | null>(null);
  const [editItems, setEditItems] = useState<DraftItem[]>([]);
  const [editTax, setEditTax] = useState("18");
  const [editDue, setEditDue] = useState("");
  const [editNotes, setEditNotes] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<InvoiceRecord | null>(null);

  // Record manual payment (ALWAYS starts PENDING_VERIFICATION)
  const [recInvId, setRecInvId] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recMethod, setRecMethod] = useState<PaymentMethod>("UPI");
  const [recUtr, setRecUtr] = useState("");
  const [recNote, setRecNote] = useState("");

  // Payment verification remarks & optional bank UTR entry for initiated orders
  const [remarksByPayId, setRemarksByPayId] = useState<Record<string, string>>({});
  const [utrByPayId, setUtrByPayId] = useState<Record<string, string>>({});

  // Search / filters
  const [invSearch, setInvSearch] = useState("");
  const [invStatusFilter, setInvStatusFilter] = useState("ALL");
  const [payFilter, setPayFilter] = useState("ALL");

  // Submission guards
  const [creatingInv, setCreatingInv] = useState(false);
  const [recordingPay, setRecordingPay] = useState(false);
  const [verifyingPayId, setVerifyingPayId] = useState<string | null>(null);

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invStatusFilter !== "ALL" && inv.status !== invStatusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [invoices, invSearch, invStatusFilter]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => (payFilter === "ALL" ? true : p.status === payFilter));
  }, [payments, payFilter]);

  const eligibleForPayment = invoices.filter(
    (i) =>
      i.status !== "DRAFT" &&
      i.status !== "CANCELLED" &&
      i.status !== "PAID" &&
      (i.totalInr === 0 || (i.balanceDueInr ?? i.totalInr) > 0)
  );

  async function createInvoice(e: FormEvent) {
    e.preventDefault();
    if (creatingInv) return;
    setCreatingInv(true);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientId: invClientId,
          taxPercent: Number(invTax) || 0,
          dueDate: invDue,
          notes: invNotes,
          items: createItems.map((it) => ({
            description: it.description,
            quantity: Number(it.quantity) || 1,
            unitPriceInr: Number(it.unitPriceInr) || 0,
          })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setInvNotes("");
        onMessage(`Invoice ${data.invoice.invoiceNumber} created.`);
        onRefresh();
      } else {
        onMessage(data.error || "Could not create invoice.", true);
      }
    } catch {
      onMessage("Network error while creating invoice. Please try again.", true);
    } finally {
      setCreatingInv(false);
    }
  }

  function openEditModal(inv: InvoiceRecord) {
    setEditingInv(inv);
    setEditTax(String(inv.taxPercent));
    setEditDue(inv.dueDate || "");
    setEditNotes(inv.notes || "");
    setEditItems(
      inv.items.map((it) => ({
        description: it.description,
        quantity: String(it.quantity),
        unitPriceInr: String(it.unitPriceInr),
      }))
    );
  }

  async function saveEditInvoice(e: FormEvent) {
    e.preventDefault();
    if (!editingInv) return;
    const res = await fetch(`/api/admin/invoices/${editingInv.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        taxPercent: Number(editTax) || 0,
        dueDate: editDue,
        notes: editNotes,
        items: editItems.map((it) => ({
          description: it.description,
          quantity: Number(it.quantity) || 1,
          unitPriceInr: Number(it.unitPriceInr) || 0,
        })),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingInv(null);
      onMessage(pick(lang, `Invoice ${data.invoice.invoiceNumber} updated.`, "चालान अपडेट हुआ।"));
      onRefresh();
    } else {
      onMessage(data.error || "Could not update invoice.", true);
    }
  }

  async function updateInvoiceStatus(invId: string, status: InvoiceStatus) {
    const res = await fetch(`/api/admin/invoices/${invId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (res.ok) {
      onMessage(`Invoice status updated to ${status}.`);
      onRefresh();
    } else {
      onMessage(data.error || "Could not change invoice status.", true);
    }
  }

  async function confirmDeleteInvoice() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    const res = await fetch(`/api/admin/invoices/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      onMessage(pick(lang, "Invoice deleted and logged.", "चालान हटाया गया और ऑडिट लॉग में दर्ज हुआ।"));
      onRefresh();
    } else {
      onMessage(data.error || "Could not delete invoice.", true);
    }
  }

  async function recordOfflinePayment(e: FormEvent) {
    e.preventDefault();
    if (recordingPay) return;
    setRecordingPay(true);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          invoiceId: recInvId,
          amountInr: Number(recAmount) || 0,
          method: recMethod,
          referenceUtr: recUtr,
          proofNote: recNote,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRecUtr("");
        setRecNote("");
        onMessage(
          pick(
            lang,
            "Payment logged as Pending Verification. Click Verify below once confirmed in your bank/UPI statement.",
            "भुगतान सत्यापन लंबित स्थिति में दर्ज हुआ। पुष्टि के बाद नीचे सत्यापित करें पर क्लिक करें।"
          )
        );
        onRefresh();
      } else {
        onMessage(data.error || "Could not record payment.", true);
      }
    } catch {
      onMessage("Network error while recording payment. Please try again.", true);
    } finally {
      setRecordingPay(false);
    }
  }

  async function verifyPayment(id: string, decision: "VERIFIED" | "REJECTED" | "FAILED") {
    if (verifyingPayId === id) return;
    setVerifyingPayId(id);
    try {
      const res = await fetch(`/api/admin/payments/${id}/verify`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          decision,
          adminRemarks: remarksByPayId[id] || "",
          referenceUtr: utrByPayId[id] || "",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRemarksByPayId((prev) => ({ ...prev, [id]: "" }));
        setUtrByPayId((prev) => ({ ...prev, [id]: "" }));
        onMessage(`Payment marked ${decision}.`);
        onRefresh();
      } else {
        onMessage(data.error || "Could not update payment status.", true);
      }
    } catch {
      onMessage("Network error while verifying payment. Please try again.", true);
    } finally {
      setVerifyingPayId(null);
    }
  }

  function exportInvoicesCsv() {
    downloadCsv(
      `stl-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Invoice #", "Client", "Email", "Subtotal (INR)", "Tax %", "Tax (INR)", "Total (INR)", "Paid (INR)", "Pending (INR)", "Balance Due (INR)", "Status", "Overdue", "Due Date", "Issued"],
      filteredInvoices.map((inv) => [
        inv.invoiceNumber,
        inv.clientName,
        inv.clientEmail,
        inv.subtotalInr,
        inv.taxPercent,
        inv.taxAmountInr,
        inv.totalInr,
        inv.paidAmountInr ?? 0,
        inv.pendingAmountInr ?? 0,
        inv.balanceDueInr ?? inv.totalInr,
        inv.status,
        inv.isOverdue ? "YES" : "NO",
        inv.dueDate,
        inv.issuedAt,
      ])
    );
    onMessage(`Exported ${filteredInvoices.length} invoice(s) to CSV.`);
  }

  function exportPaymentsCsv() {
    downloadCsv(
      `stl-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Order ID",
        "Payment ID",
        "Payment Source",
        "UPI App",
        "Invoice #",
        "Customer",
        "Customer Contact",
        "Amount (INR)",
        "Method",
        "UTR / Ref",
        "Status",
        "Date & Time",
        "Verified By",
        "Verified At",
        "Remarks",
      ],
      filteredPayments.map((p) => [
        p.orderId || p.id,
        p.id,
        formatPaymentSource(p.source, lang),
        p.initiatedApp || "",
        p.invoiceNumber,
        p.clientName,
        [p.customerPhone, p.customerEmail].filter(Boolean).join(" / "),
        p.amountInr,
        p.method,
        p.referenceUtr || "Awaiting UTR",
        p.status,
        p.paidAt || p.initiatedAt || "",
        p.verifiedByName,
        p.verifiedAt,
        p.adminRemarks,
      ])
    );
    onMessage(`Exported ${filteredPayments.length} payment record(s) to CSV.`);
  }

  return (
    <div className="space-y-6">
      {/* Create Invoice */}
      <form
        onSubmit={createInvoice}
        className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
            {pick(lang, "Create INR Invoice", "नया INR चालान बनाएं")}
          </h2>
          <button
            type="button"
            onClick={() =>
              setCreateItems((prev) => [...prev, { description: "", quantity: "1", unitPriceInr: "" }])
            }
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
          >
            <Plus className="h-3.5 w-3.5" />
            {pick(lang, "Add Line Item", "मद जोड़ें")}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            required
            value={invClientId}
            onChange={(e) => setInvClientId(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="">{pick(lang, "Select client", "क्लाइंट चुनें")}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.email})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={28}
            value={invTax}
            onChange={(e) => setInvTax(e.target.value)}
            placeholder="GST %"
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
          />
          <input
            type="date"
            value={invDue}
            onChange={(e) => setInvDue(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
        </div>

        <div className="space-y-2">
          {createItems.map((it, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_90px_130px_auto]">
              <input
                required
                placeholder={pick(lang, "Line item description", "विवरण")}
                value={it.description}
                onChange={(e) =>
                  setCreateItems((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                  )
                }
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
              />
              <input
                required
                type="number"
                min={1}
                placeholder="Qty"
                value={it.quantity}
                onChange={(e) =>
                  setCreateItems((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                  )
                }
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
              />
              <input
                required
                type="number"
                min={1}
                placeholder="Rate ₹"
                value={it.unitPriceInr}
                onChange={(e) =>
                  setCreateItems((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, unitPriceInr: e.target.value } : row))
                  )
                }
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
              />
              {createItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setCreateItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="cursor-pointer rounded-lg border border-rose-500/30 px-2.5 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <input
          value={invNotes}
          onChange={(e) => setInvNotes(e.target.value)}
          placeholder={pick(lang, "Invoice notes (optional)", "टिप्पणी (वैकल्पिक)")}
          className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
        />

        <button
          type="submit"
          disabled={clients.length === 0 || creatingInv}
          className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] disabled:opacity-40"
        >
          {creatingInv
            ? pick(lang, "Issuing...", "जारी हो रहा है...")
            : pick(lang, "Issue Invoice", "चालान जारी करें")}
        </button>
      </form>

      {/* Record Offline Payment — Strictly Pending Verification */}
      <form
        onSubmit={recordOfflinePayment}
        className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4"
      >
        <div>
          <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
            {pick(lang, "Log Offline / Manual Payment Entry", "ऑफ़लाइन भुगतान प्रविष्टि दर्ज करें")}
          </h3>
          <p className="mt-1 text-xs text-[#98A0B8]">
            {pick(
              lang,
              "Safety rule: recorded payments start as Pending Verification and never auto-verify. Click Verify Paid below once confirmed in your bank/UPI statement.",
              "सुरक्षा नियम: दर्ज किए गए भुगतान सत्यापन लंबित स्थिति में शुरू होते हैं। बैंक/UPI पुष्टि के बाद ही सत्यापित करें।"
            )}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            required
            value={recInvId}
            onChange={(e) => {
              setRecInvId(e.target.value);
              const inv = invoices.find((i) => i.id === e.target.value);
              if (inv) setRecAmount(String(inv.balanceDueInr ?? inv.totalInr));
            }}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="">{pick(lang, "Select invoice", "चालान चुनें")}</option>
            {eligibleForPayment.map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.invoiceNumber} — Due {formatINR(inv.balanceDueInr ?? inv.totalInr)}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            min={1}
            placeholder="Amount ₹"
            value={recAmount}
            onChange={(e) => setRecAmount(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
          />
          <select
            value={recMethod}
            onChange={(e) => setRecMethod(e.target.value as PaymentMethod)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          >
            <option value="UPI">UPI</option>
            <option value="BANK_TRANSFER">BANK_TRANSFER</option>
            <option value="CASH">CASH</option>
            <option value="OTHER">OTHER</option>
          </select>
          <input
            required
            minLength={4}
            placeholder="UTR / Reference *"
            value={recUtr}
            onChange={(e) => setRecUtr(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            placeholder={pick(lang, "Note / receipt reference (optional)", "नोट (वैकल्पिक)")}
            value={recNote}
            onChange={(e) => setRecNote(e.target.value)}
            className="flex-1 rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
          />
          <button
            type="submit"
            disabled={eligibleForPayment.length === 0 || recordingPay}
            className="cursor-pointer rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 py-2 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-40"
          >
            {recordingPay
              ? pick(lang, "Logging...", "दर्ज हो रहा है...")
              : pick(lang, "Log Pending Payment", "लंबित भुगतान दर्ज करें")}
          </button>
        </div>
      </form>

      {/* Manual Payment Verification Queue & Website UPI Tracking */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
              {pick(lang, "Payment Verification Queue & UPI Orders", "भुगतान सत्यापन कतार और UPI ऑर्डर")}
            </h3>
            <p className="mt-0.5 text-[11px] text-[#98A0B8]">
              {pick(
                lang,
                "All Website UPI Payment orders and client/manual payment proofs appear here as Pending until verified against your bank statement.",
                "वेबसाइट UPI ऑर्डर और क्लाइंट/मैन्युअल भुगतान प्रमाण बैंक स्टेटमेंट से सत्यापित होने तक यहाँ लंबित दिखते हैं।"
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={payFilter}
              onChange={(e) => setPayFilter(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
            >
              <option value="ALL">All</option>
              <option value="PENDING_VERIFICATION">Pending</option>
              <option value="VERIFIED">Verified</option>
              <option value="FAILED">Failed</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <button
              type="button"
              onClick={exportPaymentsCsv}
              disabled={filteredPayments.length === 0}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <p className="text-xs text-[#98A0B8]">{pick(lang, "No payment records match.", "कोई भुगतान रिकॉर्ड नहीं।")}</p>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredPayments.map((pay) => {
              const statusMeta = getStatusMeta(pay.status, lang);
              const sourceLabel = formatPaymentSource(pay.source, lang);
              const hasUtr = Boolean(pay.referenceUtr.trim());
              const customerContact = [pay.customerPhone, pay.customerEmail].filter(Boolean).join(" · ");
              return (
                <div key={pay.id} className="space-y-3 py-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#F4F6FB]">{pay.clientName}</span>
                        <span className="font-mono text-sm font-bold text-[#00D4FF]">
                          {formatINR(pay.amountInr)}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            pay.source === "WEBSITE_UPI"
                              ? "border-[#00D4FF]/40 bg-[#00D4FF]/10 text-[#00D4FF]"
                              : "border-white/15 bg-white/5 text-[#98A0B8]"
                          }`}
                        >
                          {sourceLabel}
                        </span>
                        <span className={`font-semibold ${statusMeta.tone}`}>
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="grid gap-x-5 gap-y-1 text-[11px] text-[#98A0B8] sm:grid-cols-2 lg:grid-cols-3">
                        <p>
                          Order ID:{" "}
                          <span className="font-mono text-[#F4F6FB]">
                            {pay.orderId || pay.id}
                          </span>
                        </p>
                        <p>
                          UTR / Ref:{" "}
                          <span className={`font-mono ${hasUtr ? "text-emerald-300" : "text-amber-300"}`}>
                            {hasUtr ? pay.referenceUtr : "Awaiting UTR"}
                          </span>
                        </p>
                        <p>
                          Date & Time:{" "}
                          <span className="text-[#F4F6FB]">
                            {formatDateTime(pay.paidAt || pay.initiatedAt || "")}
                          </span>
                        </p>
                        <p>
                          Method:{" "}
                          <span className="text-[#F4F6FB]">
                            {pay.method}
                            {pay.initiatedApp ? ` (${pay.initiatedApp})` : ""}
                          </span>
                        </p>
                        <p>
                          Invoice / Ref:{" "}
                          <span className="font-mono text-[#F4F6FB]">
                            {pay.invoiceNumber || "Direct Website UPI"}
                          </span>
                        </p>
                        {customerContact && (
                          <p>
                            Contact: <span className="text-[#F4F6FB]">{customerContact}</span>
                          </p>
                        )}
                      </div>

                      {(pay.verifiedByName || pay.adminRemarks) && (
                        <p className="text-[11px] text-[#98A0B8]">
                          {pay.verifiedByName ? `Reviewed by ${pay.verifiedByName}` : ""}
                          {pay.verifiedAt ? ` (${formatDateTime(pay.verifiedAt)})` : ""}
                          {pay.adminRemarks ? ` · Note: ${pay.adminRemarks}` : ""}
                        </p>
                      )}
                    </div>

                    {pay.status === "PENDING_VERIFICATION" && (
                      <div className="flex flex-wrap items-center gap-2">
                        {!hasUtr && (
                          <input
                            placeholder="Bank UTR (to verify)..."
                            value={utrByPayId[pay.id] || ""}
                            onChange={(e) =>
                              setUtrByPayId((prev) => ({ ...prev, [pay.id]: e.target.value }))
                            }
                            className="w-40 rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 font-mono text-xs text-[#F4F6FB]"
                          />
                        )}
                        <input
                          placeholder="Remarks..."
                          value={remarksByPayId[pay.id] || ""}
                          onChange={(e) =>
                            setRemarksByPayId((prev) => ({ ...prev, [pay.id]: e.target.value }))
                          }
                          className="w-36 rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
                        />
                        <button
                          type="button"
                          disabled={
                            verifyingPayId === pay.id ||
                            (!hasUtr && (utrByPayId[pay.id] || "").trim().length < 4)
                          }
                          title={
                            !hasUtr && (utrByPayId[pay.id] || "").trim().length < 4
                              ? "Customer has not submitted UTR yet. Enter confirmed bank UTR to verify."
                              : "Verify payment against bank statement"
                          }
                          onClick={() => void verifyPayment(pay.id, "VERIFIED")}
                          className="cursor-pointer rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#05050A] disabled:opacity-40"
                        >
                          {verifyingPayId === pay.id ? "..." : "Verify Paid"}
                        </button>
                        <button
                          type="button"
                          disabled={verifyingPayId === pay.id}
                          onClick={() => void verifyPayment(pay.id, "FAILED")}
                          className="cursor-pointer rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/10 disabled:opacity-40"
                        >
                          Mark Failed
                        </button>
                        <button
                          type="button"
                          disabled={verifyingPayId === pay.id}
                          onClick={() => void verifyPayment(pay.id, "REJECTED")}
                          className="cursor-pointer rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-40"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invoices Table with Ledger */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#98A0B8]" />
              <input
                type="search"
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search invoice # or client..."
                className="rounded-lg border border-white/15 bg-[#05050A] py-1.5 pl-8 pr-3 text-xs text-[#F4F6FB]"
              />
            </label>
            <select
              value={invStatusFilter}
              onChange={(e) => setInvStatusFilter(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#05050A] px-2.5 py-1.5 text-xs text-[#F4F6FB]"
            >
              <option value="ALL">All Statuses</option>
              {INVOICE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={exportInvoicesCsv}
            disabled={filteredInvoices.length === 0}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F4F6FB] hover:border-[#00D4FF] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#98A0B8]">
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#98A0B8]">
                    {pick(lang, "No invoices found.", "कोई चालान नहीं मिला।")}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const canEdit =
                    inv.status !== "PAID" &&
                    inv.status !== "CANCELLED" &&
                    (inv.paidAmountInr ?? 0) === 0;
                  const canDelete =
                    (inv.status === "DRAFT" || inv.status === "CANCELLED") &&
                    (inv.paymentCount ?? 0) === 0;
                  return (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 font-mono text-[#F4F6FB]">
                        {inv.invoiceNumber}
                        {inv.dueDate && (
                          <span className={`block text-[10px] ${inv.isOverdue ? "text-rose-400" : "text-[#98A0B8]"}`}>
                            Due {formatDate(inv.dueDate)}
                            {inv.isOverdue ? " · OVERDUE" : ""}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#98A0B8]">{inv.clientName}</td>
                      <td className="px-4 py-3">
                        <select
                          value={inv.status}
                          onChange={(e) =>
                            void updateInvoiceStatus(inv.id, e.target.value as InvoiceStatus)
                          }
                          className={`rounded border border-white/15 bg-[#05050A] px-2 py-1 text-[11px] ${getStatusMeta(inv.status, lang).tone}`}
                        >
                          {INVOICE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F4F6FB]">
                        {formatINR(inv.totalInr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-400">
                        {formatINR(inv.paidAmountInr ?? 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#00D4FF]">
                        {formatINR(inv.balanceDueInr ?? inv.totalInr)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(inv)}
                              aria-label={`Edit ${inv.invoiceNumber}`}
                              className="cursor-pointer rounded border border-white/15 p-1 text-[#F4F6FB] hover:border-[#00D4FF]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv)}
                            aria-label={`Print ${inv.invoiceNumber}`}
                            className="cursor-pointer rounded border border-white/15 p-1 text-[#00D4FF] hover:border-[#00D4FF]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(inv)}
                              aria-label={`Delete ${inv.invoiceNumber}`}
                              className="cursor-pointer rounded border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Invoice Modal */}
      {editingInv && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={saveEditInvoice}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
                Edit {editingInv.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditingInv(null)}
                className="cursor-pointer text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {editItems.map((it, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_80px_120px_auto]">
                  <input
                    required
                    value={it.description}
                    onChange={(e) =>
                      setEditItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) =>
                      setEditItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    value={it.unitPriceInr}
                    onChange={(e) =>
                      setEditItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, unitPriceInr: e.target.value } : row))
                      )
                    }
                    className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                  />
                  {editItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setEditItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="cursor-pointer rounded-lg border border-rose-500/30 px-2.5 text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setEditItems((prev) => [...prev, { description: "", quantity: "1", unitPriceInr: "" }])
                }
                className="cursor-pointer text-xs text-[#00D4FF] hover:underline"
              >
                + Add line item
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">GST %</span>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={editTax}
                  onChange={(e) => setEditTax(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-[#98A0B8]">Due Date</span>
                <input
                  type="date"
                  value={editDue}
                  onChange={(e) => setEditDue(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Invoice notes..."
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingInv(null)}
                className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A]"
              >
                Save Invoice Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          lang={lang}
          title={pick(lang, `Delete ${deleteTarget.invoiceNumber}?`, `${deleteTarget.invoiceNumber} हटाएं?`)}
          message={pick(
            lang,
            `Delete this ${deleteTarget.status} invoice (${formatINR(deleteTarget.totalInr)})? Only draft/cancelled invoices with no linked payments may be deleted. This action is audited.`,
            `इस ${deleteTarget.status} चालान (${formatINR(deleteTarget.totalInr)}) को हटाएं?`
          )}
          onConfirm={() => void confirmDeleteInvoice()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
