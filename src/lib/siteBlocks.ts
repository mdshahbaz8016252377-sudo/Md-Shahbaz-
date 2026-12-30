import type {
  ContactFormLabels,
  PricingEstimatorRates,
  ProcessStepItem,
  SiteSetting,
  StudioImagesConfig,
  TechStackRow,
} from "../types";
import {
  CAPABILITY_ARCH_IMAGE,
  FOUNDER_WORKSPACE_IMAGE,
  safeAssetOrHttpUrl,
} from "./format.ts";

export const STRUCTURED_SETTING_KEYS = {
  homeProcessSteps: "home_process_steps",
  studioImages: "studio_images",
  servicesTechStack: "services_tech_stack",
  contactFormLabels: "contact_form_labels",
  pricingEstimatorRates: "pricing_estimator_rates",
} as const;

export const HIDDEN_ABOUT_SETTING_KEYS = new Set<string>([
  "founder_summary",
  "founder_objective",
  "founder_description",
  "founder_photo",
  "brand_logo",
  "upi_enabled",
  "upi_pay_button_visible",
  "upi_qr_image",
  "upi_instructions",
  "whatsapp_floating_enabled",
  "whatsapp_welcome_message",
  "maps_location",
  STRUCTURED_SETTING_KEYS.homeProcessSteps,
  STRUCTURED_SETTING_KEYS.studioImages,
  STRUCTURED_SETTING_KEYS.servicesTechStack,
  STRUCTURED_SETTING_KEYS.contactFormLabels,
  STRUCTURED_SETTING_KEYS.pricingEstimatorRates,
]);

export const DEFAULT_PROCESS_STEPS: ProcessStepItem[] = [
  {
    num: "01",
    titleEn: "Discovery & Requirements",
    titleHi: "आवश्यकता विश्लेषण",
    descEn:
      "Clarify goals, bilingual scope, required portals, and INR budget benchmarks before writing code.",
    descHi:
      "कोड लिखने से पहले लक्ष्य, द्विभाषी दायरा, पोर्टल और INR बजट स्पष्ट किया जाता है।",
  },
  {
    num: "02",
    titleEn: "Architecture & UI Design",
    titleHi: "आर्किटेक्चर और UI डिज़ाइन",
    descEn:
      "Structure database models, API routes, responsive layouts, and accessible color hierarchy.",
    descHi:
      "डेटाबेस मॉडल, API रूट, रिस्पॉन्सिव लेआउट और सुलभ रंग प्रणाली तैयार की जाती है।",
  },
  {
    num: "03",
    titleEn: "Full-Stack Engineering",
    titleHi: "फुल-स्टैक डेवलपमेंट",
    descEn:
      "Deliver modular frontend and backend phases tracked cleanly through the Client Dashboard.",
    descHi:
      "क्लाइंट डैशबोर्ड के माध्यम से ट्रैक किए जाने वाले मॉड्यूलर चरणों में विकास।",
  },
  {
    num: "04",
    titleEn: "Testing, Launch & Handover",
    titleHi: "टेस्टिंग, लॉन्च और हैंडओवर",
    descEn:
      "Verify mobile/tablet/desktop quality, CMS editing, security checks, and clean code handover.",
    descHi:
      "सभी स्क्रीन साइज़ पर परीक्षण, CMS संपादन, सुरक्षा जांच और कोड हैंडओवर।",
  },
];

export const DEFAULT_STUDIO_IMAGES: StudioImagesConfig = {
  capabilityArchUrl: CAPABILITY_ARCH_IMAGE,
  founderWorkspaceUrl: FOUNDER_WORKSPACE_IMAGE,
};

export const DEFAULT_TECH_STACK: TechStackRow[] = [
  { areaEn: "Interface", areaHi: "इंटरफ़ेस", tools: "React · TypeScript · Tailwind CSS" },
  { areaEn: "Backend API", areaHi: "बैकएंड API", tools: "Node.js · Express · Zod" },
  {
    areaEn: "Database",
    areaHi: "डेटाबेस",
    tools: "File JSON Store / MongoDB Atlas (Mongoose)",
  },
  { areaEn: "Security", areaHi: "सुरक्षा", tools: "scrypt hashing · Bearer sessions · RBAC" },
  {
    areaEn: "AI Assistant",
    areaHi: "AI असिस्टेंट",
    tools: "Gemini Interactions API (server-side) + FAQ KB",
  },
  {
    areaEn: "Billing",
    areaHi: "बिलिंग",
    tools: "GST-ready INR Invoices · Manual UPI Verification",
  },
];

