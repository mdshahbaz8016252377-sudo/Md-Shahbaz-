import { useState } from "react";
import { Menu, X } from "lucide-react";
import type { Language, PublicUser, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";

export type AppRoute =
  | "home"
  | "services"
  | "portfolio"
  | "pricing"
  | "about"
  | "contact"
  | "portal"
  | "admin"
  | "payment";

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  lang: Language;
  onToggleLang: (next: Language) => void;
  user: PublicUser | null;
  settings?: SiteSetting[];
}

export function Navbar({
  route,
  onNavigate,
  lang,
  onToggleLang,
  user,
  settings = [],
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const rawLogo = getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO);
  const brandLogo = safeAssetOrHttpUrl(rawLogo) || DEFAULT_BRAND_LOGO;

  const links: Array<{ id: AppRoute; en: string; hi: string }> = [
    { id: "home", en: "Home", hi: "होम" },
    { id: "services", en: "Services", hi: "सेवाएं" },
    { id: "portfolio", en: "Portfolio", hi: "पोर्टफोलियो" },
    { id: "pricing", en: "Pricing", hi: "मूल्य" },
    { id: "contact", en: "Contact", hi: "संपर्क" },
  ];

  const primaryActionRoute: AppRoute =
    user?.role === "ADMIN" ? "admin" : "portal";
  const primaryActionLabel =
    user?.role === "ADMIN"
      ? pick(lang, "Admin Console", "एडमिन पैनल")
      : user
        ? pick(lang, "Dashboard", "डैशबोर्ड")
        : pick(lang, "Client Portal", "पोर्टल");

  const go = (target: AppRoute) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-[#05050A]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand logo + single-line wordmark */}
        <button
          type="button"
          onClick={() => go("home")}
          className="font-display flex cursor-pointer items-center gap-2.5 whitespace-nowrap shrink-0 text-sm font-bold tracking-tight text-[#F4F6FB] transition-colors hover:text-[#00D4FF] focus-electric sm:text-lg"
        >
          <img
            src={brandLogo}
            alt={`${brandName} Logo`}
            className="h-10 w-12 sm:h-11 sm:w-[54px] shrink-0 rounded-lg border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm"
          />
          <span>{brandName}</span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 md:flex"
        >
          {links.map((link) => {
            const active = route === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => go(link.id)}
                className={`cursor-pointer whitespace-nowrap shrink-0 border-b py-1 text-sm font-medium transition-colors focus-electric ${
                  active
                    ? "border-[#00D4FF] text-[#F4F6FB]"
                    : "border-transparent text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
                }`}
              >
                {pick(lang, link.en, link.hi)}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button (desktop) / menu toggle (mobile) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => go(primaryActionRoute)}
            className="hidden cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90 focus-electric md:inline-flex"
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#F4F6FB] hover:border-[#00D4FF] focus-electric md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#080A12] px-4 py-5 md:hidden">
          <div className="flex flex-col gap-1">
            {[
              ...links,
              { id: "about" as AppRoute, en: "About", hi: "परिचय" },
            ].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => go(link.id)}
                className={`min-h-[44px] cursor-pointer rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                  route === link.id
                    ? "bg-[#00D4FF]/10 text-[#00D4FF]"
                    : "text-[#F4F6FB]/85 hover:bg-white/5"
                }`}
              >
                {pick(lang, link.en, link.hi)}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="inline-flex rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => onToggleLang("en")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium ${
                  lang === "en"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onToggleLang("hi")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium ${
                  lang === "hi"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8]"
                }`}
              >
                हिंदी
              </button>
            </div>

            <button
              type="button"
              onClick={() => go(primaryActionRoute)}
              className="min-h-[40px] cursor-pointer rounded-lg bg-[#00D4FF] px-4 text-xs font-semibold text-[#05050A]"
            >
              {primaryActionLabel}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
