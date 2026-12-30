import { CreditCard, Printer, X } from "lucide-react";
import type { InvoiceRecord, Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  formatDate,
  formatINR,
  getSettingValue,
  getStatusMeta,
  isPlaceholderText,
  isSettingEnabled,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";

interface InvoicePrintViewProps {
  invoice: InvoiceRecord;
  settings: SiteSetting[];
  lang: Language;
  onClose: () => void;
  onPayNow?: (invoice: InvoiceRecord) => void;
}

export function InvoicePrintView({
  invoice,
  settings,
  lang,
  onClose,
  onPayNow,
}: InvoicePrintViewProps) {
  const upiEnabled = isSettingEnabled(settings, "upi_enabled", true);
  const payBtnVisible = isSettingEnabled(settings, "upi_pay_button_visible", true);
  const canPay =
    upiEnabled &&
    payBtnVisible &&
    invoice.status !== "PAID" &&
    invoice.status !== "CANCELLED" &&
    (invoice.balanceDueInr ?? invoice.totalInr) > 0;
  const brand = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const rawLogo = getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO);
  const brandLogo = safeAssetOrHttpUrl(rawLogo) || DEFAULT_BRAND_LOGO;
  const owner = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const address = getSettingValue(settings, "business_address", lang);
  const email = getSettingValue(settings, "contact_email", lang);
  const gst = getSettingValue(settings, "gst_number", lang);
  const upi = getSettingValue(settings, "upi_id", lang);
  const bank = getSettingValue(settings, "bank_details", lang);
  const upiInstructions = getSettingValue(settings, "upi_instructions", lang, "");
  const statusMeta = getStatusMeta(invoice.status, lang);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4 print-invoice-backdrop">
      <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0C0E18] p-4 sm:p-8 print-invoice">
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <p className="font-display min-w-0 text-sm font-semibold text-[#F4F6FB]">
            {invoice.invoiceNumber} <span aria-hidden="true">·</span>{" "}
            <span className={statusMeta.tone}>{statusMeta.label}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {onPayNow && canPay && (
              <button
                type="button"
                onClick={() => onPayNow(invoice)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
              >
                <CreditCard className="h-3.5 w-3.5" />
                {pick(lang, "Pay Now", "भुगतान करें")}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-3.5 py-2 text-xs font-semibold text-[#05050A]"
            >
              <Printer className="h-3.5 w-3.5" />
              {pick(lang, "Print / Save PDF", "प्रिंट / PDF सहेजें")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-8">
          <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 sm:flex-row">
            <div className="flex items-start gap-3.5">
              <img
                src={brandLogo}
                alt={`${brand} Logo`}
                className="h-14 w-[68px] sm:h-16 sm:w-[76px] shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain"
              />
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  {brand}
                </h2>
                <p className="mt-1 text-xs opacity-75">{owner} · Founder &amp; CEO</p>
                <p className="mt-2 text-xs opacity-75">{address}</p>
                <p className="text-xs opacity-75">{email}</p>
                {gst && !isPlaceholderText(gst) && (
                  <p className="mt-1 text-xs opacity-75">GSTIN: {gst}</p>
                )}
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs opacity-70">{pick(lang, "Invoice", "चालान")}</p>
              <p className="font-mono text-xl font-semibold tabular-nums">
                {invoice.invoiceNumber}
              </p>
              <p className="mt-2 text-xs opacity-75">
                {pick(lang, "Issued:", "जारी:")} {formatDate(invoice.issuedAt)}
              </p>
              {invoice.dueDate && (
                <p className="text-xs opacity-75">
                  {pick(lang, "Due:", "देय तिथि:")} {formatDate(invoice.dueDate)}
                </p>
              )}
              <p className="mt-2 text-xs font-semibold">
                {pick(lang, "Status:", "स्थिति:")} {statusMeta.label}
              </p>
            </div>
          </div>

          <div className="text-xs">
            <p className="opacity-70">{pick(lang, "Billed To", "प्राप्तकर्ता")}</p>
            <p className="mt-1 text-sm font-semibold">{invoice.clientName}</p>
            {invoice.clientCompany && <p>{invoice.clientCompany}</p>}
            <p className="opacity-80">{invoice.clientEmail}</p>
            {invoice.clientAddress && <p className="opacity-80">{invoice.clientAddress}</p>}
            {invoice.clientGst && <p className="opacity-80">GSTIN: {invoice.clientGst}</p>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 text-xs opacity-75">
                  <th className="py-2.5 pr-4">{pick(lang, "Description", "विवरण")}</th>
                  <th className="py-2.5 px-3 text-right">{pick(lang, "Qty", "मात्रा")}</th>
                  <th className="py-2.5 px-3 text-right">{pick(lang, "Rate (₹)", "दर (₹)")}</th>
                  <th className="py-2.5 pl-3 text-right">{pick(lang, "Amount (₹)", "राशि (₹)")}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr key={item.id} className="border-b border-white/10">
                    <td className="py-3 pr-4">{item.description}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatINR(item.unitPriceInr)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums">
                      {formatINR(item.lineTotalInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <dl className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="opacity-75">{pick(lang, "Subtotal", "उप-योग")}</dt>
                <dd className="font-mono tabular-nums">{formatINR(invoice.subtotalInr)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="opacity-75">
                  {pick(lang, `GST / Tax (${invoice.taxPercent}%)`, `जीएसटी / कर (${invoice.taxPercent}%)`)}
                </dt>
                <dd className="font-mono tabular-nums">{formatINR(invoice.taxAmountInr)}</dd>
              </div>
              <div className="flex justify-between border-t border-white/15 pt-2 text-base font-bold">
                <dt>{pick(lang, "Total (INR)", "कुल राशि (INR)")}</dt>
                <dd className="font-mono tabular-nums">{formatINR(invoice.totalInr)}</dd>
              </div>
              <div className="flex justify-between text-xs pt-1">
                <dt className="opacity-75">{pick(lang, "Verified Paid", "सत्यापित भुगतान")}</dt>
                <dd className="font-mono tabular-nums text-emerald-400">
                  {formatINR(invoice.paidAmountInr ?? 0)}
                </dd>
              </div>
              {(invoice.pendingAmountInr ?? 0) > 0 && (
                <div className="flex justify-between text-xs">
                  <dt className="opacity-75">
                    {pick(lang, "Pending Verification", "सत्यापन लंबित")}
                  </dt>
                  <dd className="font-mono tabular-nums text-amber-300">
                    {formatINR(invoice.pendingAmountInr ?? 0)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-semibold">
                <dt>{pick(lang, "Balance Due", "शेष देय राशि")}</dt>
                <dd className={`font-mono tabular-nums ${invoice.isOverdue ? "text-rose-400" : "text-[#00D4FF]"}`}>
                  {formatINR(invoice.balanceDueInr ?? invoice.totalInr)}
                  {invoice.isOverdue ? ` · ${pick(lang, "OVERDUE", "अतिदेय")}` : ""}
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-white/10 pt-5 text-xs space-y-1.5 opacity-85 break-words">
            <p className="font-semibold">
              {pick(lang, "Manual Payment Instructions (Zero Gateway Fees)", "मैन्युअल भुगतान निर्देश (शून्य गेटवे शुल्क)")}
            </p>
            {upi && !isPlaceholderText(upi) && <p className="break-all">UPI ID: {upi}</p>}
            {bank && !isPlaceholderText(bank) && <p>Bank Transfer: {bank}</p>}
            {upiInstructions && !isPlaceholderText(upiInstructions) && (
              <p className="pt-1 opacity-80">{upiInstructions}</p>
            )}
            {invoice.notes && <p className="pt-2 opacity-80">{invoice.notes}</p>}
            {onPayNow && canPay && (
              <div className="no-print pt-3">
                <button
                  type="button"
                  onClick={() => onPayNow(invoice)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-bold text-[#05050A] hover:opacity-90"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {pick(
                    lang,
                    `Pay Now via UPI / QR (${formatINR(invoice.balanceDueInr ?? invoice.totalInr)})`,
                    `UPI / QR से अभी भुगतान करें (${formatINR(invoice.balanceDueInr ?? invoice.totalInr)})`
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