export const DEFAULT_CONTACT_FORM_LABELS: ContactFormLabels = {
  nameLabelEn: "Full Name *",
  nameLabelHi: "पूरा नाम *",
  emailLabelEn: "Email Address *",
  emailLabelHi: "ईमेल पता *",
  phoneLabelEn: "Phone / WhatsApp",
  phoneLabelHi: "फ़ोन / व्हाट्सएप",
  companyLabelEn: "Company / Brand",
  companyLabelHi: "कंपनी / ब्रांड",
  serviceLabelEn: "Service Interest",
  serviceLabelHi: "सेवा चुनें",
  budgetLabelEn: "Approx Budget (INR ₹)",
  budgetLabelHi: "अनुमानित बजट (INR ₹)",
  briefLabelEn: "Project Brief *",
  briefLabelHi: "प्रोजेक्ट विवरण *",
  briefPlaceholderEn:
    "Describe your goals, pages/features needed, and preferred timeline...",
  briefPlaceholderHi: "अपने लक्ष्य, आवश्यक फ़ीचर और समय-सीमा का वर्णन करें...",
  submitLabelEn: "Submit Project Enquiry",
  submitLabelHi: "प्रोजेक्ट पूछताछ भेजें",
  mapEyebrowEn: "Office Location & Map",
  mapEyebrowHi: "कार्यालय स्थान और मानचित्र",
  mapHeadingEn: "Find SHAHBAZ TECH LABS",
  mapHeadingHi: "शहबाज़ टेक लैब्स का स्थान",
};

export const DEFAULT_ESTIMATOR_RATES: PricingEstimatorRates = {
  siteBaseInr: 10000,
  cmsBaseInr: 18000,
  portalBaseInr: 30000,
  includedPages: 3,
  extraPageInr: 1200,
  bilingualAddonInr: 4000,
  aiBotAddonInr: 8000,
  billingAddonInr: 9000,
};

function safeParseJsonSetting<T>(settings: SiteSetting[], key: string): T | null {
  const row = settings.find((s) => s.key === key);
  if (!row || !row.valueEn || !row.valueEn.trim()) return null;
  try {
    return JSON.parse(row.valueEn) as T;
  } catch {
    return null;
  }
}

export function getProcessSteps(settings: SiteSetting[]): ProcessStepItem[] {
  const parsed = safeParseJsonSetting<ProcessStepItem[]>(
    settings,
    STRUCTURED_SETTING_KEYS.homeProcessSteps
  );
  if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PROCESS_STEPS;
  const cleaned = parsed
    .filter((s) => s && typeof s.titleEn === "string" && s.titleEn.trim())
    .map((s, idx) => ({
      num: String(s.num || String(idx + 1).padStart(2, "0")).slice(0, 6),
      titleEn: String(s.titleEn).trim(),
      titleHi: String(s.titleHi || s.titleEn).trim(),
      descEn: String(s.descEn || "").trim(),
      descHi: String(s.descHi || s.descEn || "").trim(),
    }));
  return cleaned.length > 0 ? cleaned : DEFAULT_PROCESS_STEPS;
}

export function getStudioImages(settings: SiteSetting[]): StudioImagesConfig {
  const parsed = safeParseJsonSetting<Partial<StudioImagesConfig>>(
    settings,
    STRUCTURED_SETTING_KEYS.studioImages
  );
  const capRaw = parsed?.capabilityArchUrl?.trim() || "";
  const wsRaw = parsed?.founderWorkspaceUrl?.trim() || "";
  return {
    capabilityArchUrl:
      (capRaw && safeAssetOrHttpUrl(capRaw)) || DEFAULT_STUDIO_IMAGES.capabilityArchUrl,
    founderWorkspaceUrl:
      (wsRaw && safeAssetOrHttpUrl(wsRaw)) || DEFAULT_STUDIO_IMAGES.founderWorkspaceUrl,
  };
}

