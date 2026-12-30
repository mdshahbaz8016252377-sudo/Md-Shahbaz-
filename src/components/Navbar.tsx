import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { CreditCard, FolderKanban, Menu, MoreVertical, X } from "lucide-react";
import type {
  CmsPage,
  Language,
  NavMenuItem,
  PublicUser,
  SiteSetting,
} from "../types";
import {
  DEFAULT_BRAND_LOGO,
  getSettingValue,
  isSettingEnabled,
  pick,
  safeAssetOrHttpUrl,
  safeHref,
} from "../lib/format";

export type AppRoute =
  | "home"
  | "services"
  | "portfolio"
  | "project"
  | "pricing"
  | "about"
  | "contact"
  | "blog"
  | "portal"
  | "admin"
  | "payment"
  | "privacy-policy"
  | "terms"
  | "refund-policy"
  | "custom";

const VALID_APP_ROUTES = new Set<AppRoute>([
  "home",
  "services",
  "portfolio",
  "pricing",
  "about",
  "contact",
  "blog",
  "portal",
  "admin",
  "payment",
  "privacy-policy",
  "terms",
  "refund-policy",
]);

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  lang: Language;
  onToggleLang: (next: Language) => void;
  user: PublicUser | null;
  settings?: SiteSetting[];
  navigation?: NavMenuItem[];
  customPages?: CmsPage[];
  activeCustomSlug?: string;
  isProjectVaultActive?: boolean;
  onOpenCustomPage?: (slug: string) => void;
  onOpenProjectVault?: () => void;
}

