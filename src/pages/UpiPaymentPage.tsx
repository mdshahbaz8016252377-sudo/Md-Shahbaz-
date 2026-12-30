import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import type { Language, PaymentRecord, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  copyTextSafely,
  formatDateTime,
  formatINR,
  formatPaymentSource,
  getSettingValue,
  getStatusMeta,
  getUpiDirectLinks,
  isPlaceholderText,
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
  clientEmail?: string;
  clientPhone?: string;
  onGoHome: () => void;
  onGoPortal: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

interface ActiveOrderTracking {
  payment: PaymentRecord;
  trackingToken: string;
}

function makeClientAttemptToken(): string {
  try {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    // ignore crypto fallback
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function UpiPaymentPage({
  lang,
  settings,
  authToken,
  invoiceNumber,
  amountInr = 25000,
  clientName,
  clientEmail,
  clientPhone,
  onGoHome,
  onGoPortal,
  onMessage,
}: UpiPaymentPageProps) {
  const [copied, setCopied] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [customAmount, setCustomAmount] = useState(String(amountInr));
  const [payerName, setPayerName] = useState(clientName || "");
  const [payerContact, setPayerContact] = useState(clientPhone || clientEmail || "");
  const [showFallback, setShowFallback] = useState(false);
  const [returnedFromUpi, setReturnedFromUpi] = useState(false);
  const [fallbackScrollToken, setFallbackScrollToken] = useState(0);
  const [launchingApp, setLaunchingApp] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [utrNumber, setUtrNumber] = useState("");
  const [utrSubmitting, setUtrSubmitting] = useState(false);
  const [utrStatus, setUtrStatus] = useState<"idle" | "saved">("idle");
  const [utrNotice, setUtrNotice] = useState("");
  const [activeOrder, setActiveOrder] = useState<ActiveOrderTracking | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const attemptTokenRef = useRef<string>(makeClientAttemptToken());
  const initiatePromiseRef = useRef<Promise<ActiveOrderTracking | null> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanupIntentRef = useRef<(() => void) | null>(null);
  const fallbackBannerRef = useRef<HTMLDivElement | null>(null);
  const trackingCardRef = useRef<HTMLDivElement | null>(null);
  const qrSectionRef = useRef<HTMLDivElement | null>(null);
  const utrFormRef = useRef<HTMLFormElement | null>(null);
  const utrInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomAmount(String(amountInr));
  }, [amountInr]);

  useEffect(() => {
    if (clientName) setPayerName(clientName);
  }, [clientName]);

  useEffect(() => {
    if (clientPhone || clientEmail) {
      setPayerContact(clientPhone || clientEmail || "");
    }
  }, [clientPhone, clientEmail]);

  useEffect(() => {
    setUtrNumber("");
    setUtrStatus("idle");
    setUtrNotice("");
    setShowFallback(false);
    setReturnedFromUpi(false);
    setFallbackScrollToken(0);
    setLaunchingApp(false);
    setActiveOrder(null);
    attemptTokenRef.current = makeClientAttemptToken();
    initiatePromiseRef.current = null;
  }, [invoiceNumber]);

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const refBrandName = getSettingValue(settings, "brand_name", "en", "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;
  const ownerName = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const upiPayeeName = getSettingValue(settings, "owner_name", "en", "MD SHAHBAZ");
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
  const rawBankDetails = getSettingValue(settings, "bank_details", lang, "").trim();
  const bankDetails =
    rawBankDetails && !isPlaceholderText(rawBankDetails) ? rawBankDetails : "";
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
    ? `Invoice ${cleanInvoiceRef} - ${refBrandName}`
    : `Payment to ${refBrandName}`;

  // Personal P2P UPI link: literal @, bank-registered payee name (MD SHAHBAZ), ASCII note, no unauthorized P2M tr/mc params
  const upiLink = safeUpiHref(upiId, numericAmount, upiPayeeName, refNote);
  const upiLinkNoAmount = safeUpiHref(upiId, numericAmount, upiPayeeName, refNote, undefined, {
    includeAmount: false,
  });
  const directLinks = getUpiDirectLinks(upiId, numericAmount, upiPayeeName, refNote);

  const fallbackQrDataUrl = upiLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(upiLink)}`
    : "";

  const activeQrSrc = qrImage && !qrFailed ? qrImage : fallbackQrDataUrl;

  const trimmedContact = payerContact.trim();
  const resolvedEmail = clientEmail || (trimmedContact.includes("@") ? trimmedContact : "");
  const resolvedPhone = clientPhone || (!trimmedContact.includes("@") ? trimmedContact : "");
  const resolvedName = clientName || payerName.trim();

  const utrWhatsappHref = safeWhatsAppHref(
    whatsappNumber,
    `Hello ${brandName}, I transferred ${formatINR(numericAmount)} via UPI${activeOrder?.payment.orderId ? ` (Order ${activeOrder.payment.orderId})` : ""}${invoiceNumber ? ` for Invoice #${invoiceNumber}` : ""}. UTR/Ref: ${utrNumber.trim()}`
  );

  useEffect(() => {
    if (!showFallback || fallbackScrollToken === 0) return;
    const raf = window.requestAnimationFrame(() => {
      const target = trackingCardRef.current || fallbackBannerRef.current;
      target?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [showFallback, fallbackScrollToken]);

  const initiateTrackingOrder = (appName: string): Promise<ActiveOrderTracking | null> => {
    if (
      activeOrder &&
      (activeOrder.payment.referenceUtr.trim() ||
        activeOrder.payment.status !== "PENDING_VERIFICATION")
    ) {
      attemptTokenRef.current = makeClientAttemptToken();
    }

    const canReuseActive =
      activeOrder &&
      !activeOrder.payment.referenceUtr.trim() &&
      activeOrder.payment.status === "PENDING_VERIFICATION";

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const reqPromise = fetch("/api/payments/upi/initiate", {
      method: "POST",
      keepalive: true,
      headers,
      body: JSON.stringify({
        amountInr: numericAmount,
        invoiceNumber: cleanInvoiceRef,
        customerName: resolvedName,
        customerEmail: resolvedEmail,
        customerPhone: resolvedPhone,
        initiatedApp: appName,
        attemptToken: attemptTokenRef.current,
        orderId: canReuseActive ? activeOrder.payment.orderId || "" : "",
        trackingToken: canReuseActive ? activeOrder.trackingToken : "",
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as {
          payment?: PaymentRecord;
          trackingToken?: string;
        };
        if (!data.payment) return null;
        const nextTracking: ActiveOrderTracking = {
          payment: data.payment,
          trackingToken: data.trackingToken || (canReuseActive ? activeOrder.trackingToken : ""),
        };
        setActiveOrder((prev) => ({
          payment: data.payment!,
          trackingToken: data.trackingToken || prev?.trackingToken || "",
        }));
        return nextTracking;
      })
      .catch(() => null)
      .finally(() => {
        if (initiatePromiseRef.current === reqPromise) {
          initiatePromiseRef.current = null;
        }
      });

    initiatePromiseRef.current = reqPromise;
    return reqPromise;
  };

  // Handle Intent Launch with 2.5s fallback detection and reliable return detection on Android Chrome & WebViews
  const handleIntentClick = (appName = "UPI App") => {
    setLaunchingApp(true);
    void initiateTrackingOrder(appName);

    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (cleanupIntentRef.current) {
      cleanupIntentRef.current();
      cleanupIntentRef.current = null;
    }

    const launchedAt = Date.now();
    let leftToApp = false;
    let resolved = false;

    const cleanupListeners = () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleAppLeave);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pageshow", handleAppReturn);
      window.removeEventListener("focus", handleAppReturn);
    };

    const revealFallbackOnce = () => {
      if (resolved) return;
      resolved = true;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      cleanupListeners();
      cleanupIntentRef.current = null;
      setLaunchingApp(false);
      setReturnedFromUpi(true);
      setShowFallback(true);
      setFallbackScrollToken((n) => n + 1);
    };

    const handleAppLeave = () => {
      leftToApp = true;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      setLaunchingApp(false);
    };

    const handleWindowBlur = () => {
      // Android WebViews often fire window blur before switching apps without toggling visibilityState immediately.
      leftToApp = true;
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        handleAppLeave();
      } else if (leftToApp && document.visibilityState === "visible") {
        revealFallbackOnce();
      }
    };

    const handleAppReturn = () => {
      if (!leftToApp || Date.now() - launchedAt < 350) return;
      if (document.visibilityState !== "hidden") {
        revealFallbackOnce();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleAppLeave);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pageshow", handleAppReturn);
    window.addEventListener("focus", handleAppReturn);
    cleanupIntentRef.current = cleanupListeners;

    // If after 2.5s the page never left to an app, reveal fallback guidance automatically.
    fallbackTimerRef.current = setTimeout(() => {
      revealFallbackOnce();
    }, 2500);

    onMessage(
      pick(
        lang,
        `Launching ${appName}... Returning here never auto-marks payment as paid. Submit your UTR after paying, or use the fallback options if declined.`,
        `${appName} खोला जा रहा है... वापस आने पर भुगतान स्वतः सफल नहीं होता। भुगतान के बाद UTR दर्ज करें या अस्वीकार होने पर वैकल्पिक तरीका उपयोग करें।`
      )
    );
  };

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
      }
      if (cleanupIntentRef.current) {
        cleanupIntentRef.current();
      }
    };
  }, []);

  const handleCopyUpi = async () => {
    void initiateTrackingOrder("Copy UPI ID");
    const ok = await copyTextSafely(upiId);
    if (ok) {
      setCopied(true);
      onMessage(pick(lang, "UPI ID copied: " + upiId, "UPI ID कॉपी हो गई: " + upiId));
      setTimeout(() => setCopied(false), 3000);
    } else {
      onMessage(
        pick(
          lang,
          `Please copy UPI ID manually: ${upiId}`,
          `कृपया UPI ID स्वयं कॉपी करें: ${upiId}`
        ),
        true
      );
    }
  };

  const handleCopyOrderId = async () => {
    const orderId = activeOrder?.payment.orderId || activeOrder?.payment.id || "";
    if (!orderId) return;
    const ok = await copyTextSafely(orderId);
    if (ok) {
      setCopiedOrderId(true);
      onMessage(pick(lang, `Order ID copied: ${orderId}`, `ऑर्डर ID कॉपी हुई: ${orderId}`));
      setTimeout(() => setCopiedOrderId(false), 2500);
    }
  };

  const handleRefreshOrderStatus = async () => {
    const orderId = activeOrder?.payment.orderId;
    if (!orderId || refreshingStatus) return;
    setRefreshingStatus(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      if (activeOrder?.trackingToken) headers["x-tracking-token"] = activeOrder.trackingToken;
      const res = await fetch(`/api/payments/upi/order/${encodeURIComponent(orderId)}`, {
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as { payment?: PaymentRecord };
        if (data.payment) {
          setActiveOrder((prev) => (prev ? { ...prev, payment: data.payment! } : null));
          const meta = getStatusMeta(data.payment.status, lang);
          onMessage(
            pick(
              lang,
              `Order ${orderId} status: ${meta.label}`,
              `ऑर्डर ${orderId} की स्थिति: ${meta.label}`
            )
          );
        }
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onMessage(err.error || "Could not refresh payment status.", true);
      }
    } catch {
      onMessage("Network error while checking order status.", true);
    } finally {
      setRefreshingStatus(false);
    }
  };

  const handleStartNewPayment = () => {
    setActiveOrder(null);
    setUtrNumber("");
    setUtrStatus("idle");
    setUtrNotice("");
    setReturnedFromUpi(false);
    attemptTokenRef.current = makeClientAttemptToken();
    initiatePromiseRef.current = null;
    onMessage(
      pick(
        lang,
        "Ready for a new Website UPI payment order.",
        "नए वेबसाइट UPI भुगतान ऑर्डर के लिए तैयार।"
      )
    );
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUtr = utrNumber.trim().toUpperCase();
    if (cleanedUtr.length < 6 || !/^[A-Za-z0-9_-]{6,40}$/.test(cleanedUtr)) {
      onMessage(
        pick(
          lang,
          "Please enter a valid 6–40 character UPI UTR / Reference number (letters and digits only).",
          "कृपया वैध 12-अंकों का UPI UTR नंबर दर्ज करें।"
        ),
        true
      );
      return;
    }

    setUtrSubmitting(true);
    try {
      let currentTracking = activeOrder;
      if (!currentTracking && initiatePromiseRef.current) {
        currentTracking = await initiatePromiseRef.current;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const submitRes = await fetch("/api/payments/upi/submit-utr", {
        method: "POST",
        headers,
        body: JSON.stringify({
          orderId: currentTracking?.payment.orderId || "",
          trackingToken: currentTracking?.trackingToken || "",
          referenceUtr: cleanedUtr,
          amountInr: numericAmount,
          invoiceNumber: cleanInvoiceRef,
          customerName: resolvedName,
          customerEmail: resolvedEmail,
          customerPhone: resolvedPhone,
          proofNote: cleanInvoiceRef
            ? `Website UPI Payment for Invoice #${cleanInvoiceRef}`
            : "Website UPI Payment from /payment page",
        }),
      });

      const data = (await submitRes.json().catch(() => ({}))) as {
        payment?: PaymentRecord;
        trackingToken?: string;
        error?: string;
      };

      if (submitRes.ok && data.payment) {
        setActiveOrder({
          payment: data.payment,
          trackingToken: data.trackingToken || currentTracking?.trackingToken || "",
        });
        setUtrStatus("saved");
        setUtrNotice(
          pick(
            lang,
            `Order ${data.payment.orderId} (Website UPI Payment) recorded with UTR ${data.payment.referenceUtr}. Status is PENDING VERIFICATION until our admin confirms the credit against our bank statement.`,
            `ऑर्डर ${data.payment.orderId} (वेबसाइट UPI भुगतान) UTR ${data.payment.referenceUtr} के साथ दर्ज हुआ। बैंक स्टेटमेंट से पुष्टि होने तक स्थिति सत्यापन लंबित रहेगी।`
          )
        );
        onMessage(
          pick(
            lang,
            `UTR ${data.payment.referenceUtr} submitted under Order ${data.payment.orderId} (Pending Verification).`,
            `ऑर्डर ${data.payment.orderId} के लिए UTR ${data.payment.referenceUtr} जमा हो गया।`
          )
        );
        return;
      }

      onMessage(data.error || "Could not submit payment proof.", true);
    } catch {
      onMessage(
        pick(
          lang,
          "Network error while saving UTR. Please try again.",
          "UTR सहेजते समय नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"
        ),
        true
      );
    } finally {
      setUtrSubmitting(false);
    }
  };

  const trackedPayment = activeOrder?.payment || null;
  const trackedStatusMeta = trackedPayment
    ? getStatusMeta(trackedPayment.status, lang)
    : null;
  const headerBadgeStatus = trackedPayment
    ? trackedStatusMeta!.label.toUpperCase()
    : pick(lang, "PENDING VERIFICATION", "सत्यापन लंबित");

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
                {pick(lang, "STATUS:", "स्थिति:")} {headerBadgeStatus}
              </div>
              <p className="font-mono mt-1 text-2xl font-bold tabular-nums text-[#00D4FF]">
                {formatINR(numericAmount)}
              </p>
              <p className="text-[11px] text-[#98A0B8]">
                {invoiceNumber ? `Invoice #${invoiceNumber}` : pick(lang, "Website UPI Payment", "वेबसाइट UPI भुगतान")}
              </p>
            </div>
          </div>
        </div>

        {/* Amount & Customer Identification Bar */}
        <div className="border-b border-white/10 bg-[#05050A]/70 px-6 py-4 space-y-3">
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

          {clientName ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0C0E18]/70 px-3 py-2 text-[11px] text-[#98A0B8]">
              <span>
                {pick(lang, "Customer:", "ग्राहक:")}{" "}
                <strong className="text-[#F4F6FB]">{clientName}</strong>
                {clientEmail ? ` · ${clientEmail}` : ""}
              </span>
              <span className="text-[#00D4FF]">
                {pick(lang, "Source: Website UPI Payment", "स्रोत: वेबसाइट UPI भुगतान")}
              </span>
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                maxLength={100}
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder={pick(lang, "Your Name (for Admin tracking, optional)", "आपका नाम (ट्रैकिंग के लिए, वैकल्पिक)")}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB] placeholder:text-[#98A0B8]/55 focus:border-[#00D4FF] focus:outline-none"
              />
              <input
                type="text"
                maxLength={120}
                value={payerContact}
                onChange={(e) => setPayerContact(e.target.value)}
                placeholder={pick(lang, "Phone or Email (optional)", "फोन या ईमेल (वैकल्पिक)")}
                className="rounded-lg border border-white/15 bg-[#05050A] px-3 py-1.5 text-xs text-[#F4F6FB] placeholder:text-[#98A0B8]/55 focus:border-[#00D4FF] focus:outline-none"
              />
            </div>
          )}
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

        {/* Website UPI Order Tracking & Pending Confirmation Panel */}
        {trackedPayment && (
          <div
            ref={trackingCardRef}
            role="status"
            aria-live="polite"
            className="scroll-mt-20 border-b border-[#00D4FF]/35 bg-gradient-to-br from-[#00D4FF]/10 via-[#0A0D1D] to-[#0C0E18] p-4 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/15 text-[#00D4FF]">
                  {trackedPayment.status === "VERIFIED" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <Clock3 className="h-5 w-5 text-amber-300" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-bold text-[#F4F6FB] sm:text-base">
                      {trackedPayment.status === "VERIFIED"
                        ? pick(lang, "Payment Confirmed & Verified", "भुगतान सत्यापित हो गया")
                        : trackedPayment.status === "FAILED"
                          ? pick(lang, "Payment Marked Failed", "भुगतान असफल")
                          : trackedPayment.status === "REJECTED"
                            ? pick(lang, "Payment Proof Rejected", "भुगतान प्रमाण अस्वीकृत")
                            : returnedFromUpi
                              ? pick(lang, "Welcome Back — Payment Pending Verification", "वापसी पर स्वागत — भुगतान सत्यापन लंबित है")
                              : pick(lang, "Website UPI Order Created — Pending Verification", "वेबसाइट UPI ऑर्डर बना — सत्यापन लंबित")}
                    </h2>
                    <span className={`text-xs font-bold ${trackedStatusMeta?.tone}`}>
                      · {trackedStatusMeta?.label}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#98A0B8]">
                    {trackedPayment.status === "VERIFIED"
                      ? pick(
                          lang,
                          "Admin has verified your bank credit and updated your invoice/payment history.",
                          "एडमिन ने बैंक क्रेडिट की पुष्टि कर दी है और आपका चालान अपडेट हो गया है।"
                        )
                      : trackedPayment.referenceUtr.trim()
                        ? pick(
                            lang,
                            `UTR ${trackedPayment.referenceUtr} is saved for Order ${trackedPayment.orderId}. It stays Pending Verification until confirmed against our bank statement.`,
                            `ऑर्डर ${trackedPayment.orderId} के लिए UTR ${trackedPayment.referenceUtr} दर्ज है। बैंक पुष्टि तक स्थिति लंबित रहेगी।`
                          )
                        : pick(
                            lang,
                            "Opening or returning from a UPI app never auto-marks payment as paid. If you completed the transfer, submit your 12-digit UTR below so Admin can verify it.",
                            "UPI ऐप खोलने या वापस आने से भुगतान स्वतः सफल नहीं होता। भुगतान पूरा होने पर नीचे अपना 12-अंकों का UTR दर्ज करें।"
                          )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyOrderId()}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#05050A] px-2.5 text-[11px] font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#00D4FF]" />
                  {copiedOrderId
                    ? pick(lang, "Order ID Copied", "कॉपी हुआ")
                    : pick(lang, "Copy Order ID", "ऑर्डर ID कॉपी")}
                </button>
                <button
                  type="button"
                  disabled={refreshingStatus}
                  onClick={() => void handleRefreshOrderStatus()}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-2.5 text-[11px] font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingStatus ? "animate-spin" : ""}`} />
                  {pick(lang, "Check Status", "स्थिति जांचें")}
                </button>
              </div>
            </div>

            <div className="grid gap-2 rounded-xl border border-white/10 bg-[#05050A]/90 p-3 text-[11px] sm:grid-cols-3">
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "Order ID:", "ऑर्डर ID:")}</span>{" "}
                <span className="font-mono font-bold text-[#00D4FF]">
                  {trackedPayment.orderId || trackedPayment.id}
                </span>
              </div>
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "Source:", "स्रोत:")}</span>{" "}
                <span className="font-semibold text-[#F4F6FB]">
                  {formatPaymentSource(trackedPayment.source, lang)} Payment
                </span>
              </div>
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "Amount:", "राशि:")}</span>{" "}
                <span className="font-mono font-bold text-emerald-400">
                  {formatINR(trackedPayment.amountInr)}
                </span>
              </div>
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "Customer:", "ग्राहक:")}</span>{" "}
                <span className="text-[#F4F6FB]">{trackedPayment.clientName}</span>
              </div>
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "App / Method:", "ऐप / माध्यम:")}</span>{" "}
                <span className="text-[#F4F6FB]">
                  {trackedPayment.method}
                  {trackedPayment.initiatedApp ? ` (${trackedPayment.initiatedApp})` : ""}
                </span>
              </div>
              <div>
                <span className="text-[#98A0B8]">{pick(lang, "Date & Time:", "दिनांक व समय:")}</span>{" "}
                <span className="text-[#F4F6FB]">
                  {formatDateTime(trackedPayment.paidAt || trackedPayment.initiatedAt || "")}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!trackedPayment.referenceUtr.trim() && trackedPayment.status === "PENDING_VERIFICATION" && (
                <button
                  type="button"
                  onClick={() => {
                    utrFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    setTimeout(() => utrInputRef.current?.focus(), 250);
                  }}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-[11px] font-bold text-[#05050A] hover:bg-emerald-400"
                >
                  {pick(lang, "Submit 12-Digit UTR Now ↓", "12-अंकों का UTR अभी दर्ज करें ↓")}
                </button>
              )}
              <button
                type="button"
                onClick={handleStartNewPayment}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 text-[11px] font-medium text-[#98A0B8] hover:border-[#00D4FF] hover:text-[#F4F6FB]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {pick(lang, "Start New Payment", "नया भुगतान शुरू करें")}
              </button>
            </div>
          </div>
        )}

        {/* Prominent Return-From-App / Security Decline Fallback Banner */}
        {showFallback && (
          <div
            ref={fallbackBannerRef}
            role="region"
            aria-live="polite"
            aria-label={pick(lang, "Alternative UPI payment options", "वैकल्पिक UPI भुगतान विकल्प")}
            className="scroll-mt-20 border-b border-amber-400/50 bg-gradient-to-br from-amber-500/15 via-amber-500/10 to-[#0C0E18] p-4 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-3 text-xs text-amber-100">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-sm font-bold leading-snug text-amber-100 sm:text-base">
                      {pick(
                        lang,
                        "Your payment was declined for security reasons? Try another payment method.",
                        "सुरक्षा कारणों से आपका भुगतान अस्वीकार कर दिया गया? कोई दूसरा भुगतान तरीका आज़माएं।"
                      )}
                    </h2>
                    <p className="text-[11px] leading-relaxed text-amber-200/90">
                      {pick(
                        lang,
                        "Paytm, PhonePe, and some UPI apps may decline browser-launched deep links to personal UPI IDs for security reasons. Copy our official UPI ID below and pay directly inside your UPI app, scan the Official QR Code, or try another UPI app.",
                        "Paytm, PhonePe और कुछ UPI ऐप सुरक्षा कारणों से ब्राउज़र से खुले भुगतान लिंक अस्वीकार कर सकते हैं। नीचे दी गई हमारी आधिकारिक UPI ID कॉपी करके सीधे अपने UPI ऐप से भुगतान करें, आधिकारिक QR कोड स्कैन करें, या कोई दूसरा UPI ऐप आज़माएं।"
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFallback(false)}
                    className="shrink-0 cursor-pointer rounded-lg border border-amber-300/30 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-400/15"
                  >
                    {pick(lang, "Hide", "छिपाएं")}
                  </button>
                </div>

                {/* Highly Visible Copy UPI ID Box */}
                <div className="flex flex-col gap-2.5 rounded-xl border border-[#00D4FF]/45 bg-[#05050A]/90 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A0B8]">
                      {pick(lang, "Recommended — Official UPI ID (Manual Transfer)", "अनुशंसित — आधिकारिक UPI ID (सीधा भुगतान)")}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-base font-bold text-[#00D4FF] sm:text-lg">
                      {upiId}
                    </p>
                    <p className="text-[11px] text-[#98A0B8]">
                      {pick(lang, "Account Holder:", "खाताधारक:")}{" "}
                      <span className="font-semibold text-[#F4F6FB]">{ownerName}</span>{" "}
                      <span aria-hidden="true">·</span>{" "}
                      {pick(lang, "Payable amount:", "देय राशि:")}{" "}
                      <span className="font-mono font-bold text-emerald-400">{formatINR(numericAmount)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyUpi()}
                    className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00D4FF] px-4 text-xs font-bold text-[#05050A] shadow-lg shadow-[#00D4FF]/20 transition-all hover:brightness-110 active:scale-[0.98] sm:w-auto"
                  >
                    <Copy className="h-4 w-4" />
                    {copied
                      ? pick(lang, "UPI ID Copied!", "UPI ID कॉपी हो गई!")
                      : pick(lang, `Copy UPI ID (${upiId})`, `UPI ID कॉपी करें (${upiId})`)}
                  </button>
                </div>

                {/* Clear Recovery Steps + Direct Links to Official QR & Manual Amount */}
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-amber-200/95">
                  <li>
                    <strong>{pick(lang, "Step 1 (Direct UPI ID Pay):", "तरीका 1 (सीधा UPI ID भुगतान):")}</strong>{" "}
                    {pick(
                      lang,
                      `Tap Copy UPI ID above, open PhonePe / Paytm / GPay / BHIM from your phone home screen, choose 'To UPI ID', paste ${upiId}, and enter ${formatINR(numericAmount)}.`,
                      `ऊपर 'UPI ID कॉपी करें' दबाएं, अपने फोन से सीधे PhonePe / Paytm / GPay / BHIM खोलें, 'To UPI ID' चुनें, ${upiId} पेस्ट करें और ${formatINR(numericAmount)} दर्ज करें।`
                    )}
                  </li>
                  <li>
                    <strong>{pick(lang, "Step 2 (Scan Official QR):", "तरीका 2 (आधिकारिक QR स्कैन):")}</strong>{" "}
                    {pick(
                      lang,
                      "Use Option 2's Official QR Code with your UPI camera scanner (note: Gallery QR imports are capped at ₹2,000 by NPCI; use Step 1 for higher amounts).",
                      "Option 2 का आधिकारिक QR कोड कैमरा स्कैनर से स्कैन करें (गैलरी से QR अपलोड पर NPCI की ₹2,000 सीमा है; बड़ी राशि के लिए तरीका 1 उपयोग करें)।"
                    )}
                  </li>
                  {bankDetails && (
                    <li>
                      <strong>{pick(lang, "Step 3 (Direct Bank Transfer):", "तरीका 3 (सीधा बैंक ट्रांसफर):")}</strong>{" "}
                      <span className="font-mono text-amber-100">{bankDetails}</span>
                    </li>
                  )}
                </ul>

                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      qrSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-400/15 px-3 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/25"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {pick(lang, "Jump to Official QR Code", "आधिकारिक QR कोड देखें")}
                  </button>
                  {upiEnabled && upiLinkNoAmount && (
                    <a
                      href={upiLinkNoAmount}
                      target="_self"
                      rel="noopener noreferrer"
                      onClick={() => handleIntentClick("UPI App (Manual Amount)")}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 text-[11px] font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {pick(
                        lang,
                        "Open UPI App (Enter Amount Manually)",
                        "UPI ऐप खोलें (राशि स्वयं दर्ज करें)"
                      )}
                    </a>
                  )}
                </div>
              </div>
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
                    "Tapping the button below generates a tracked Website UPI Order ID and launches the Android UPI app chooser (PhonePe, Google Pay, Paytm, BHIM).",
                    "नीचे दिए गए बटन पर टैप करने से एक ट्रैक किया हुआ वेबसाइट UPI ऑर्डर ID बनता है और Android UPI ऐप चयनकर्ता खुलता है।"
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
                onClick={() => {
                  if (showFallback) {
                    setShowFallback(false);
                  } else {
                    setShowFallback(true);
                    setFallbackScrollToken((n) => n + 1);
                  }
                }}
                className="cursor-pointer text-[11px] text-[#98A0B8] underline hover:text-[#00D4FF]"
              >
                {showFallback
                  ? pick(lang, "Hide fallback instructions", "निर्देश छिपाएं")
                  : pick(
                      lang,
                      "Declined for security reasons or app didn't open? Try another method",
                      "सुरक्षा कारणों से भुगतान अस्वीकार हुआ या ऐप नहीं खुला? दूसरा तरीका देखें"
                    )}
              </button>
            </div>
          </div>

          {/* OPTION 2: Pay using QR Code */}
          <div
            ref={qrSectionRef}
            className="scroll-mt-20 flex flex-col justify-between rounded-xl border border-white/10 bg-[#05050A] p-6 space-y-5"
          >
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
                onClick={() => void handleCopyUpi()}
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
                "In compliance with financial integrity policies, payments are NEVER automatically marked Verified merely by clicking 'Pay Now' or returning from Paytm/PhonePe/GPay. Every Website UPI Payment stays Pending Verification until confirmed against the bank statement or an official payment gateway webhook.",
                "वित्तीय सुरक्षा नियमों के अनुसार, सिर्फ 'Pay Now' क्लिक करने या Paytm/PhonePe/GPay से वापस आने पर भुगतान Verified नहीं होता। बैंक स्टेटमेंट या आधिकारिक गेटवे से पुष्टि होने तक स्थिति Pending Verification रहती है।"
              )}
            </p>
          </div>

          {/* Direct UTR Submission (persists tracked Website UPI Payment for both guests & signed-in clients) */}
          <form
            ref={utrFormRef}
            onSubmit={(e) => void handleSubmitUtr(e)}
            className="rounded-xl border border-[#00D4FF]/30 bg-[#0A0D1D] p-4 text-xs space-y-3"
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="utr-input" className="font-semibold text-[#F4F6FB]">
                {pick(lang, "Completed Transfer? Enter 12-Digit UPI Ref / UTR:", "भुगतान कर दिया? 12-अंकों का UTR नंबर दर्ज करें:")}
              </label>
              <span className="text-[11px] text-[#98A0B8]">
                {trackedPayment?.orderId
                  ? pick(lang, `Linked Order: ${trackedPayment.orderId}`, `लिंक किया ऑर्डर: ${trackedPayment.orderId}`)
                  : pick(lang, "Found in GPay / PhonePe / Paytm transaction receipt", "रसीद में 12 अंकों का UTR देखें")}
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                ref={utrInputRef}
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
                  pick(lang, "Submit UTR Reference", "UTR संदर्भ जमा करें")
                )}
              </button>
            </div>
            {utrNotice && (
              <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3 text-[11px] leading-relaxed text-emerald-200 flex flex-col gap-2">
                <p>{utrNotice}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onGoPortal}
                    className="cursor-pointer font-semibold text-[#00D4FF] underline"
                  >
                    {pick(lang, "View in Client Portal", "क्लाइंट पोर्टल में देखें")}
                  </button>
                  {utrWhatsappHref && (
                    <a
                      href={utrWhatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-emerald-300 underline"
                    >
                      {pick(lang, "Also Notify on WhatsApp →", "व्हाट्सएप पर भी सूचित करें →")}
                    </a>
                  )}
                </div>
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
