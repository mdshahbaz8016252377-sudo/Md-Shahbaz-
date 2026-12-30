import { useEffect, useState } from "react";
import { Download, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { Language, SiteSetting } from "../types";
import { copyTextSafely, formatINR, getSettingValue, isPlaceholderText, isSettingEnabled, pick, safeAssetOrHttpUrl, safeUpiHref } from "../lib/format";

interface UpiPaymentModalProps {
  lang: Language;
  settings: SiteSetting[];
  invoiceId?: string;
  invoiceNumber?: string;
  amountInr: number;
  clientName?: string;
  onClose: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function UpiPaymentModal({
  lang,
  settings,
  invoiceNumber,
  amountInr,
  clientName,
  onClose,
  onMessage,
}: UpiPaymentModalProps) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const upiId = getSettingValue(settings, "upi_id", lang, "8016252377@ybl").trim();
  const upiPayeeName = getSettingValue(settings, "owner_name", "en", "MD SHAHBAZ");
  const refBrandName = getSettingValue(settings, "brand_name", "en", "SHAHBAZ TECH LABS");
  const upiEnabled = isSettingEnabled(settings, "upi_enabled", true);
  const upiInstructions = getSettingValue(settings, "upi_instructions", lang, "");
  const rawBankDetails = getSettingValue(settings, "bank_details", lang, "").trim();
  const bankDetails =
    rawBankDetails && !isPlaceholderText(rawBankDetails) ? rawBankDetails : "";

  const qrSetting = settings.find((s) => s.key === "upi_qr_image");
  const qrRaw = qrSetting ? qrSetting.valueEn.trim() : "";
  const qrImage = qrRaw ? safeAssetOrHttpUrl(qrRaw) : null;

  useEffect(() => {
    setQrFailed(false);
  }, [qrImage]);

  const cleanInvoiceRef = invoiceNumber?.trim() || "";
  const refNote = cleanInvoiceRef
    ? `Invoice ${cleanInvoiceRef} - ${refBrandName}`
    : `Payment to ${refBrandName}`;

  const upiLink = safeUpiHref(upiId, amountInr, upiPayeeName, refNote);
  const upiLinkNoAmount = safeUpiHref(upiId, amountInr, upiPayeeName, refNote, undefined, {
    includeAmount: false,
  });

  const fallbackQrDataUrl = upiLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(upiLink)}`
    : "";

  const activeQrSrc = qrImage && !qrFailed ? qrImage : fallbackQrDataUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#00D4FF]/40 bg-[#0C0E18] p-4 shadow-2xl space-y-4 sm:p-6 sm:space-y-6">
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF]">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              {pick(lang, "Secure UPI Payment", "सुरक्षित UPI भुगतान")}
            </span>
            <h2 className="font-display mt-1 text-xl font-bold text-[#F4F6FB]">
              {pick(lang, "Pay via UPI QR or App", "UPI QR या ऐप से भुगतान करें")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded-lg border border-white/15 p-1.5 text-[#98A0B8] hover:text-[#F4F6FB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#05050A] p-4 text-center space-y-3 sm:p-5">
          <div className="relative flex aspect-square w-44 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white p-2.5 shadow-lg sm:w-52">
            {activeQrSrc ? (
              <img
                src={activeQrSrc}
                alt="UPI QR Code"
                referrerPolicy="no-referrer"
                onError={() => setQrFailed(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="px-3 text-center text-xs font-medium text-slate-600">
                {pick(lang, "QR unavailable", "QR उपलब्ध नहीं")}
              </span>
            )}
          </div>

          <div>
            <p className="text-xs text-[#98A0B8]">
              {pick(lang, "Scan with GPay, PhonePe, Paytm or any UPI app", "GPay, PhonePe, Paytm से स्कैन करें")}
            </p>
            <p className="font-mono mt-1 text-lg font-bold text-[#00D4FF]">
              {formatINR(amountInr)}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#05050A] px-3.5 py-3 sm:px-4">
            <div className="min-w-0">
              <p className="text-[#98A0B8]">{pick(lang, "Merchant UPI ID", "मर्चेंट UPI आईडी")}</p>
              <p className="break-all font-mono font-semibold text-[#F4F6FB]">{upiId}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void copyTextSafely(upiId).then((ok) => {
                  if (ok) {
                    setCopiedUpi(true);
                    onMessage(pick(lang, "UPI ID copied to clipboard.", "UPI ID कॉपी हो गई।"));
                    setTimeout(() => setCopiedUpi(false), 3000);
                  } else {
                    onMessage(
                      pick(lang, `Please copy UPI ID manually: ${upiId}`, `कृपया UPI ID स्वयं कॉपी करें: ${upiId}`),
                      true
                    );
                  }
                });
              }}
              className="cursor-pointer rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
            >
              {copiedUpi ? pick(lang, "Copied!", "कॉपी हो गया!") : pick(lang, "Copy UPI ID", "UPI ID कॉपी करें")}
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#05050A] p-3 text-xs space-y-1 text-[#98A0B8]">
            <p className="flex justify-between">
              <span>{pick(lang, "Reference / Note:", "संदर्भ नोट:")}</span>
              <span className="font-mono text-[#F4F6FB]">{invoiceNumber ? `Invoice #${invoiceNumber}` : "General Payment"}</span>
            </p>
            {clientName && (
              <p className="flex justify-between">
                <span>{pick(lang, "Client:", "क्लाइंट:")}</span>
                <span className="text-[#F4F6FB]">{clientName}</span>
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {upiEnabled && upiLink ? (
            <a
              href={upiLink}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00D4FF] px-4 py-2.5 text-xs font-bold text-[#05050A] hover:opacity-90"
            >
              <ExternalLink className="h-4 w-4" />
              {pick(lang, "Open UPI App (GPay/PhonePe)", "UPI ऐप खोलें")}
            </a>
          ) : (
            <button
              disabled
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white/10 px-4 py-2.5 text-xs text-[#98A0B8] opacity-50"
            >
              {upiEnabled ? "UPI Link Unavailable" : pick(lang, "UPI Paused", "UPI बंद")}
            </button>
          )}

          {activeQrSrc ? (
            <a
              href={activeQrSrc}
              download={`UPI-QR-${invoiceNumber || "payment"}.png`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#05050A] px-4 py-2.5 text-xs font-semibold text-[#F4F6FB] hover:border-[#00D4FF]"
            >
              <Download className="h-4 w-4 text-[#00D4FF]" />
              {pick(lang, "Download QR Code", "QR कोड डाउनलोड करें")}
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#05050A] px-4 py-2.5 text-xs font-semibold text-[#98A0B8] opacity-50"
            >
              <Download className="h-4 w-4" />
              {pick(lang, "QR Unavailable", "QR अनुपलब्ध")}
            </button>
          )}
        </div>

        {upiEnabled && upiLinkNoAmount && (
          <div className="text-center">
            <a
              href={upiLinkNoAmount}
              className="inline-flex cursor-pointer items-center justify-center text-[11px] font-medium text-[#00D4FF] underline hover:text-[#C4B5FD]"
            >
              {pick(
                lang,
                "App blocked pre-filled amount? Open UPI app and enter amount manually",
                "ऐप ने पूर्व-निर्धारित राशि रोकी? UPI ऐप खोलें और राशि स्वयं दर्ज करें"
              )}
            </a>
          </div>
        )}

        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-[11px] leading-relaxed text-amber-200/90 space-y-1">
          <p>
            {pick(
              lang,
              `If Paytm, PhonePe, or another UPI app declines the payment for security reasons, copy ${upiId}, open your UPI app directly, choose 'To UPI ID', enter ${formatINR(amountInr)} manually, or scan the Official QR above.`,
              `यदि Paytm, PhonePe या कोई UPI ऐप सुरक्षा कारणों से भुगतान अस्वीकार करे, तो ${upiId} कॉपी करें, सीधे अपना UPI ऐप खोलें, 'To UPI ID' चुनें और ${formatINR(amountInr)} दर्ज करें, या ऊपर दिया QR स्कैन करें।`
            )}
          </p>
          {bankDetails && (
            <p className="font-mono text-amber-100">
              {pick(lang, "Bank Transfer:", "बैंक ट्रांसफर:")} {bankDetails}
            </p>
          )}
        </div>

        <p className="text-center text-[11px] text-[#98A0B8]">
          {upiInstructions ||
            pick(
              lang,
              "After completing payment in your UPI app, submit the UTR / Transaction Reference in your client dashboard so our team can verify and mark your invoice as Paid.",
              "UPI ऐप से भुगतान करने के बाद, अपने डैशबोर्ड में UTR नंबर जमा करें ताकि हमारी टीम आपके चालान का सत्यापन कर सके।"
            )}
        </p>
      </div>
    </div>
  );
}
