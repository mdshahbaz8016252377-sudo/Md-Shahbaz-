import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Compass,
  ExternalLink,
  Mail,
  MapPin,
  Sparkles,
  Target,
  User,
  UserCheck,
} from "lucide-react";
import type { CmsSection, Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_FOUNDER_PHOTO,
  FOUNDER_WORKSPACE_IMAGE,
  getInitials,
  getSectionByKey,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";
import type { AppRoute } from "../components/Navbar";

interface AboutPageProps {
  lang: Language;
  settings: SiteSetting[];
  sections: CmsSection[];
  onNavigate: (route: AppRoute) => void;
}

export function AboutPage({ lang, settings, sections, onNavigate }: AboutPageProps) {
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const header = getSectionByKey(sections, "about_header");
  const mission = getSectionByKey(sections, "mission_vision");
  const details = getSectionByKey(sections, "company_placeholders");

  const brand = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const tagline = getSettingValue(
    settings,
    "brand_tagline",
    lang,
    "Innovating Ideas. Building the Future."
  );
  const owner = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const designation = getSettingValue(settings, "owner_designation", lang, "Founder & CEO");
  const email = getSettingValue(settings, "contact_email", lang, "Mdshahbaz8016252377@gmail.com");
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

  const summary = getSettingValue(
    settings,
    "founder_summary",
    lang,
    "MD SHAHBAZ is the founder of SHAHBAZ TECH LABS, a web development brand focused on creating modern, responsive and user-friendly digital solutions for businesses, startups and individuals."
  );
  const objective = getSettingValue(
    settings,
    "founder_objective",
    lang,
    "To build innovative, high-quality and affordable digital solutions that help businesses grow online through professional website design and development."
  );
  const description = getSettingValue(
    settings,
    "founder_description",
    lang,
    "I am MD SHAHBAZ, Founder & CEO of SHAHBAZ TECH LABS. I am passionate about website development, modern technology and digital innovation. My vision is to transform ideas into professional digital experiences and help businesses establish their online identity."
  );
  const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
  const rawPhoto = founderPhotoSetting ? founderPhotoSetting.valueEn.trim() : DEFAULT_FOUNDER_PHOTO;
  const founderPhoto = rawPhoto ? safeAssetOrHttpUrl(rawPhoto) : null;
  const showPhoto = Boolean(founderPhoto) && !photoLoadError;

  useEffect(() => {
    setPhotoLoadError(false);
  }, [rawPhoto]);

  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;

  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    mapsLocation
  )}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-20">
      {/* Founder & CEO Profile Hero */}
      <section className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Founder Portrait & Verified Business Card */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18] shadow-2xl">
            <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-gradient-to-br from-[#0B1024] via-[#111834] to-[#05050A]">
              {showPhoto ? (
                <img
                  src={founderPhoto!}
                  alt={`${owner} — ${designation}, ${brand}`}
                  onError={() => setPhotoLoadError(true)}
                  className="h-full w-full bg-[#E9EEF5] object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 pb-16 text-center">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border border-[#00D4FF]/40 bg-[#05050A]/75 text-[#00D4FF]">
                    <User className="h-11 w-11 opacity-80" />
                  </div>
                  <p className="font-display text-lg font-bold tracking-widest text-[#F4F6FB]/90">
                    {getInitials(owner)}
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05050A] via-[#05050A]/75 to-transparent px-6 pt-12 pb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00D4FF]/40 bg-[#05050A]/80 px-3 py-1 text-[11px] font-medium text-[#00D4FF]">
                  <UserCheck className="h-3.5 w-3.5" />
                  {designation}
                </span>
                <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#F4F6FB]">
                  {owner}
                </h2>
                <p className="text-xs font-medium text-[#C4B5FD]">{brand}</p>
              </div>
            </div>

            <div className="divide-y divide-white/10 px-6 py-4 text-xs">
              <div className="flex items-center gap-3 py-3">
                <img
                  src={brandLogo}
                  alt={`${brand} Logo`}
                  className="h-10 w-12 shrink-0 rounded-lg border border-[#D4AF37]/40 bg-[#040720] object-contain shadow-sm"
                />
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-[#98A0B8]">
                    <Building2 className="h-3.5 w-3.5 text-[#00D4FF]" />
                    {pick(lang, "Business Name", "व्यवसाय का नाम")}
                  </p>
                  <p className="mt-0.5 font-semibold text-[#F4F6FB]">{brand}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 py-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <div className="min-w-0">
                  <p className="text-[#98A0B8]">{pick(lang, "Direct Email", "आधिकारिक ईमेल")}</p>
                  <a
                    href={`mailto:${email}`}
                    className="mt-0.5 block break-all font-medium text-[#F4F6FB] hover:text-[#00D4FF]"
                  >
                    {email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3 py-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <div>
                  <p className="text-[#98A0B8]">{pick(lang, "Location", "पता")}</p>
                  <p className="mt-0.5 leading-relaxed text-[#F4F6FB]">{address}</p>
                  <a
                    href={directionsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-medium text-[#00D4FF] hover:underline"
                  >
                    {pick(lang, "Get Directions", "दिशा-निर्देश देखें")}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Narrative, Professional Summary & Description */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-medium tracking-wider uppercase text-[#00D4FF]">
              {owner} <span aria-hidden="true">·</span> {designation}
            </p>
            <h1
              className="font-display mt-2 font-bold tracking-tight text-[#F4F6FB]"
              style={{ fontSize: "clamp(2rem, 3.6vw, 3.1rem)" }}
            >
              {pick(lang, header?.titleEn || `About ${brand}`, header?.titleHi || "शहबाज़ टेक लैब्स के बारे में")}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#98A0B8]">
              {pick(lang, header?.bodyEn || "", header?.bodyHi || "")}
            </p>
          </div>

          {/* Professional Summary */}
          <div className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D4FF]">
              <Sparkles className="h-4 w-4" />
              {pick(lang, "Professional Summary", "पेशेवर सारांश")}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#F4F6FB]/90 sm:text-base">
              {summary}
            </p>
          </div>

          {/* Personal Statement / Description */}
          <div className="rounded-2xl border border-[#8B5CF6]/30 bg-[#0C0E18] p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
              <UserCheck className="h-4 w-4" />
              {pick(lang, "Founder's Note", "संस्थापक का संदेश")}
            </div>
            <blockquote className="mt-3 text-sm leading-relaxed text-[#F4F6FB]/90 sm:text-base">
              “{description}”
            </blockquote>
            <p className="mt-3 text-xs font-medium text-[#98A0B8]">
              — {owner}, {designation} · {brand}
            </p>
          </div>

          {/* CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate("contact")}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#00D4FF] px-6 py-2.5 text-sm font-semibold text-[#05050A] hover:opacity-90"
            >
              {pick(lang, header?.ctaLabelEn || "Get in Touch", header?.ctaLabelHi || "संपर्क करें")}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("portfolio")}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-[#0C0E18] px-5 py-2.5 text-sm font-medium text-[#F4F6FB] hover:border-[#00D4FF]"
            >
              {pick(lang, "Explore Live Concept Demos", "लाइव डेमो देखें")}
            </button>
          </div>
        </div>
      </section>

      {/* Objective, Mission & Vision Pillars */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#0C0E18] p-6 flex flex-col justify-between">
          <div>
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 text-[#00D4FF]">
              <Target className="h-5 w-5" />
            </div>
            <h2 className="font-display mt-4 text-xl font-bold text-[#F4F6FB]">
              {pick(lang, "Our Objective", "हमारा उद्देश्य")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#98A0B8]">
              {objective}
            </p>
          </div>
          <p className="mt-6 border-t border-white/10 pt-3 text-xs text-[#00D4FF]">
            {tagline}
          </p>
        </div>

        {(!mission || mission.isVisible) && (
          <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-[#0C0E18] p-6 flex flex-col justify-between">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#C4B5FD]">
                <Compass className="h-5 w-5" />
              </div>
              <h2 className="font-display mt-4 text-xl font-bold text-[#F4F6FB]">
                {pick(lang, mission?.titleEn || "Mission & Vision", mission?.titleHi || "मिशन और दृष्टिकोण")}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#98A0B8]">
                {pick(lang, mission?.bodyEn || "", mission?.bodyHi || "")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("services")}
              className="mt-6 inline-flex w-fit cursor-pointer items-center gap-1.5 border-t border-white/10 pt-3 text-xs font-semibold text-[#C4B5FD] hover:underline"
            >
              {pick(lang, mission?.ctaLabelEn || "Explore Services", mission?.ctaLabelHi || "सेवाएं देखें")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="lg:col-span-4 overflow-hidden rounded-2xl border border-white/10 bg-[#0C0E18] flex flex-col">
          <div className="relative h-48 w-full overflow-hidden">
            <img
              src={FOUNDER_WORKSPACE_IMAGE}
              alt={`${brand} engineering studio environment`}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0C0E18] via-transparent to-transparent" />
          </div>
          <div className="flex flex-1 flex-col justify-between p-6 pt-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[#F4F6FB]">
                {pick(lang, "Engineering Studio", "इंजीनियरिंग स्टूडियो")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#98A0B8]">
                {pick(
                  lang,
                  "Based in Burnpur, Asansol (West Bengal), partnering remotely with startups, local enterprises, and digital teams across India.",
                  "बर्नपुर, आसनसोल (पश्चिम बंगाल) से संचालित, भारत भर के स्टार्टअप्स और व्यवसायों के साथ दूरस्थ डिजिटल साझेदारी।"
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("contact")}
              className="mt-5 inline-flex w-fit cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:underline"
            >
              {pick(lang, "View Location Map & Contact", "लोकेशन मैप और संपर्क देखें")}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Registered Details & CMS Directory */}
      {(!details || details.isVisible) && (
        <section className="border-t border-white/10 pt-14">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F4F6FB]">
                {pick(lang, details?.titleEn || "Registered Details", details?.titleHi || "पंजीकृत विवरण")}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#98A0B8]">
                {pick(lang, details?.bodyEn || "", details?.bodyHi || "")}
              </p>
            </div>
            <a
              href={directionsHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-[#0C0E18] px-4 py-2 text-xs font-semibold text-[#00D4FF] hover:border-[#00D4FF]"
            >
              <MapPin className="h-3.5 w-3.5" />
              {pick(lang, "Open Location in Google Maps", "गूगल मैप्स पर खोलें")}
            </a>
          </div>

          <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {settings
              .filter(
                (s) =>
                  ![
                    "founder_summary",
                    "founder_objective",
                    "founder_description",
                    "founder_photo",
                  ].includes(s.key)
              )
              .map((setting) => (
                <div
                  key={setting.key}
                  className="rounded-xl border border-white/10 bg-[#0C0E18] p-4"
                >
                  <dt className="text-xs text-[#98A0B8]">
                    {pick(lang, setting.labelEn, setting.labelHi)}
                  </dt>
                  <dd className="mt-1.5 text-sm text-[#F4F6FB] break-words">
                    {pick(lang, setting.valueEn, setting.valueHi)}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      )}
    </div>
  );
}
