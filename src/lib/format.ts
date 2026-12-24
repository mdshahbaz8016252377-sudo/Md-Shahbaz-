import type { CmsSection, Language, SiteSetting } from "../types";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function pick(lang: Language, en: string, hi: string): string {
  return lang === "hi" && hi.trim() ? hi : en;
}

export function getSettingValue(
  settings: SiteSetting[],
  key: string,
  lang: Language,
  fallback = ""
): string {
  const item = settings.find((s) => s.key === key);
  if (!item) return fallback;
  return pick(lang, item.valueEn, item.valueHi) || fallback;
}

export function getSectionByKey(
  sections: CmsSection[],
  key: string
): CmsSection | undefined {
  return sections.find((s) => s.key === key);
}

export function isPlaceholderText(text: string): boolean {
  return text.includes("[PLACEHOLDER") || text.includes("[प्लेसहोल्डर");
}

export function safeHref(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function safeAssetOrHttpUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^\/(?:src\/assets\/images|assets\/aistudio|uploads)\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return trimmed;
  }
  return safeHref(trimmed);
}

export function safeTelHref(phone: string): string | null {
  if (!phone || isPlaceholderText(phone)) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  const prefix = phone.trim().startsWith("+") ? "+" : digits.length === 10 ? "+91" : "";
  return `tel:${prefix}${digits}`;
}

export function safeWhatsAppHref(phone: string, message?: string): string | null {
  if (!phone || isPlaceholderText(phone)) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const base = `https://wa.me/${normalized}`;
  const trimmedMsg = message?.trim();
  return trimmedMsg ? `${base}?text=${encodeURIComponent(trimmedMsg)}` : base;
}

export interface UpiDirectLinks {
  generic: string;
  phonepe: string;
  gpay: string;
  paytm: string;
  bhim: string;
}

export function safeUpiHref(
  upiId: string,
  amountInr: number,
  payeeName: string,
  transactionNote: string,
  transactionRef?: string
): string | null {
  if (!upiId || isPlaceholderText(upiId)) return null;
  const cleanId = upiId.trim().replace(/\s+/g, "");
  if (!cleanId.includes("@")) return null;

  const cleanAmount = Math.max(1, Math.round(amountInr)).toString();
  const cleanPayee = (payeeName || "SHAHBAZ TECH LABS").trim();
  const cleanNote = (transactionNote || "Payment to SHAHBAZ TECH LABS").trim();

  // Strict RFC 3986 encoding with %20 for spaces, keeping @ raw for UPI parser compatibility
  const encodeVal = (val: string) =>
    encodeURIComponent(val).replace(/%20/g, "%20");

  let query = `pa=${cleanId}&pn=${encodeVal(cleanPayee)}&am=${cleanAmount}&cu=INR&tn=${encodeVal(cleanNote)}`;
  if (transactionRef && transactionRef.trim()) {
    query += `&tr=${encodeVal(transactionRef.trim())}`;
  }

  return `upi://pay?${query}`;
}

export function getUpiDirectLinks(
  upiId: string,
  amountInr: number,
  payeeName: string,
  transactionNote: string,
  transactionRef?: string
): UpiDirectLinks | null {
  const generic = safeUpiHref(upiId, amountInr, payeeName, transactionNote, transactionRef);
  if (!generic) return null;

  const queryString = generic.replace(/^upi:\/\/pay\?/, "");
  return {
    generic,
    phonepe: `phonepe://pay?${queryString}`,
    gpay: `tez://upi/pay?${queryString}`,
    paytm: `paytmmp://pay?${queryString}`,
    bhim: `upi://pay?${queryString}`,
  };
}

export function isSettingEnabled(
  settings: SiteSetting[],
  key: string,
  defaultValue = true
): boolean {
  const item = settings.find((s) => s.key === key);
  if (!item) return defaultValue;
  const raw = item.valueEn.trim().toLowerCase();
  if (["false", "0", "off", "no", "disabled"].includes(raw)) return false;
  if (["true", "1", "on", "yes", "enabled"].includes(raw)) return true;
  return defaultValue;
}

export const STATUS_LABELS: Record<string, { en: string; hi: string; tone: string }> = {
  NEW: { en: "New", hi: "नया", tone: "text-[#00D4FF]" },
  CONTACTED: { en: "Contacted", hi: "संपर्क किया", tone: "text-[#C4B5FD]" },
  QUALIFIED: { en: "Qualified", hi: "योग्य", tone: "text-[#00D4FF]" },
  PROPOSAL_SENT: { en: "Proposal Sent", hi: "प्रस्ताव भेजा", tone: "text-amber-300" },
  WON: { en: "Won", hi: "सफल", tone: "text-emerald-400" },
  LOST: { en: "Lost", hi: "बंद", tone: "text-rose-400" },
  PLANNING: { en: "Planning", hi: "योजना", tone: "text-[#C4B5FD]" },
  IN_PROGRESS: { en: "In Progress", hi: "प्रगति पर", tone: "text-[#00D4FF]" },
  REVIEW: { en: "Review", hi: "समीक्षा", tone: "text-amber-300" },
  COMPLETED: { en: "Completed", hi: "पूर्ण", tone: "text-emerald-400" },
  ON_HOLD: { en: "On Hold", hi: "स्थगित", tone: "text-rose-400" },
  PENDING: { en: "Pending", hi: "लंबित", tone: "text-[#98A0B8]" },
  DRAFT: { en: "Draft", hi: "ड्राफ्ट", tone: "text-[#98A0B8]" },
  UNPAID: { en: "Unpaid", hi: "अदत्त", tone: "text-amber-300" },
  PARTIAL: { en: "Partial", hi: "आंशिक", tone: "text-[#00D4FF]" },
  PAID: { en: "Paid", hi: "भुगतान पूर्ण", tone: "text-emerald-400" },
  OVERDUE: { en: "Overdue", hi: "समय समाप्त", tone: "text-rose-400" },
  CANCELLED: { en: "Cancelled", hi: "रद्द", tone: "text-[#98A0B8]" },
  PENDING_VERIFICATION: {
    en: "Pending Verification",
    hi: "सत्यापन लंबित",
    tone: "text-amber-300",
  },
  VERIFIED: { en: "Verified", hi: "सत्यापित", tone: "text-emerald-400" },
  REJECTED: { en: "Rejected", hi: "अस्वीकृत", tone: "text-rose-400" },
};

export function getStatusMeta(status: string, lang: Language) {
  const m = STATUS_LABELS[status] || {
    en: status,
    hi: status,
    tone: "text-[#F4F6FB]",
  };
  return { label: pick(lang, m.en, m.hi), tone: m.tone };
}

export const HERO_STUDIO_IMAGE =
  "/src/assets/images/hero_tech_studio_1798035161730.jpg";
export const FOUNDER_WORKSPACE_IMAGE =
  "/src/assets/images/about_founder_workspace_1798035161613.jpg";
export const CAPABILITY_ARCH_IMAGE =
  "/src/assets/images/capability_architecture_1798035160813.jpg";
export const DEFAULT_BRAND_LOGO =
  "/assets/aistudio/IMG_20261223_213523_c17af352.jpg";
export const DEFAULT_FOUNDER_PHOTO =
  "/assets/aistudio/file_00000000184881f48ae204b19038c63e_7f894882.png";

export function getInitials(name: string, fallback = "MS"): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