export function getTechStackRows(settings: SiteSetting[]): TechStackRow[] {
  const parsed = safeParseJsonSetting<TechStackRow[]>(
    settings,
    STRUCTURED_SETTING_KEYS.servicesTechStack
  );
  if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TECH_STACK;
  const cleaned = parsed
    .filter((r) => r && typeof r.areaEn === "string" && r.areaEn.trim())
    .map((r) => ({
      areaEn: String(r.areaEn).trim(),
      areaHi: String(r.areaHi || r.areaEn).trim(),
      tools: String(r.tools || "").trim(),
    }));
  return cleaned.length > 0 ? cleaned : DEFAULT_TECH_STACK;
}

export function getContactFormLabels(settings: SiteSetting[]): ContactFormLabels {
  const parsed = safeParseJsonSetting<Partial<ContactFormLabels>>(
    settings,
    STRUCTURED_SETTING_KEYS.contactFormLabels
  );
  if (!parsed || typeof parsed !== "object") return DEFAULT_CONTACT_FORM_LABELS;
  return {
    nameLabelEn: parsed.nameLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.nameLabelEn,
    nameLabelHi: parsed.nameLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.nameLabelHi,
    emailLabelEn: parsed.emailLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.emailLabelEn,
    emailLabelHi: parsed.emailLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.emailLabelHi,
    phoneLabelEn: parsed.phoneLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.phoneLabelEn,
    phoneLabelHi: parsed.phoneLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.phoneLabelHi,
    companyLabelEn:
      parsed.companyLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.companyLabelEn,
    companyLabelHi:
      parsed.companyLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.companyLabelHi,
    serviceLabelEn:
      parsed.serviceLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.serviceLabelEn,
    serviceLabelHi:
      parsed.serviceLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.serviceLabelHi,
    budgetLabelEn: parsed.budgetLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.budgetLabelEn,
    budgetLabelHi: parsed.budgetLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.budgetLabelHi,
    briefLabelEn: parsed.briefLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.briefLabelEn,
    briefLabelHi: parsed.briefLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.briefLabelHi,
    briefPlaceholderEn:
      parsed.briefPlaceholderEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.briefPlaceholderEn,
    briefPlaceholderHi:
      parsed.briefPlaceholderHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.briefPlaceholderHi,
    submitLabelEn: parsed.submitLabelEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.submitLabelEn,
    submitLabelHi: parsed.submitLabelHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.submitLabelHi,
    mapEyebrowEn: parsed.mapEyebrowEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.mapEyebrowEn,
    mapEyebrowHi: parsed.mapEyebrowHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.mapEyebrowHi,
    mapHeadingEn: parsed.mapHeadingEn?.trim() || DEFAULT_CONTACT_FORM_LABELS.mapHeadingEn,
    mapHeadingHi: parsed.mapHeadingHi?.trim() || DEFAULT_CONTACT_FORM_LABELS.mapHeadingHi,
  };
}

function toSafeAmount(val: unknown, fallback: number, min = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min) return fallback;
  return Math.round(num);
}

export function getEstimatorRates(settings: SiteSetting[]): PricingEstimatorRates {
  const parsed = safeParseJsonSetting<Partial<PricingEstimatorRates>>(
    settings,
    STRUCTURED_SETTING_KEYS.pricingEstimatorRates
  );
  if (!parsed || typeof parsed !== "object") return DEFAULT_ESTIMATOR_RATES;
  return {
    siteBaseInr: toSafeAmount(parsed.siteBaseInr, DEFAULT_ESTIMATOR_RATES.siteBaseInr),
    cmsBaseInr: toSafeAmount(parsed.cmsBaseInr, DEFAULT_ESTIMATOR_RATES.cmsBaseInr),
    portalBaseInr: toSafeAmount(parsed.portalBaseInr, DEFAULT_ESTIMATOR_RATES.portalBaseInr),
    includedPages: Math.max(
      1,
      Math.min(20, toSafeAmount(parsed.includedPages, DEFAULT_ESTIMATOR_RATES.includedPages, 1))
    ),
    extraPageInr: toSafeAmount(parsed.extraPageInr, DEFAULT_ESTIMATOR_RATES.extraPageInr),
    bilingualAddonInr: toSafeAmount(
      parsed.bilingualAddonInr,
      DEFAULT_ESTIMATOR_RATES.bilingualAddonInr
    ),
    aiBotAddonInr: toSafeAmount(parsed.aiBotAddonInr, DEFAULT_ESTIMATOR_RATES.aiBotAddonInr),
    billingAddonInr: toSafeAmount(
      parsed.billingAddonInr,
      DEFAULT_ESTIMATOR_RATES.billingAddonInr
    ),
  };
}
