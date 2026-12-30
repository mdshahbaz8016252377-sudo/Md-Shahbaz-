import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import type { Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  formatINR,
  getSettingValue,
  getUpiDirectLinks,
  isSettingEnabled,
  pick,
  safeAssetOrHttpUrl,
  safeUpiHref,
  safeWhatsAppHref,
} from "../lib/format";

interface UpiPaymentPageProps {
  lang: Language;
  settings: SiteSetting[];
  authToken?: string;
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
  authToken,
  invoiceNumber,
  amountInr = 25000,
  clientName,
  onGoHome,
  onGoPortal,
  onMessage,
}: UpiPaymentPageProps) {
  const [copied, setCopied] = useState(false);
  const [customAmount, setCustomAmount] = useState(String(amountInr));
  const [showFallback, setShowFallback] = useState(false);
  const [launchingApp, setLaunchingApp] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [utrNumber, setUtrNumber] = useState("");
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [utrStatus, setUtrStatus] = useState<"idle" | "saved" | "manual">("idle");
  const [utrNotice, setUtrNotice] = useState("");
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCustomAmount(String(amountInr));
  }, [amountInr]);

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const upiPayeeName = getSettingValue(settings, "brand_name", "en", "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;
  const ownerName = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const upiId = getSettingValue(settings, "upi_id", lang, "8016252377@ybl").trim();
  const upiEnabled = isSettingEnabled(settings, "upi_enabled", true);
  const upiInstructions = getSettingValue(
    settings,
    "upi_instructions",
    lang,
    pick(
      lang,
      "Pay via any UPI app (PhonePe, Google Pay, Paytm, BHIM) or scan the official QR code. After transfer, share your 12-digit UTR / Reference number for manual verification. Invoices remain Pending until bank credit is confirmed.",
      "किसी भी UPI ऐप (PhonePe, Google Pay, Paytm, BHIM) से भुगतान करें या आधिकारिक QR कोड स्कैन करें। भुगतान के बाद सत्यापन हेतु 12-अंकों का UTR नंबर साझा करें। बैंक क्रेडिट की पुष्टि होने तक चालान लंबित (Pending) रहेगा।"
    )
  );
  const bankDetails = getSettingValue(settings, "bank_details", lang, "");
  const whatsappNumber = getSettingValue(settings, "whatsapp_number", lang, "+91 8016252377");

  const qrSetting = settings.find((s) => s.key === "upi_qr_image");
  const qrRaw = qrSetting ? qrSetting.valueEn.trim() : "";
  const qrImage = qrRaw ? safeAssetOrHttpUrl(qrRaw) : null;

  useEffect(() => {
    setQrFailed(false);
  }, [qrImage]);

  const parsedCustomAmount = Number(customAmount);
  const numericAmount =
    Number.isFinite(parsedCustomAmount) && parsedCustomAmount >= 1
      ? Math.round(parsedCustomAmount)
      : Math.max(1, Math.round(amountInr));
  const cleanInvoiceRef = invoiceNumber?.trim() || "";
  const refNote = cleanInvoiceRef
    ? `Invoice ${cleanInvoiceRef} - ${upiPayeeName}`
    : `Payment to ${upiPayeeName}`;

  // Standard P2P-safe UPI URI format (literal @, ASCII payee/note, no unauthorized P2M tr param)
  const upiLink = safeUpiHref(upiId, numericAmount, upiPayeeName, refNote);
  const upiLinkNoAmount = safeUpiHref(upiId, numericAmount, upiPayeeName, refNote, undefined, {
    includeAmount: false,
  });
  const directLinks = getUpiDirectLinks(upiId, numericAmount, upiPayeeName, refNote);

  const fallbackQrDataUrl = upiLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(upiLink)}`
    : "";

  const activeQrSrc = qrImage && !qrFailed ? qrImage : fallbackQrDataUrl;
  const utrWhatsappHref = safeWhatsAppHref(
    whatsappNumber,
    `Hello ${brandName}, I transferred ${formatINR(numericAmount)} via UPI${invoiceNumber ? ` for Invoice #${invoiceNumber}` : ""}. UTR/Ref: ${utrNumber.trim()}`
  );

  // Handle Intent Launch with 2.5s fallback detection on Android Chrome & browsers
  const handleIntentClick = (appName = "UPI App") => {
    setLaunchingApp(true);
    setShowFallback(false);

    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
    }

    // If an app opens on Android, Android Chrome moves to background (visibilityState becomes 'hidden')
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
        }
        setLaunchingApp(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility, { once: true });

    // If after 2.5s the page is still visible, the OS either has no UPI app or didn't launch
    fallbackTimerRef.current = setTimeout(() => {
      setLaunchingApp(false);
      setShowFallback(true);
    }, 2500);

    onMessage(
      pick(
        lang,
        `Launching ${appName}... If app doesn't open, use QR code or direct UPI ID below.`,
        `${appName} खोला जा रहा है... यदि ऐप न खुले तो नीचे दिया गया QR कोड स्कैन करें।`
      )
    );
  };

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  const handleCopyUpi = () => {
    void navigator.clipboard?.writeText(upiId);
    setCopied(true);
    onMessage(pick(lang, "UPI ID copied: " + upiId, "UPI ID कॉपी हो गई: " + upiId));
    setTimeout(() => setCopied(false), 3000);
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUtr = utrNumber.trim();
    if (cleanedUtr.length < 6) {
      onMessage(
        pick(
          lang,
          "Please enter a valid 12-digit UPI UTR / Reference number.",
          "कृपया वैध 12-अंकों का UPI UTR नंबर दर्ज करें।"
        ),
        true
      );
      return;
    }

    if (authToken && invoiceNumber?.trim()) {
      setUtrSubmitting(true);
      try {
        const overviewRes = await fetch("/api/client/overview", {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (overviewRes.ok) {
          const overview = (await overviewRes.json()) as {
            invoices?: Array<{ id: string; invoiceNumber: string; status: string }>;
          };
          const matched = overview.invoices?.find(
            (inv) => inv.invoiceNumber.toLowerCase() === invoiceNumber.trim().toLowerCase()
          );
          if (matched) {
            const payRes = await fetch("/api/client/payments", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({
                invoiceId: matched.id,
                amountInr: Math.round(numericAmount),
                method: "UPI",
                referenceUtr: cleanedUtr,
                proofNote: `Submitted from /payment page for ${matched.invoiceNumber}`,
              }),
            });
            if (payRes.ok) {
              setUtrStatus("saved");
              setUtrNotice(
                pick(
                  lang,
                  `UTR ${cleanedUtr} saved for Invoice #${matched.invoiceNumber}. Status is PENDING VERIFICATION until our admin confirms bank credit.`,
                  `चालान #${matched.invoiceNumber} के लिए UTR ${cleanedUtr} सहेजा गया। सत्यापन पूरा होने तक स्थिति लंबित रहेगी।`
                )
              );
              onMessage(
                pick(
                  lang,
                  `UTR ${cleanedUtr} submitted as Pending Verification.`,
                  `UTR ${cleanedUtr} सत्यापन हेतु जमा हो गया।`
                )
              );
              setUtrSubmitting(false);
              return;
            }
            const errData = (await payRes.json().catch(() => ({}))) as { error?: string };
            onMessage(errData.error || "Could not submit payment proof.", true);
            setUtrSubmitting(false);
            return;
          }
        }
      } catch {
        onMessage(
          pick(
            lang,
            "Network error while saving UTR. Please try again or share via Client Portal.",
            "UTR सहेजते समय नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"
          ),
          true
        );
        setUtrSubmitting(false);
        return;
      }
      setUtrSubmitting(false);
    }

    // Honest unauthenticated / non-invoice fallback: never fake database persistence.
    setUtrStatus("manual");
    setUtrNotice(
      pick(
        lang,
        authToken
          ? `No matching invoice was found for automatic linking. Please submit UTR ${cleanedUtr} against your invoice inside the Client Portal, or share it with us on WhatsApp.`
          : `You are not signed in, so UTR ${cleanedUtr} has NOT been recorded on the server yet. Please sign in to the Client Portal to attach it to your invoice, or share it directly on WhatsApp for manual verification.`,
        authToken
          ? `स्वचालित मिलान हेतु कोई चालान नहीं मिला। कृपया क्लाइंट पोर्टल में अपने चालान के साथ UTR ${cleanedUtr} जमा करें या व्हाट्सएप पर भेजें।`
          : `आप लॉग इन नहीं हैं, इसलिए UTR ${cleanedUtr} अभी सर्वर पर सहेजा नहीं गया है। सत्यापन हेतु कृपया क्लाइंट पोर्टल में लॉग इन करें या व्हाट्सएप पर साझा करें।`
      )
    );
    onMessage(
      pick(
        lang,
        "Sign in to the Client Portal or share your UTR on WhatsApp to record it.",
        "UTR दर्ज करने के लिए क्लाइंट पोर्टल में लॉग इन करें या व्हाट्सएप पर भेजें।"
      )
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14 space-y-6">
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
                  {pick(lang, "Official Zero-Fee UPI Payment Gateway", "आधिकारिक शून्य-शुल्क UPI भुगतान गेटवे")}
                </span>
                <h1 className="font-display mt-0.5 text-2xl font-bold text-[#F4F6FB]">
                  {brandName}
                </h1>
                <p className="text-xs text-[#98A0B8]">
                  {ownerName} · {pick(lang, "Founder & CEO", "संस्थापक एवं सीईओ")}
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                {pick(lang, "STATUS: PENDING VERIFICATION", "स्थिति: सत्यापन लंबित")}
              </div>
              <p className="font-mono mt-1 text-2xl font-bold tabular-nums text-[#00D4FF]">
                {formatINR(numericAmount)}
              </p>
              <p className="text-[11px] text-[#98A0B8]">
                {invoiceNumber ? `Invoice #${invoiceNumber}` : pick(lang, "Custom / Direct Order", "प्रत्यक्ष भुगतान")}
              </p>
            </div>
          </div>
        </div>

        {/* Amount Customizer Bar */}
        <div className="border-b border-white/10 bg-[#05050A]/70 px-6 py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#98A0B8]">
              <p className="font-semibold text-[#F4F6FB]">
                {pick(lang, "Payable Amount (INR)", "भुगतान राशि (INR)")}
              </p>
              <p className="text-[11px]">
                {invoiceNumber
                  ? pick(lang, `Pre-filled for invoice #${invoiceNumber}.`, `चालान #${invoiceNumber} के लिए निर्धारित।`)
                  : pick(lang, "Enter the exact project or milestone amount.", "सटीक राशि दर्ज करें।")}
              </p>
            </div>
            <div className="relative w-full sm:w-48">
              <span className="absolute inset-y-0 left-3 flex items-center font-mono text-sm font-semibold text-[#98A0B8]">₹</span>
              <input
                type="number"
                min={1}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] py-1.5 pl-7 pr-3 font-mono text-sm tabular-nums text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Disabled UPI Notice */}
        {!upiEnabled && (
          <div className="border-b border-amber-400/30 bg-amber-500/10 px-6 py-4 text-xs text-amber-200 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-amber-100">
                {pick(
                  lang,
                  "UPI payments are temporarily paused by the administrator.",
                  "एडमिन द्वारा UPI भुगतान अस्थायी रूप से रोके गए हैं।"
                )}
              </p>
              <p className="text-[11px] leading-relaxed">
                {pick(
                  lang,
                  "Please contact our team or use bank transfer details below before sending funds.",
                  "कृपया भुगतान से पहले हमारी टीम से संपर्क करें या नीचे दिए गए बैंक विवरण का उपयोग करें।"
                )}
              </p>
              {bankDetails && (
                <p className="font-mono text-[11px] text-amber-100 pt-1">{bankDetails}</p>
              )}
            </div>
          </div>
        )}

        {/* Two Columns: Option 1 (UPI Apps) vs Option 2 (QR Code) */}
        <div className="grid gap-6 p-4 sm:p-8 lg:grid-cols-2">
          {/* OPTION 1: Pay using UPI Apps (Android Intent Chooser) */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-4 space-y-5 sm:p-6">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 text-[#00D4FF]">
                <Smartphone className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                  {pick(lang, "Option 1: Pay with UPI Apps", "विकल्प 1: UPI ऐप्स से भुगतान")}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#98A0B8]">
                  {pick(
                    lang,
                    "Tapping the button below directly launches the Android UPI app chooser (PhonePe, Google Pay, Paytm, BHIM) with amount and payee pre-filled.",
                    "नीचे दिए गए बटन पर टैप करने से Android UPI ऐप चयनकर्ता खुल जाएगा।"
                  )}
                </p>
              </div>
            </div>

            {/* Payee Details Card */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0C0E18] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#98A0B8]">{pick(lang, "Payee Name:", "प्राप्तकर्ता:")}</span>
                <span className="font-semibold text-[#F4F6FB]">{brandName}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#98A0B8]">{pick(lang, "UPI ID:", "UPI आईडी:")}</span>
                <span className="break-all font-mono font-semibold text-[#00D4FF]">{upiId}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#98A0B8]">{pick(lang, "Amount:", "राशि:")}</span>
                <span className="font-mono font-bold text-emerald-400">{formatINR(numericAmount)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#98A0B8]">{pick(lang, "Ref / Note:", "संदर्भ नोट:")}</span>
                <span className="font-mono text-[#F4F6FB] truncate max-w-[170px]">{refNote}</span>
              </div>
            </div>

            {/* Primary Android Intent Action Button */}
            <div className="space-y-3">
              {upiEnabled && upiLink ? (
                <a
                  href={upiLink}
                  target="_self"
                  rel="noopener noreferrer"
                  onClick={() => handleIntentClick("UPI App Chooser")}
                  className="w-full inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00D4FF] via-[#00B4D8] to-[#0090FF] px-4 py-2.5 text-center text-sm font-bold leading-snug text-[#05050A] shadow-lg shadow-[#00D4FF]/20 transition-all hover:brightness-110 active:scale-[0.98] sm:px-6"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span>
                    {launchingApp
                      ? pick(lang, "Opening UPI Apps...", "UPI ऐप्स खुल रहे हैं...")
                      : pick(lang, "Pay with UPI (Launch App Chooser)", "UPI से भुगतान करें (ऐप खोलें)")}
                  </span>
                </a>
              ) : (
                <button
                  disabled
                  className="w-full inline-flex min-h-[50px] items-center justify-center rounded-xl bg-white/10 px-6 text-sm font-semibold text-[#98A0B8] opacity-50"
                >
                  {upiEnabled
                    ? pick(lang, "UPI Link Unavailable", "UPI लिंक अनुपलब्ध")
                    : pick(lang, "UPI Payments Temporarily Paused", "UPI भुगतान अस्थायी रूप से बंद")}
                </button>
              )}

              {/* Quick direct launcher for PhonePe, GPay, Paytm, BHIM */}
              {upiEnabled && directLinks && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-medium text-[#98A0B8] text-center">
                    {pick(lang, "Or tap to open your specific installed app:", "या सीधे अपने ऐप पर टैप करें:")}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <a
                      href={directLinks.phonepe}
                      target="_self"
                      rel="noopener noreferrer"
                      onClick={() => handleIntentClick("PhonePe")}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 px-3 font-semibold text-purple-300 hover:bg-purple-500/20 active:scale-95"
                    >
                      <span className="h-2 w-2 rounded-full bg-purple-400" />
                      PhonePe
                    </a>
                    <a
                      href={directLinks.gpay}
                      target="_self"
                      rel="noopener noreferrer"
                      onClick={() => handleIntentClick("Google Pay")}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 font-semibold text-sky-300 hover:bg-sky-500/20 active:scale-95"
                    >
                      <span className="h-2 w-2 rounded-full bg-sky-400" />
                      Google Pay
                    </a>
                    <a
                      href={directLinks.paytm}
                      target="_self"
                      rel="noopener noreferrer"
                      onClick={() => handleIntentClick("Paytm")}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 font-semibold text-blue-300 hover:bg-blue-500/20 active:scale-95"
                    >
                      <span className="h-2 w-2 rounded-full bg-blue-400" />
                      Paytm
                    </a>
                    <a
                      href={directLinks.bhim}
                      target="_self"
                      rel="noopener noreferrer"
                      onClick={() => handleIntentClick("BHIM UPI")}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 font-semibold text-emerald-300 hover:bg-emerald-500/20 active:scale-95"
                    >
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      BHIM UPI
                    </a>
                  </div>
                  {upiLinkNoAmount && (
                    <div className="pt-1 text-center">
                      <a
                        href={upiLinkNoAmount}
                        target="_self"
                        rel="noopener noreferrer"
                        onClick={() => handleIntentClick("UPI App (Manual Amount)")}
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#00D4FF] underline hover:text-[#C4B5FD]"
                      >
                        {pick(
                          lang,
                          "App blocked pre-filled amount? Open UPI app and enter amount manually",
                          "ऐप ने पूर्व-निर्धारित राशि रोकी? UPI ऐप खोलें और राशि स्वयं दर्ज करें"
                        )}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Fallback helper link */}
            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowFallback(!showFallback)}
                className="cursor-pointer text-[11px] text-[#98A0B8] underline hover:text-[#00D4FF]"
              >
                {showFallback
                  ? pick(lang, "Hide fallback instructions", "निर्देश छिपाएं")
                  : pick(lang, "No UPI app opened or installed? Click for instructions", "UPI ऐप नहीं खुला? यहां क्लिक करें")}
              </button>
            </div>

            {/* Fallback Alert Banner */}
            {showFallback && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs space-y-2 text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
                  <div className="space-y-1.5">
                    <p className="font-bold text-amber-100">
                      {pick(lang, "UPI App Not Opening or Payment Blocked?", "UPI ऐप नहीं खुला या भुगतान रुका?")}
                    </p>
                    <p className="leading-relaxed text-amber-200/90 text-[11px]">
                      {pick(
                        lang,
                        "Some UPI apps and banks block browser-launched payment links for high amounts or on desktop/iOS. Use either verified method below:",
                        "कुछ UPI ऐप और बैंक ब्राउज़र से खोले गए लिंक को रोक सकते हैं। नीचे दिए गए किसी भी तरीके से भुगतान करें:"
                      )}
                    </p>
                    <ul className="list-disc pl-4 space-y-1 text-amber-200/90 text-[11px]">
                      <li>
                        <strong>{pick(lang, "Method A (Scan QR):", "तरीका A (QR स्कैन):")}</strong>{" "}
                        {pick(lang, "Use Option 2 to scan the official PhonePe / Bank QR Code with any phone scanner app.", "Option 2 में दिए गए QR कोड को किसी भी फोन से स्कैन करें।")}
                      </li>
                      <li>
                        <strong>{pick(lang, "Method B (Manual UPI):", "तरीका B (मैन्युअल UPI):")}</strong>{" "}
                        {pick(lang, "Copy our official UPI ID (", "हमारी UPI ID (")}
                        <span className="font-mono font-bold text-amber-100">{upiId}</span>
                        {pick(lang, ") and send payment directly from any net banking or UPI app.", ") कॉपी करें और सीधे भेजें।")}
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* OPTION 2: Pay using QR Code */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-6 space-y-5">
            <div className="space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/10 text-purple-300">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#F4F6FB]">
                  {pick(lang, "Option 2: Pay using Official QR Code", "विकल्प 2: आधिकारिक QR कोड से भुगतान")}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#98A0B8]">
                  {pick(
                    lang,
                    "Scan the official PhonePe / State Bank of India QR code below with any mobile UPI scanner.",
                    "नीचे दिए गए आधिकारिक PhonePe QR कोड को किसी भी UPI स्कैनर से स्कैन करें।"
                  )}
                </p>
              </div>
            </div>

            {/* Official QR Code Box */}
            <div className="flex flex-col items-center justify-center py-1">
              <div className="relative flex aspect-square w-56 items-center justify-center overflow-hidden rounded-xl border-2 border-white/20 bg-white p-3 shadow-2xl">
                {activeQrSrc ? (
                  <img
                    src={activeQrSrc}
                    alt="Official PhonePe State Bank of India QR Code"
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="px-4 text-center text-xs font-medium text-slate-600">
                    {pick(lang, "QR code unavailable", "QR कोड उपलब्ध नहीं है")}
                  </span>
                )}
              </div>
              <p className="mt-2 font-display text-xs font-bold text-[#F4F6FB]">
                {ownerName} · {brandName}
              </p>
              <p className="font-mono text-[11px] text-[#98A0B8]">
                UPI ID: {upiId}
              </p>
            </div>

            {/* Action Buttons for QR: Download QR & Copy UPI ID */}
            <div className="grid gap-2.5 sm:grid-cols-2">
              {activeQrSrc ? (
                <a
                  href={activeQrSrc}
                  download={`SHAHBAZ-TECH-LABS-QR-${invoiceNumber || "PAY"}.png`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-[#0C0E18] px-4 text-xs font-semibold text-[#F4F6FB] transition-colors hover:border-[#00D4FF] hover:text-[#00D4FF]"
                >
                  <Download className="h-4 w-4 text-[#00D4FF]" />
                  {pick(lang, "Download QR Code", "QR कोड डाउनलोड")}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0C0E18] px-4 text-xs font-semibold text-[#98A0B8] opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {pick(lang, "QR Unavailable", "QR अनुपलब्ध")}
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 text-xs font-semibold text-[#00D4FF] transition-colors hover:bg-[#00D4FF]/20"
              >
                <Copy className="h-4 w-4" />
                {copied ? pick(lang, "Copied!", "कॉपी हो गया!") : pick(lang, "Copy UPI ID", "UPI ID कॉपी करें")}
              </button>
            </div>
          </div>
        </div>

        {/* Security / Verification Confirmation Section (No Fake Success) */}
        <div className="border-t border-white/10 bg-[#070914] p-6 space-y-4">
          <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#05050A] p-4 text-xs text-[#98A0B8]">
            <div className="flex items-center gap-2 text-[#F4F6FB] font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>{pick(lang, "Strict Security & Payment Instructions", "सुरक्षा और भुगतान निर्देश")}</span>
            </div>
            <p className="leading-relaxed">{upiInstructions}</p>
            <p className="leading-relaxed text-[11px] text-[#98A0B8]/85">
              {pick(
                lang,
                "In compliance with financial integrity policies, invoices are NEVER automatically marked Paid merely by clicking 'Pay Now'. Payments remain in PENDING status until the 12-digit UPI UTR reference is confirmed.",
                "वित्तीय सुरक्षा नियमों के अनुसार, सिर्फ 'Pay Now' क्लिक करने से चालान Paid नहीं होता। जब तक 12-अंकों का UPI UTR सत्यापित नहीं होता, स्थिति Pending रहती है।"
              )}
            </p>
          </div>

          {/* Direct UTR Submission (persists for signed-in client invoices; honest handoff otherwise) */}
          <form onSubmit={(e) => void handleSubmitUtr(e)} className="rounded-xl border border-[#00D4FF]/30 bg-[#0A0D1D] p-4 text-xs space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="utr-input" className="font-semibold text-[#F4F6FB]">
                {pick(lang, "Already Transferred? Enter 12-Digit UPI Ref / UTR:", "भुगतान कर दिया? 12-अंकों का UTR नंबर दर्ज करें:")}
              </label>
              <span className="text-[11px] text-[#98A0B8]">
                {pick(lang, "Found in GPay / PhonePe / Paytm transaction receipt", "रसीद में 12 अंकों का UTR देखें")}
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="utr-input"
                type="text"
                maxLength={40}
                placeholder="e.g. 423589123456"
                value={utrNumber}
                onChange={(e) => {
                  setUtrNumber(e.target.value);
                  if (utrStatus !== "idle") {
                    setUtrStatus("idle");
                    setUtrNotice("");
                  }
                }}
                disabled={utrSubmitting || utrStatus === "saved"}
                className="flex-1 rounded-lg border border-white/20 bg-[#05050A] px-3.5 py-2 font-mono text-xs text-[#F4F6FB] placeholder:text-[#98A0B8]/50 focus:border-[#00D4FF] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={utrSubmitting || utrStatus === "saved"}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-5 text-xs font-bold text-[#05050A] transition-colors hover:bg-emerald-400 disabled:opacity-60"
              >
                {utrStatus === "saved" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {pick(lang, "Saved as Pending", "लंबित स्थिति में सहेजा")}
                  </>
                ) : utrSubmitting ? (
                  pick(lang, "Saving...", "सहेजा जा रहा है...")
                ) : (
                  pick(lang, "Submit Reference", "संदर्भ जमा करें")
                )}
              </button>
            </div>
            {utrNotice && (
              <div
                className={`rounded-lg border p-3 text-[11px] leading-relaxed flex flex-col gap-2 ${
                  utrStatus === "saved"
                    ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                    : "border-amber-400/40 bg-amber-500/10 text-amber-200"
                }`}
              >
                <p>{utrNotice}</p>
                {utrStatus === "manual" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onGoPortal}
                      className="cursor-pointer font-semibold text-[#00D4FF] underline"
                    >
                      {pick(lang, "Open Client Portal", "क्लाइंट पोर्टल खोलें")}
                    </button>
                    {utrWhatsappHref && (
                      <a
                        href={utrWhatsappHref}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-emerald-300 underline"
                      >
                        {pick(lang, "Share UTR on WhatsApp →", "व्हाट्सएप पर UTR भेजें →")}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </form>

          {/* Action Link to Portal */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={onGoPortal}
              className="cursor-pointer text-xs font-semibold text-[#00D4FF] underline transition-colors hover:text-[#C4B5FD]"
            >
              {pick(lang, "Go to Client Portal to view full invoice status →", "चालान की स्थिति देखने के लिए पोर्टल पर जाएं →")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

