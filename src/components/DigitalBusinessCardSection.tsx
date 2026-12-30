import { useEffect, useState } from "react";
import {
  Building2,
  Check,
  Download,
  ExternalLink,
  FileDown,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Share2,
  User,
} from "lucide-react";
import type { Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_FOUNDER_PHOTO,
  getInitials,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
  safeTelHref,
  safeWhatsAppHref,
} from "../lib/format";
import {
  downloadBusinessCardPdf,
  downloadBusinessCardPng,
} from "../lib/businessCardExport";

interface DigitalBusinessCardSectionProps {
  lang: Language;
  settings: SiteSetting[];
}

export function DigitalBusinessCardSection({
  lang,
  settings,
}: DigitalBusinessCardSectionProps) {
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"png" | "pdf" | null>(null);
  const [shareFeedback, setShareFeedback] = useState("");
  const [exportError, setExportError] = useState("");

  const brand = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const tagline = getSettingValue(
    settings,
    "brand_tagline",
    lang,
    "Innovating Ideas. Building the Future."
  );
  const owner = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const designation = getSettingValue(
    settings,
    "owner_designation",
    lang,
    "Founder & CEO"
  );
  const email = getSettingValue(
    settings,
    "contact_email",
    lang,
    "Mdshahbaz8016252377@gmail.com"
  );
  const whatsapp = getSettingValue(
    settings,
    "whatsapp_number",
    lang,
    getSettingValue(settings, "contact_phone", lang, "+91 8016252377")
  );
  const address = getSettingValue(
    settings,
    "business_address",
    lang,
    "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India."
  );
  const mapsLocation = getSettingValue(
    settings,
    "maps_location",
    lang,
    "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal 713325, India"
  );
  const linkedinHref = safeHref(
    getSettingValue(
      settings,
      "social_linkedin",
      lang,
      "https://www.linkedin.com/in/mohammad-shahbaz-847184236/"
    )
  );
  const brandLogo =
    safeAssetOrHttpUrl(
      getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)
    ) || DEFAULT_BRAND_LOGO;

  const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
  const rawPhoto = founderPhotoSetting
    ? founderPhotoSetting.valueEn.trim()
    : DEFAULT_FOUNDER_PHOTO;
  const founderPhoto = rawPhoto ? safeAssetOrHttpUrl(rawPhoto) : null;
  const showPhoto = Boolean(founderPhoto) && !photoLoadError;

  useEffect(() => {
    setPhotoLoadError(false);
  }, [rawPhoto]);

  const whatsappHref =
    safeWhatsAppHref(
      whatsapp,
      `Hello ${owner}, I viewed your SHAHBAZ TECH LABS digital business card.`
    ) || safeTelHref(whatsapp);
  const emailHref = `mailto:${email.trim()}`;
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    mapsLocation
  )}`;

  async function handleExport(format: "png" | "pdf") {
    setExportError("");
    setExportingFormat(format);
    try {
      const payload = {
        brand,
        tagline,
        owner,
        designation,
        email,
        phone: whatsapp,
        linkedinUrl: linkedinHref,
        address,
        founderPhotoUrl: showPhoto ? founderPhoto : null,
        brandLogoUrl: brandLogo,
        websiteHost: typeof window !== "undefined" ? window.location.host : "",
      };
      if (format === "png") {
        await downloadBusinessCardPng(payload);
      } else {
        await downloadBusinessCardPdf(payload);
      }
    } catch {
      setExportError(
        pick(
          lang,
          "Could not export business card right now. Please try again.",
          "इस समय बिज़नेस कार्ड डाउनलोड नहीं हो सका। कृपया पुनः प्रयास करें।"
        )
      );
    } finally {
      setExportingFormat(null);
    }
  }

  async function handleShareContact() {
    setExportError("");
    setShareFeedback("");
    const summaryText = [
      `${owner} — ${designation}`,
      brand,
      tagline,
      `Email: ${email}`,
      `WhatsApp: ${whatsapp}`,
      `Address: ${address}`,
    ].join("\n");

    const shareUrl = typeof window !== "undefined" ? window.location.origin : "";
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `${owner} · ${brand}`,
          text: summaryText,
          url: shareUrl || undefined,
        });
        setShareFeedback(pick(lang, "Shared contact details.", "संपर्क विवरण साझा किया गया।"));
        window.setTimeout(() => setShareFeedback(""), 3000);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          shareUrl ? `${summaryText}\nWebsite: ${shareUrl}` : summaryText
        );
        setShareFeedback(
          pick(lang, "Contact details copied!", "संपर्क विवरण कॉपी हो गया!")
        );
        window.setTimeout(() => setShareFeedback(""), 3000);
        return;
      }
    } catch {
      // fall through cleanly
    }

    setShareFeedback(
      pick(
        lang,
        "Use Email or WhatsApp buttons to connect directly.",
        "सीधे जुड़ने के लिए ईमेल या व्हाट्सएप बटन का उपयोग करें।"
      )
    );
    window.setTimeout(() => setShareFeedback(""), 3500);
  }

  return (
    <section
      aria-label={pick(
        lang,
        "Founder Digital Business Card",
        "संस्थापक डिजिटल बिज़नेस कार्ड"
      )}
      className="relative overflow-hidden border-b border-white/10 bg-[#05050A] studio-grid"
    >
      {/* Subtle Electric Blue & Purple ambient radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#00D4FF]/14 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#8B5CF6]/16 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="stl-anim-fade-up relative overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18]/80 backdrop-blur-xl shadow-2xl">
          {/* Top Electric Blue to Purple accent hairline */}
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#00D4FF] via-[#8B5CF6] to-[#00D4FF]"
          />

          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
            {/* Left Column: Prominent CEO Portrait from CMS (or Editable Placeholder) */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-xl border border-white/15 bg-gradient-to-br from-[#0B1024] via-[#111834] to-[#05050A] lg:aspect-auto lg:h-full lg:min-h-[340px]">
                {showPhoto ? (
                  <img
                    src={founderPhoto!}
                    alt={`${owner} — ${designation}, ${brand}`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    onError={() => setPhotoLoadError(true)}
                    className="h-full w-full bg-[#E9EEF5] object-cover object-top transition-transform duration-300 hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border border-[#00D4FF]/45 bg-[#05050A]/80 text-[#00D4FF]">
                      <User className="h-11 w-11 opacity-85" />
                    </div>
                    <p className="font-display text-lg font-bold tracking-widest text-[#F4F6FB]">
                      {getInitials(owner)}
                    </p>
                    <p className="text-xs text-[#98A0B8]">
                      {pick(
                        lang,
                        "Portrait placeholder (editable in Admin CMS)",
                        "पोर्ट्रेट प्लेसहोल्डर (एडमिन CMS में संपादन योग्य)"
                      )}
                    </p>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05050A] via-[#05050A]/75 to-transparent px-5 pt-14 pb-4">
                  <p className="text-xs font-semibold tracking-wider text-[#00D4FF]">
                    {designation} <span aria-hidden="true" className="text-[#98A0B8]">·</span>{" "}
                    <span className="text-[#C4B5FD]">{brand}</span>
                  </p>
                  <p className="font-display mt-1 text-xl font-bold text-[#F4F6FB]">
                    {owner}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Company Logo, Identity, Clickable Contacts, Address & Download Actions */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="space-y-6">
                {/* Brand Lockup + Tagline */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={brandLogo}
                      alt={`${brand} Logo`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-[58px] shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm"
                    />
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 font-display text-sm font-bold tracking-wide text-[#F4F6FB] truncate">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                        <span>{brand}</span>
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#98A0B8] truncate">
                        {tagline}
                      </p>
                    </div>
                  </div>

                  {linkedinHref && (
                    <a
                      href={linkedinHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#0A66C2]/50 bg-[#0A66C2]/15 px-3 py-1.5 text-xs font-semibold text-[#70B5F9] transition-colors duration-150 hover:border-[#70B5F9] hover:bg-[#0A66C2]/25 focus-electric"
                    >
                      <Linkedin className="h-3.5 w-3.5 shrink-0" />
                      <span>LinkedIn</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                    </a>
                  )}
                </div>

                {/* CEO Name & Designation */}
                <div>
                  <p className="text-xs font-semibold tracking-wider text-[#00D4FF]">
                    {pick(lang, "Digital Business Card", "डिजिटल बिज़नेस कार्ड")}{" "}
                    <span aria-hidden="true" className="text-[#98A0B8]">·</span>{" "}
                    <span className="text-[#C4B5FD]">{designation}</span>
                  </p>
                  <h2
                    className="font-display mt-1.5 font-bold tracking-tight text-[#F4F6FB]"
                    style={{ fontSize: "clamp(1.75rem, 3.2vw, 2.65rem)" }}
                  >
                    {owner}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#98A0B8]">
                    {designation} · {brand}
                  </p>
                </div>

                {/* Clickable Contact Information */}
                <div className="grid gap-4 border-y border-white/10 py-5 sm:grid-cols-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-[#98A0B8]">
                        {pick(lang, "Direct Email", "आधिकारिक ईमेल")}
                      </p>
                      <a
                        href={emailHref}
                        className="mt-0.5 block break-all text-sm font-medium text-[#F4F6FB] transition-colors duration-150 hover:text-[#00D4FF] focus-electric"
                      >
                        {email}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 min-w-0">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-[#98A0B8]">
                        {pick(lang, "WhatsApp", "व्हाट्सएप")}
                      </p>
                      {whatsappHref ? (
                        <a
                          href={whatsappHref}
                          target={whatsappHref.startsWith("http") ? "_blank" : undefined}
                          rel={whatsappHref.startsWith("http") ? "noopener noreferrer" : undefined}
                          className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-sm font-medium tabular-nums text-[#F4F6FB] transition-colors duration-150 hover:text-[#00D4FF] focus-electric"
                        >
                          <span>{whatsapp}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                        </a>
                      ) : (
                        <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#F4F6FB]">
                          {whatsapp}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3 min-w-0 sm:col-span-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-[#98A0B8]">
                        {pick(lang, "Business Address", "व्यवसाय का पता")}
                      </p>
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex flex-wrap items-center gap-1.5 break-words text-sm font-medium leading-relaxed text-[#F4F6FB] transition-colors duration-150 hover:text-[#00D4FF] focus-electric"
                      >
                        <span>{address}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Clickable Email / WhatsApp + Download PNG / PDF + Share Contact */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={exportingFormat !== null}
                    onClick={() => void handleExport("png")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#00D4FF] px-4 py-2 text-center text-xs font-bold text-[#05050A] transition-all duration-150 hover:-translate-y-0.5 hover:opacity-90 disabled:opacity-50 focus-electric sm:shrink-0 sm:whitespace-nowrap sm:text-sm"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>
                      {exportingFormat === "png"
                        ? pick(lang, "Preparing PNG...", "PNG तैयार हो रहा है...")
                        : pick(lang, "Download Business Card", "बिज़नेस कार्ड डाउनलोड (PNG)")}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={exportingFormat !== null}
                    onClick={() => void handleExport("pdf")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#8B5CF6]/55 bg-[#8B5CF6]/15 px-4 py-2 text-xs font-semibold text-[#C4B5FD] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8B5CF6] hover:bg-[#8B5CF6]/25 disabled:opacity-50 focus-electric"
                  >
                    <FileDown className="h-4 w-4 shrink-0" />
                    <span>
                      {exportingFormat === "pdf"
                        ? pick(lang, "Preparing PDF...", "PDF तैयार...")
                        : pick(lang, "Download PDF", "PDF डाउनलोड")}
                    </span>
                  </button>

                  <a
                    href={emailHref}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-[#F4F6FB] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#00D4FF] hover:text-[#00D4FF] focus-electric"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span>{pick(lang, "Email", "ईमेल करें")}</span>
                  </a>

                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target={whatsappHref.startsWith("http") ? "_blank" : undefined}
                      rel={whatsappHref.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-4 py-2 text-xs font-semibold text-[#00D4FF] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#00D4FF] hover:bg-[#00D4FF]/20 focus-electric"
                    >
                      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{pick(lang, "WhatsApp", "व्हाट्सएप")}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleShareContact()}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/15 bg-transparent px-4 py-2 text-xs font-medium text-[#98A0B8] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#8B5CF6]/60 hover:text-[#F4F6FB] focus-electric"
                  >
                    {shareFeedback ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{pick(lang, "Share Contact", "संपर्क साझा करें")}</span>
                  </button>
                </div>

                {(shareFeedback || exportError) && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      exportError ? "text-rose-300" : "text-[#00D4FF]"
                    }`}
                  >
                    {exportError || shareFeedback}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