export function Navbar({
  route,
  onNavigate,
  lang,
  onToggleLang,
  user,
  settings = [],
  navigation = [],
  customPages = [],
  activeCustomSlug = "",
  isProjectVaultActive = false,
  onOpenCustomPage,
  onOpenProjectVault,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const rawLogo = getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO);
  const brandLogo = safeAssetOrHttpUrl(rawLogo) || DEFAULT_BRAND_LOGO;
  const showPayNow = isSettingEnabled(settings, "upi_pay_button_visible", true);

  const defaultLinks: Array<{ id: AppRoute; en: string; hi: string }> = [
    { id: "home", en: "Home", hi: "होम" },
    { id: "services", en: "Services", hi: "सेवाएं" },
    { id: "portfolio", en: "Portfolio", hi: "पोर्टफोलियो" },
    { id: "pricing", en: "Pricing", hi: "मूल्य" },
    { id: "payment", en: "Payments", hi: "भुगतान" },
    { id: "contact", en: "Contact", hi: "संपर्क" },
  ];

  const hasCustomNav = navigation.length > 0;
  const visibleNavItems = hasCustomNav
    ? [...navigation]
        .filter((item) => item.isVisible)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  const linkedCustomSlugs = new Set(
    visibleNavItems
      .filter((item) => item.targetType === "page")
      .map((item) => item.target.toLowerCase())
  );

  const extraCustomPages = onOpenCustomPage
    ? customPages.filter(
        (p) =>
          !p.isSystemPage &&
          p.showInNav &&
          !linkedCustomSlugs.has(p.slug.toLowerCase())
      )
    : [];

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
    setMoreOpen(false);
    onNavigate(target);
  };

  const handleOpenVault = (e?: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e) e.preventDefault();
    setMoreOpen(false);
    setMobileOpen(false);
    if (onOpenProjectVault) {
      onOpenProjectVault();
    } else {
      onNavigate("portfolio");
    }
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/10 bg-[#05050A]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1.5 px-3 sm:gap-3 sm:px-6 lg:gap-6 lg:px-8">
        {/* Zone 1: Brand logo + single-line wordmark */}
        <button
          type="button"
          onClick={() => go("home")}
          className="font-display flex min-w-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] font-bold tracking-tight text-[#F4F6FB] transition-colors hover:text-[#00D4FF] focus-electric min-[360px]:gap-2 min-[360px]:text-sm lg:gap-2.5 lg:text-lg"
        >
          <img
            src={brandLogo}
            alt={`${brandName} Logo`}
            className="h-9 w-11 shrink-0 rounded-lg border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm min-[360px]:h-10 min-[360px]:w-12 sm:h-11 sm:w-[54px]"
          />
          <span className="truncate">{brandName}</span>
        </button>

        {/* Zone 2: Navigation links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-3 md:flex lg:gap-5 xl:gap-7"
        >
          {hasCustomNav
            ? visibleNavItems.map((item) => {
                const label = pick(lang, item.labelEn, item.labelHi);
                if (item.targetType === "url") {
                  const href = safeHref(item.target);
                  if (!href) return null;
                  return (
                    <a
                      key={item.id}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-pointer whitespace-nowrap shrink-0 border-b border-transparent py-1 text-xs font-medium text-[#98A0B8] transition-colors hover:border-white/30 hover:text-[#F4F6FB] focus-electric lg:text-sm"
                    >
                      {label}
                    </a>
                  );
                }
                if (item.targetType === "page") {
                  const slug = item.target.toLowerCase();
                  const active = route === "custom" && activeCustomSlug === slug;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => {
                        setMobileOpen(false);
                        setMoreOpen(false);
                        onOpenCustomPage?.(slug);
                      }}
                      className={`cursor-pointer whitespace-nowrap shrink-0 border-b py-1 text-xs font-medium transition-colors focus-electric lg:text-sm ${
                        active
                          ? "border-[#00D4FF] text-[#00D4FF]"
                          : "border-transparent text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                }
                const targetRoute = item.target as AppRoute;
                if (!VALID_APP_ROUTES.has(targetRoute)) return null;
                const active =
                  route === targetRoute ||
                  (route === "project" && targetRoute === "portfolio");
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => go(targetRoute)}
                    className={`cursor-pointer whitespace-nowrap shrink-0 border-b py-1 text-xs font-medium transition-colors focus-electric lg:text-sm ${
                      active
                        ? "border-[#00D4FF] text-[#00D4FF]"
                        : "border-transparent text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })
            : defaultLinks.map((link) => {
                const active =
                  route === link.id ||
                  (route === "project" && link.id === "portfolio");
                return (
                  <button
                    key={link.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => go(link.id)}
                    className={`cursor-pointer whitespace-nowrap shrink-0 border-b py-1 text-xs font-medium transition-colors focus-electric lg:text-sm ${
                      active
                        ? "border-[#00D4FF] text-[#00D4FF]"
                        : "border-transparent text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
                    }`}
                  >
                    {pick(lang, link.en, link.hi)}
                  </button>
                );
              })}
          {extraCustomPages.slice(0, 3).map((p) => {
            const active = route === "custom" && activeCustomSlug === p.slug;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setMoreOpen(false);
                  onOpenCustomPage?.(p.slug);
                }}
                className={`cursor-pointer whitespace-nowrap shrink-0 border-b py-1 text-xs font-medium transition-colors focus-electric lg:text-sm ${
                  active
                    ? "border-[#00D4FF] text-[#00D4FF]"
                    : "border-transparent text-[#98A0B8] hover:border-white/30 hover:text-[#F4F6FB]"
                }`}
              >
                {pick(lang, p.navLabelEn || p.titleEn, p.navLabelHi || p.titleHi)}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Quick Pay Now + primary action button + 3-dot overflow menu + mobile menu toggle */}
        <div className="flex shrink-0 items-center gap-1.5 min-[360px]:gap-2 lg:gap-2.5">
          {showPayNow && (
            <button
              type="button"
              onClick={() => go("payment")}
              className={`hidden cursor-pointer whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all md:inline-flex lg:px-3 ${
                route === "payment"
                  ? "border-[#00D4FF] bg-[#00D4FF]/20 text-[#00D4FF]"
                  : "border-[#00D4FF]/40 bg-[#00D4FF]/10 text-[#00D4FF] hover:border-[#00D4FF] hover:bg-[#00D4FF]/20"
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>{pick(lang, "Pay Now", "भुगतान करें")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => go(primaryActionRoute)}
            className="hidden cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#00D4FF] px-3 py-2 text-xs font-semibold text-[#05050A] transition-opacity hover:opacity-90 focus-electric md:inline-flex lg:px-4"
          >
            {primaryActionLabel}
          </button>

          {/* Existing 3-Dot Navigation Menu (Mobile, Tablet & Desktop) */}
          <div ref={moreMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setMoreOpen((prev) => !prev);
                setMobileOpen(false);
              }}
              aria-label="More menu"
              title="More menu"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-electric min-[360px]:h-11 min-[360px]:w-11 md:h-9 md:w-9 ${
                moreOpen || isProjectVaultActive
                  ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]"
                  : "border-white/25 bg-white/5 text-[#F4F6FB] hover:border-[#00D4FF] hover:bg-[#00D4FF]/10"
              }`}
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                aria-label="More navigation links"
                className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-white/15 bg-[#0C0E18] p-1.5 shadow-2xl backdrop-blur-md z-50"
              >
                <a
                  role="menuitem"
                  href="/project-vault"
                  onClick={handleOpenVault}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    isProjectVaultActive
                      ? "bg-[#00D4FF]/15 text-[#00D4FF]"
                      : "text-[#F4F6FB] hover:bg-white/5 hover:text-[#00D4FF]"
                  }`}
                >
                  <FolderKanban className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                  <span>Our Completed Projects</span>
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileOpen((prev) => !prev);
              setMoreOpen(false);
            }}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-[#F4F6FB] hover:border-[#00D4FF] focus-electric min-[360px]:h-11 min-[360px]:w-11 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/10 bg-[#080A12] px-4 py-5 md:hidden">
          <div className="flex flex-col gap-1">
            {hasCustomNav
              ? visibleNavItems.map((item) => {
                  const label = pick(lang, item.labelEn, item.labelHi);
                  if (item.targetType === "url") {
                    const href = safeHref(item.target);
                    if (!href) return null;
                    return (
                      <a
                        key={item.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                        className="flex min-h-[44px] cursor-pointer items-center rounded-lg px-3 text-left text-sm font-medium text-[#F4F6FB]/85 transition-colors hover:bg-white/5"
                      >
                        {label}
                      </a>
                    );
                  }
                  if (item.targetType === "page") {
                    const slug = item.target.toLowerCase();
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          onOpenCustomPage?.(slug);
                        }}
                        className={`min-h-[44px] cursor-pointer rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                          route === "custom" && activeCustomSlug === slug
                            ? "bg-[#00D4FF]/10 text-[#00D4FF]"
                            : "text-[#F4F6FB]/85 hover:bg-white/5"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  }
                  const targetRoute = item.target as AppRoute;
                  if (!VALID_APP_ROUTES.has(targetRoute)) return null;
                  const active =
                    route === targetRoute ||
                    (route === "project" && targetRoute === "portfolio");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(targetRoute)}
                      className={`min-h-[44px] cursor-pointer rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                        active
                          ? "bg-[#00D4FF]/10 text-[#00D4FF]"
                          : "text-[#F4F6FB]/85 hover:bg-white/5"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })
              : [
                  ...defaultLinks,
                  { id: "about" as AppRoute, en: "About", hi: "परिचय" },
                ].map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => go(link.id)}
                    className={`min-h-[44px] cursor-pointer rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                      route === link.id || (route === "project" && link.id === "portfolio")
                        ? "bg-[#00D4FF]/10 text-[#00D4FF]"
                        : "text-[#F4F6FB]/85 hover:bg-white/5"
                    }`}
                  >
                    {pick(lang, link.en, link.hi)}
                  </button>
                ))}
            {extraCustomPages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenCustomPage?.(p.slug);
                }}
                className={`min-h-[44px] cursor-pointer rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                  route === "custom" && activeCustomSlug === p.slug
                    ? "bg-[#00D4FF]/10 text-[#00D4FF]"
                    : "text-[#F4F6FB]/85 hover:bg-white/5"
                }`}
              >
                {pick(lang, p.navLabelEn || p.titleEn, p.navLabelHi || p.titleHi)}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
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

            <div className="flex items-center gap-2">
              {showPayNow && (
                <button
                  type="button"
                  onClick={() => go("payment")}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/50 bg-[#00D4FF]/10 px-3.5 text-xs font-semibold text-[#00D4FF]"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>{pick(lang, "Pay Now", "भुगतान करें")}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => go(primaryActionRoute)}
                className="min-h-[40px] cursor-pointer rounded-lg bg-[#00D4FF] px-4 text-xs font-semibold text-[#05050A]"
              >
                {primaryActionLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
