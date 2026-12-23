import { useState } from "react";
import { ArrowLeft, Copy, Download, ExternalLink, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import type { Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  formatINR,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
  safeUpiHref,
} from "../lib/format";

interface UpiPaymentPageProps {
  lang: Language;
  settings: SiteSetting[];
  invoiceNumber?: string;
  amountInr?: number;
  clientName?: string;
  onGoHome: () => void;
  onGoPortal: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function UpiPaymentPage({
  lang,
  settings,
  invoiceNumber,
  amountInr = 25000,
  clientName,
  onGoHome,
  onGoPortal,
  onMessage,
}: UpiPaymentPageProps) {
  const [copied, setCopied] = useState(false);
  const [customAmount, setCustomAmount] = useState(String(amountInr));

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;
  const ownerName = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const upiId = getSettingValue(settings, "upi_id", lang, "8016252377@ybl");

  const qrSetting = settings.find((s) => s.key === "upi_qr_image");
  const qrRaw = qrSetting ? qrSetting.valueEn.trim() : "";
  const qrImage = qrRaw ? safeAssetOrHttpUrl(qrRaw) : null;

  const numericAmount = Math.max(1, Number(customAmount) || amountInr);
  const refNote = invoiceNumber
    ? `Invoice #${invoiceNumber} — ${brandName}`
    : `Payment to ${brandName}`;

  const upiLink = safeUpiHref(upiId, numericAmount, ownerName, refNote);

  const fallbackQrDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(
    upiLink || `upi://pay?pa=${upiId}&pn=${encodeURIComponent(ownerName)}&am=${numericAmount}&cu=INR&tn=${encodeURIComponent(refNote)}`
  )}`;

  const activeQrSrc = qrImage || fallbackQrDataUrl;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16 space-y-8">
      {/* Top Bar Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#98A0B8] transition-colors hover:text-[#00D4FF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {pick(lang, "Back to Website", "वेबसाइट पर वापस जाएं")}
        </button>
        <button
          type="button"
          onClick={onGoPortal}
          className="cursor-pointer text-xs font-medium text-[#C4B5FD] transition-colors hover:text-[#00D4FF]"
        >
          {pick(lang, "Client Portal & Invoices", "क्लाइंट पोर्टल और चालान")}
        </button>
      </div>

      {/* Main Payment Card */}
      <div className="overflow-hidden rounded-2xl border border-[#00D4FF]/40 bg-[#0C0E18] shadow-2xl">
        {/* Header */}
        <div className="border-b border-white/10 bg-gradient-to-r from-[#070914] via-[#0A0D1D] to-[#05050A] p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <img
                src={brandLogo}
                alt={brandName}
                referrerPolicy="no-referrer"
                className="h-12 w-14 shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-md"
              />
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                  {pick(lang, "Official UPI Payment Gateway", "आधिकारिक UPI भुगतान गेटवे")}
                </span>
                <h1 className="font-display mt-1 text-2xl font-bold text-[#F4F6FB]">
                  {brandName}
                </h1>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs text-[#98A0B8]">
                {invoiceNumber ? `Invoice #${invoiceNumber}` : pick(lang, "Direct Payment", "प्रत्यक्ष भुगतान")}
              </p>
              <p className="font-mono mt-1 text-2xl font-bold tabular-nums text-[#00D4FF]">
                {formatINR(numericAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Amount customizer if general payment */}
        <div className="border-b border-white/10 bg-[#05050A]/60 px-6 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#98A0B8]">
              <p className="font-semibold text-[#F4F6FB]">
                {pick(lang, "Payment Amount (INR)", "भुगतान राशि (INR)")}
              </p>
              <p>
                {pick(lang, "Modify amount below if paying a custom invoice total.", "आवश्यकतानुसार राशि बदलें।")}
              </p>
            </div>
            <div className="relative w-full sm:w-48">
              <span className="absolute inset-y-0 left-3 flex items-center font-mono text-sm text-[#98A0B8]">₹</span>
              <input
                type="number"
                min={1}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] py-2 pl-7 pr-3 font-mono text-sm tabular-nums text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Two Options Section: UPI Apps vs QR Code */}
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2">
          {/* Option 1: Pay using UPI Apps */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-6 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 text-[#00D4FF]">
                <Smartphone className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                {pick(lang, "Option 1: Pay using UPI Apps", "विकल्प 1: UPI ऐप्स से भुगतान करें")}
              </h2>
              <p className="text-xs leading-relaxed text-[#98A0B8]">
                {pick(
                  lang,
                  "Clicking the button below directly launches Google Pay, PhonePe, Paytm, or BHIM with the exact amount and payee details pre-filled.",
                  "नीचे दिए गए बटन पर क्लिक करके Google Pay, PhonePe या Paytm सीधे खोलें।"
                )}
              </p>
            </div>

            <div className="space-y-3 rounded-lg border border-white/10 bg-[#0C0E18] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#98A0B8]">UPI ID:</span>
                <span className="font-mono font-semibold text-[#F4F6FB]">{upiId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#98A0B8]">Payee:</span>
                <span className="text-[#F4F6FB]">{ownerName} ({brandName})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#98A0B8]">Reference Note:</span>
                <span className="font-mono text-[#00D4FF] truncate max-w-[180px]">{refNote}</span>
              </div>
            </div>

            {upiLink ? (
              <a
                href={upiLink}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00D4FF] px-6 text-sm font-bold text-[#05050A] hover:opacity-90"
              >
                <ExternalLink className="h-4 w-4" />
                {pick(lang, "Pay with UPI (GPay / PhonePe / Paytm)", "UPI से भुगतान करें")}
              </a>
            ) : (
              <button
                disabled
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-white/10 px-6 text-sm font-semibold text-[#98A0B8] opacity-50"
              >
                UPI Link Unavailable
              </button>
            )}
          </div>

          {/* Option 2: Pay using QR Code */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-6 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/10 text-purple-300">
                <QrCode className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                {pick(lang, "Option 2: Pay using QR Code", "विकल्प 2: QR कोड से भुगतान करें")}
              </h2>
              <p className="text-xs leading-relaxed text-[#98A0B8]">
                {pick(
                  lang,
                  "Scan the official PhonePe / Bank QR code below using any scanner app to complete your secure transfer.",
                  "किसी भी UPI स्कैनर ऐप से नीचे दिए गए आधिकारिक QR कोड को स्कैन करें।"
                )}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative aspect-square w-56 overflow-hidden rounded-xl border border-white/20 bg-white p-3 shadow-xl">
                <img
                  src={activeQrSrc}
                  alt="Official PhonePe QR Code"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-2 font-display text-xs font-bold text-[#F4F6FB]">
                {ownerName} · {brandName}
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <a
                href={activeQrSrc}
                download={`UPI-QR-${invoiceNumber || "payment"}.png`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-[#0C0E18] px-4 text-xs font-semibold text-[#F4F6FB] hover:border-[#00D4FF]"
              >
                <Download className="h-4 w-4 text-[#00D4FF]" />
                {pick(lang, "Download QR", "QR डाउनलोड")}
              </a>

              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(upiId);
                  setCopied(true);
                  onMessage("UPI ID copied to clipboard.");
                  setTimeout(() => setCopied(false), 3000);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20"
              >
                <Copy className="h-4 w-4" />
                {copied ? pick(lang, "Copied!", "कॉपी हो गया!") : pick(lang, "Copy UPI ID", "UPI ID कॉपी करें")}
              </button>
            </div>
          </div>
        </div>

        {/* Security / Verification Notice */}
        <div className="border-t border-white/10 bg-[#070914] p-6 text-center text-xs text-[#98A0B8]">
          <p className="font-medium text-[#F4F6FB]">
            {pick(
              lang,
              "Secure Verification Notice: Payments are processed via zero-fee direct UPI. Once transferred, submit your UTR / Transaction Reference in the Client Portal to verify and mark your invoice Paid.",
              "सुरक्षित सत्यापन सूचना: भुगतान के बाद अपने क्लाइंट पोर्टल में UTR नंबर जमा करें।"
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoPortal}
              className="cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
            >
              {pick(lang, "Go to Client Portal to Submit UTR", "क्लाइंट पोर्टल पर UTR जमा करें")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
