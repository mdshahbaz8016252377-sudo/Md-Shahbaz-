import { ExternalLink, Instagram, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Language, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
  safeTelHref,
  safeWhatsAppHref,
} from "../lib/format";
import type { AppRoute } from "./Navbar";

interface FooterProps {
  settings: SiteSetting[];
  lang: Language;
  onToggleLang: (next: Language) => void;
  onNavigate: (next: AppRoute) => void;
}

export function Footer({
  settings,
  lang,
  onToggleLang,
  onNavigate,
}: FooterProps) {
  const brand = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const rawLogo = getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO);
  const brandLogo = safeAssetOrHttpUrl(rawLogo) || DEFAULT_BRAND_LOGO;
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
  const phone = getSettingValue(settings, "contact_phone", lang, "+91 8016252377");
  const whatsapp = getSettingValue(settings, "whatsapp_number", lang, "+91 8016252377");
  const instagram = getSettingValue(
    settings,
    "social_instagram",
    lang,
    "https://www.instagram.com/shahbazcontentstudio?evlk=MWZsejE4ZDQ0aDUybg=="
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

  const telHref = safeTelHref(phone);
  const whatsappHref = safeWhatsAppHref(whatsapp);
  const instagramHref = safeHref(instagram);
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    mapsLocation
  )}`;
  const year = new Date().getFullYear();

  return (
    <footer className="no-print border-t border-white/10 bg-[#05050A] py-14 text-sm text-[#98A0B8]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-4 space-y-3">
          <div className="flex items-center gap-3.5">
            <img
              src={brandLogo}
              alt={`${brand} Logo`}
              className="h-14 w-[68px] sm:h-16 sm:w-[76px] shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-md"
            />
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-[#F4F6FB]">
                {brand}
              </p>
              <p className="text-xs text-[#00D4FF]">{tagline}</p>
              <p className="mt-0.5 text-xs text-[#98A0B8]">
                {owner} <span aria-hidden="true">·</span> {designation}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-500/20"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {pick(lang, "WhatsApp", "व्हाट्सएप")}
              </a>
            )}
            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B5CF6]/40 bg-[#8B5CF6]/10 px-3 py-1.5 text-xs font-medium text-[#C4B5FD] transition-colors hover:border-[#C4B5FD] hover:bg-[#8B5CF6]/20"
              >
                <Instagram className="h-3.5 w-3.5" />
                Instagram
              </a>
            )}
          </div>

          <div className="pt-1">
            <div
              role="group"
              aria-label="Language selector"
              className="inline-flex rounded-lg border border-white/10 bg-[#0C0E18] p-1"
            >
              <button
                type="button"
                onClick={() => onToggleLang("en")}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  lang === "en"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onToggleLang("hi")}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  lang === "hi"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 space-y-2.5">
          <p className="text-xs font-semibold text-[#F4F6FB]">
            {pick(lang, "Navigation", "नेविगेशन")}
          </p>
          <ul className="space-y-2 text-xs">
            {(
              [
                ["home", "Home", "होम"],
                ["services", "Services", "सेवाएं"],
                ["portfolio", "Portfolio", "पोर्टफोलियो"],
                ["pricing", "Pricing (INR)", "मूल्य (INR)"],
                ["about", "About MD SHAHBAZ", "मो. शहबाज़ के बारे में"],
                ["contact", "Contact & Enquiry", "संपर्क और पूछताछ"],
                ["portal", "Client Portal", "क्लाइंट पोर्टल"],
                ["admin", "Master Admin", "मास्टर एडमिन"],
              ] as Array<[AppRoute, string, string]>
            ).map(([id, en, hi]) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onNavigate(id)}
                  className="cursor-pointer text-[#98A0B8] transition-colors hover:text-[#00D4FF]"
                >
                  {pick(lang, en, hi)}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-5 space-y-3">
          <p className="text-xs font-semibold text-[#F4F6FB]">
            {pick(lang, "Contact & Company Details", "संपर्क एवं कंपनी विवरण")}
          </p>
          <dl className="space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
              <div className="min-w-0">
                <dt className="text-[#98A0B8]/75">{pick(lang, "Email", "ईमेल")}</dt>
                <dd className="text-[#F4F6FB]/90 break-all">
                  <a
                    href={`mailto:${email.trim()}`}
                    className="hover:text-[#00D4FF] hover:underline transition-colors"
                  >
                    {email}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
              <div>
                <dt className="text-[#98A0B8]/75">{pick(lang, "Phone", "फ़ोन")}</dt>
                <dd className="font-mono tabular-nums text-[#F4F6FB]/90">
                  {telHref ? (
                    <a
                      href={telHref}
                      className="hover:text-[#00D4FF] hover:underline transition-colors"
                    >
                      {phone}
                    </a>
                  ) : (
                    <span>{phone}</span>
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <div>
                <dt className="text-[#98A0B8]/75">{pick(lang, "WhatsApp", "व्हाट्सएप")}</dt>
                <dd className="font-mono tabular-nums text-[#F4F6FB]/90">
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-emerald-300 hover:underline transition-colors"
                    >
                      {whatsapp}
                      <ExternalLink className="h-3 w-3 opacity-75" />
                    </a>
                  ) : (
                    <span>{whatsapp}</span>
                  )}
                </dd>
              </div>
            </div>

            {instagramHref && (
              <div className="flex items-start gap-2.5">
                <Instagram className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4B5FD]" />
                <div className="min-w-0">
                  <dt className="text-[#98A0B8]/75">Instagram</dt>
                  <dd className="text-[#F4F6FB]/90 break-all">
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-[#C4B5FD] hover:underline transition-colors"
                    >
                      @shahbazcontentstudio
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                    </a>
                  </dd>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D4FF]" />
              <div>
                <dt className="text-[#98A0B8]/75">{pick(lang, "Address", "पता")}</dt>
                <dd className="leading-relaxed">
                  <a
                    href={directionsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#F4F6FB]/90 hover:text-[#00D4FF] transition-colors"
                  >
                    {address}
                  </a>
                </dd>
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#00D4FF] hover:underline"
                >
                  {pick(lang, "Get Directions", "दिशा-निर्देश देखें")}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </dl>
        </div>
      </div>

      <div className="mx-auto mt-12 flex max-w-7xl flex-col items-start justify-between gap-2 border-t border-white/10 px-4 pt-6 text-xs text-[#98A0B8]/80 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>
          © {year} {brand}.{" "}
          {pick(lang, "All rights reserved.", "सर्वाधिकार सुरक्षित।")}
        </p>
        <p>
          {pick(
            lang,
            "Built with free & open-source technologies.",
            "मुफ़्त और ओपन-सोर्स तकनीकों से निर्मित।"
          )}
        </p>
      </div>
    </footer>
  );
}
