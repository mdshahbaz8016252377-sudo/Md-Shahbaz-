import { useCallback, useEffect, useState } from "react";
import type {
  BlogPostRecord,
  CmsPage,
  CmsSection,
  FooterConfig,
  Language,
  NavMenuItem,
  OfferRecord,
  PageSeoSettings,
  PricingPlan,
  PublicBootstrapPayload,
  PublicUser,
  ServiceItem,
  TestimonialRecord,
  ThemeConfig,
} from "./types";
import { Navbar, type AppRoute } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { PromoOfferBanner } from "./components/PromoOfferBanner";
import { ChatWidget } from "./components/ChatWidget";
import { FloatingWhatsAppButton } from "./components/FloatingWhatsAppButton";
import { HomePage } from "./pages/HomePage";
import { ServicesPage } from "./pages/ServicesPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { ProjectDetailPage } from "./pages/ProjectDetailPage";
import { PricingPage } from "./pages/PricingPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { BlogPage } from "./pages/BlogPage";
import { PortalAuthPage } from "./pages/PortalAuthPage";
import { ClientDashboardPage } from "./pages/ClientDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { UpiPaymentPage } from "./pages/UpiPaymentPage";
import { CustomPageView } from "./pages/CustomPageView";
import { AccessDeniedView } from "./components/AccessDeniedView";
import { DEFAULT_BRAND_LOGO, safeAssetOrHttpUrl } from "./lib/format";
import { applySeoMetadata, applyThemeToDocument } from "./lib/theme";

function parseLocation(): {
  route: AppRoute;
  customSlug: string;
  blogSlug: string;
  projectSlug: string;
  scrollToCompleted: boolean;
} {
  try {
    const raw = window.location.pathname.replace(/\/+$/, "");
    const p = raw.toLowerCase();
    if (p.startsWith("/page/")) {
      const slug = p.slice("/page/".length).split("/")[0];
      if (slug) return { route: "custom", customSlug: slug, blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p.startsWith("/blog/")) {
      const slug = p.slice("/blog/".length).split("/")[0];
      if (slug) return { route: "blog", customSlug: "", blogSlug: slug, projectSlug: "", scrollToCompleted: false };
    }
    if (p.startsWith("/project/")) {
      const slug = p.slice("/project/".length).split("/")[0];
      if (slug) return { route: "project", customSlug: "", blogSlug: "", projectSlug: slug, scrollToCompleted: false };
    }
    if (p === "/project-vault") {
      return { route: "portfolio", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: true };
    }
    if (p === "/blog") return { route: "blog", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    if (p === "/admin") return { route: "admin", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    if (p === "/payment" || p === "/pay" || p === "/upi") {
      return { route: "payment", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p === "/portal" || p === "/client") {
      return { route: "portal", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p === "/services") return { route: "services", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    if (p === "/portfolio" || p === "/project") {
      return { route: "portfolio", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p === "/pricing") return { route: "pricing", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    if (p === "/about") return { route: "about", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    if (p === "/contact") return { route: "contact", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
  } catch {
    // ignore
  }
  return { route: "home", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
}

export default function App() {
  const initialLoc = parseLocation();
  const [route, setRoute] = useState<AppRoute>(initialLoc.route);
  const [customSlug, setCustomSlug] = useState<string>(initialLoc.customSlug);
  const [blogSlug, setBlogSlug] = useState<string>(initialLoc.blogSlug);
  const [projectSlug, setProjectSlug] = useState<string>(initialLoc.projectSlug);
  const [isProjectVault, setIsProjectVault] = useState<boolean>(initialLoc.scrollToCompleted);
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem("stl_lang");
      return saved === "hi" ? "hi" : "en";
    } catch {
      return "en";
    }
  });

  // Auth token kept strictly in React memory (never persisted to localStorage).
  const [authToken, setAuthToken] = useState<string>("");
  const [user, setUser] = useState<PublicUser | null>(null);

  // Public bootstrap data from Express backend
  const [data, setData] = useState<PublicBootstrapPayload | null>(null);
  const [loadError, setLoadError] = useState("");

  // Admin-only unpublished Draft Preview overlay
  const [draftPreview, setDraftPreview] = useState<{
    isDraft: boolean;
    sections: CmsSection[];
    pages: CmsPage[];
    theme: ThemeConfig;
    seoByPage: Record<string, PageSeoSettings>;
    navigation?: NavMenuItem[];
    footer?: FooterConfig;
    offers?: OfferRecord[];
    testimonials?: TestimonialRecord[];
    blogPosts?: BlogPostRecord[];
    services?: ServiceItem[];
    pricingPlans?: PricingPlan[];
  } | null>(null);

  // Optional handoff state from Pricing / Services -> Contact form
  const [prefillService, setPrefillService] = useState("");
  const [prefillBudget, setPrefillBudget] = useState<number | null>(null);
  const [payInvoiceNumber, setPayInvoiceNumber] = useState<string>("");
  const [payInvoiceAmount, setPayInvoiceAmount] = useState<number>(25000);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/public/bootstrap");
      if (!res.ok) {
        setLoadError("Unable to load agency content right now.");
        return;
      }
      const payload = (await res.json()) as PublicBootstrapPayload;
      setData(payload);
      setLoadError("");
    } catch {
      setLoadError("Unable to connect to the SHAHBAZ TECH LABS backend.");
    }
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const inv = params.get("invoice") || params.get("inv");
      const am = params.get("amount") || params.get("amt");
      if (inv) setPayInvoiceNumber(inv);
      if (am && !Number.isNaN(Number(am))) setPayInvoiceAmount(Number(am));
    } catch {
      // ignore
    }

    const handlePopState = () => {
      const loc = parseLocation();
      setRoute(loc.route);
      setCustomSlug(loc.customSlug);
      setBlogSlug(loc.blogSlug);
      setProjectSlug(loc.projectSlug);
      setIsProjectVault(loc.scrollToCompleted);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem("stl_lang", lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    if (!data?.settings) return;
    const logoSetting = data.settings.find((s) => s.key === "brand_logo");
    const logoUrl =
      safeAssetOrHttpUrl(logoSetting?.valueEn?.trim() || "") || DEFAULT_BRAND_LOGO;
    const iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconEl && iconEl.getAttribute("href") !== logoUrl) {
      iconEl.href = logoUrl;
    }
    const appleEl = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleEl && appleEl.getAttribute("href") !== logoUrl) {
      appleEl.href = logoUrl;
    }
  }, [data?.settings]);

  const activeTheme = draftPreview?.theme || data?.theme;
  const activeSections = draftPreview?.sections || data?.sections || [];
  const activePages = draftPreview?.pages || data?.pages || [];
  const activeSeoByPage = draftPreview?.seoByPage || data?.seoByPage || {};
  const activeNavigation = draftPreview?.navigation || data?.navigation || [];
  const activeFooter = draftPreview?.footer || data?.footer;
  const activeOffers = draftPreview?.offers || data?.offers || [];
  const activeTestimonials = draftPreview?.testimonials || data?.testimonials || [];
  const activeBlogPosts = draftPreview?.blogPosts || data?.blogPosts || [];
  const activeServices = draftPreview?.services || data?.services || [];
  const activePricingPlans = draftPreview?.pricingPlans || data?.pricingPlans || [];

  useEffect(() => {
    if (activeTheme) {
      applyThemeToDocument(activeTheme);
    }
  }, [activeTheme]);

  useEffect(() => {
    if (route === "blog" && blogSlug) {
      const post = activeBlogPosts.find(
        (p) => p.slug === blogSlug && p.status === "PUBLISHED"
      );
      if (post) {
        applySeoMetadata(
          {
            metaTitleEn: `${post.titleEn} | SHAHBAZ TECH LABS`,
            metaTitleHi: `${post.titleHi || post.titleEn} | SHAHBAZ TECH LABS`,
            metaDescriptionEn: post.excerptEn,
            metaDescriptionHi: post.excerptHi || post.excerptEn,
            ogImageUrl: post.coverImageUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
            keywords: post.category,
            canonicalUrl: "",
            noIndex: false,
          },
          lang
        );
        return;
      }
    }
    if (route === "project" && projectSlug && data?.portfolio) {
      const proj = data.portfolio.find(
        (p) =>
          (p.slug === projectSlug || p.id === projectSlug) &&
          p.isPublished &&
          (!p.projectStatus || p.projectStatus === "PUBLISHED")
      );
      if (proj) {
        applySeoMetadata(
          {
            metaTitleEn: `${proj.titleEn} | SHAHBAZ TECH LABS`,
            metaTitleHi: `${proj.titleHi || proj.titleEn} | SHAHBAZ TECH LABS`,
            metaDescriptionEn: proj.summaryEn.slice(0, 160),
            metaDescriptionHi: (proj.summaryHi || proj.summaryEn).slice(0, 160),
            ogImageUrl: proj.thumbnailUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
            keywords: [proj.projectCategory || proj.category, ...proj.techStack].join(", "),
            canonicalUrl: "",
            noIndex: false,
          },
          lang
        );
        return;
      }
    }
    const seoKey = route === "custom" ? customSlug : route === "project" ? "portfolio" : route;
    const seo = activeSeoByPage[seoKey];
    applySeoMetadata(seo, lang);
  }, [route, customSlug, blogSlug, projectSlug, lang, activeSeoByPage, activeBlogPosts, data?.portfolio]);

  useEffect(() => {
    if (route === "portfolio" && isProjectVault && data) {
      const timer = window.setTimeout(() => {
        document
          .getElementById("our-completed-projects")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [route, isProjectVault, data]);

  const navigate = (
    next: AppRoute,
    params?: { invoice?: string; amount?: number }
  ) => {
    if (params?.invoice) setPayInvoiceNumber(params.invoice);
    if (params?.amount) setPayInvoiceAmount(params.amount);

    setRoute(next);
    setIsProjectVault(false);
    if (next !== "custom") setCustomSlug("");
    if (next !== "blog") setBlogSlug("");
    if (next !== "project") setProjectSlug("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      const path = next === "home" ? "/" : `/${next}`;
      let search = "";
      if (next === "payment" && params?.invoice) {
        search = `?invoice=${encodeURIComponent(params.invoice)}&amount=${params.amount ?? payInvoiceAmount}`;
      }
      window.history.pushState({ route: next }, "", `${path}${search}`);
    } catch {
      // ignore
    }
  };

  const openCustomPage = (slug: string) => {
    const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!clean) return;
    setBlogSlug("");
    setProjectSlug("");
    setIsProjectVault(false);
    setCustomSlug(clean);
    setRoute("custom");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      window.history.pushState({ route: "custom", slug: clean }, "", `/page/${clean}`);
    } catch {
      // ignore
    }
  };

  const openBlogPost = (slug: string) => {
    const clean = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!clean) {
      navigate("blog");
      return;
    }
    setCustomSlug("");
    setProjectSlug("");
    setIsProjectVault(false);
    setBlogSlug(clean);
    setRoute("blog");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      window.history.pushState({ route: "blog", slug: clean }, "", `/blog/${clean}`);
    } catch {
      // ignore
    }
  };

  const openProjectDetail = (slugOrId: string) => {
    const clean = slugOrId.toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!clean) {
      navigate("portfolio");
      return;
    }
    setCustomSlug("");
    setBlogSlug("");
    setIsProjectVault(false);
    setProjectSlug(clean);
    setRoute("project");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      window.history.pushState({ route: "project", slug: clean }, "", `/project/${clean}`);
    } catch {
      // ignore
    }
  };

  const openProjectVault = () => {
    setCustomSlug("");
    setBlogSlug("");
    setProjectSlug("");
    setIsProjectVault(true);
    setRoute("portfolio");
    try {
      window.history.pushState({ route: "portfolio", vault: true }, "", "/project-vault");
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      document
        .getElementById("our-completed-projects")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const enterDraftPreview = async () => {
    if (!authToken || user?.role !== "ADMIN") return;
    try {
      const res = await fetch("/api/admin/cms/preview", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        showToast("Could not load draft preview.", true);
        return;
      }
      const payload = await res.json();
      setDraftPreview({
        isDraft: Boolean(payload.isDraftPreview),
        sections: payload.sections || [],
        pages: payload.pages || [],
        theme: payload.theme,
        seoByPage: payload.seoByPage || {},
        navigation: payload.navigation,
        footer: payload.footer,
        offers: payload.offers,
        testimonials: payload.testimonials,
        blogPosts: payload.blogPosts,
        services: payload.services,
        pricingPlans: payload.pricingPlans,
      });
      navigate("home");
      showToast(
        payload.isDraftPreview
          ? "Viewing unpublished Draft Preview (only visible to Admin)."
          : "No unpublished draft found — showing current live content."
      );
    } catch {
      showToast("Failed to enter draft preview.", true);
    }
  };

  const publishFromPreviewBanner = async () => {
    if (!authToken || user?.role !== "ADMIN") return;
    try {
      const res = await fetch("/api/admin/cms/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ label: "Published from Preview Banner" }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setDraftPreview(null);
        await loadBootstrap();
        showToast(
          d.prePublishBackup?.filename
            ? `Draft changes published live! Backup saved: ${d.prePublishBackup.filename}`
            : "Draft changes published live!"
        );
      } else {
        showToast(d.error || "Publish failed.", true);
      }
    } catch {
      showToast("Publish request failed.", true);
    }
  };

  const handleAuthSuccess = (token: string, authedUser: PublicUser) => {
    setAuthToken(token);
    setUser(authedUser);
    void loadBootstrap();
    navigate(authedUser.role === "ADMIN" ? "admin" : "portal");
  };

  const handleLogout = async () => {
    const wasAdmin = user?.role === "ADMIN" || route === "admin";
    if (authToken) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // ignore network error on logout
      }
    }
    setAuthToken("");
    setUser(null);
    navigate(wasAdmin ? "admin" : "home");
  };

  const handleLogoutAll = async () => {
    const wasAdmin = user?.role === "ADMIN" || route === "admin";
    if (authToken) {
      try {
        await fetch("/api/auth/logout-all", {
          method: "POST",
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // ignore network error
      }
    }
    setAuthToken("");
    setUser(null);
    navigate(wasAdmin ? "admin" : "portal");
  };

  if (loadError && !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#05050A] px-4 text-center">
        <img
          src={DEFAULT_BRAND_LOGO}
          alt="SHAHBAZ TECH LABS Logo"
          className="mb-4 h-16 w-20 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-md"
        />
        <p className="font-display text-xl font-bold text-[#F4F6FB]">SHAHBAZ TECH LABS</p>
        <p className="mt-2 text-sm text-[#98A0B8]">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadBootstrap()}
          className="mt-5 cursor-pointer rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A]"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#05050A] text-sm text-[#98A0B8]">
        <img
          src={DEFAULT_BRAND_LOGO}
          alt="SHAHBAZ TECH LABS Logo"
          className="h-14 w-16 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-md"
        />
        <span>Loading SHAHBAZ TECH LABS...</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#05050A] text-[#F4F6FB]">
      {draftPreview && user?.role === "ADMIN" && (
        <div className="no-print sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/40 bg-amber-950/95 px-4 py-2 text-xs text-amber-100 backdrop-blur-md">
          <span className="font-medium">
            {draftPreview.isDraft
              ? "PREVIEW MODE — Viewing unpublished CMS draft (hidden from public visitors)."
              : "PREVIEW MODE — No unpublished draft changes yet."}
          </span>
          <div className="flex items-center gap-2">
            {draftPreview.isDraft && (
              <button
                type="button"
                onClick={() => void publishFromPreviewBanner()}
                className="cursor-pointer rounded bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-[#05050A]"
              >
                Publish Live
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDraftPreview(null);
                navigate("admin");
              }}
              className="cursor-pointer rounded border border-amber-300/40 px-3 py-1 text-[11px] font-medium hover:bg-white/10"
            >
              Exit Preview
            </button>
          </div>
        </div>
      )}

      <PromoOfferBanner
        offers={activeOffers}
        lang={lang}
        onAction={() => navigate("pricing")}
      />

      <Navbar
        route={route}
        onNavigate={navigate}
        lang={lang}
        onToggleLang={setLang}
        user={user}
        settings={data.settings}
        navigation={activeNavigation}
        customPages={activePages}
        activeCustomSlug={customSlug}
        isProjectVaultActive={route === "portfolio" && isProjectVault}
        onOpenCustomPage={openCustomPage}
        onOpenProjectVault={openProjectVault}
      />

      <main className="flex-1">
        {route === "home" && (
          <HomePage
            lang={lang}
            onToggleLang={setLang}
            settings={data.settings}
            sections={activeSections}
            services={activeServices}
            pricingPlans={activePricingPlans}
            portfolio={data.portfolio}
            chatbotKb={data.chatbotKb}
            offers={activeOffers}
            testimonials={activeTestimonials}
            blogPosts={activeBlogPosts}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
            onSelectService={setPrefillService}
          />
        )}

        {route === "custom" && (
          <CustomPageView
            lang={lang}
            page={activePages.find((p) => p.slug === customSlug)}
            sections={activeSections}
            onGoHome={() => navigate("home")}
            onGoContact={() => navigate("contact")}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
          />
        )}

        {route === "blog" && (
          <BlogPage
            lang={lang}
            blogPosts={activeBlogPosts}
            sections={activeSections}
            activeSlug={blogSlug || null}
            onSelectPost={openBlogPost}
            onBackToArchive={() => navigate("blog")}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
          />
        )}

        {route === "services" && (
          <ServicesPage
            lang={lang}
            sections={activeSections}
            settings={data.settings}
            services={activeServices}
            offers={activeOffers}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
            onSelectService={setPrefillService}
          />
        )}

        {route === "portfolio" && (
          <PortfolioPage
            lang={lang}
            sections={activeSections}
            portfolio={data.portfolio}
            onNavigate={navigate}
            onOpenProjectDetail={openProjectDetail}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
            onSelectService={setPrefillService}
          />
        )}

        {route === "project" && (
          <ProjectDetailPage
            lang={lang}
            project={data.portfolio.find(
              (p) =>
                (p.slug === projectSlug || p.id === projectSlug) &&
                p.isPublished &&
                (!p.projectStatus || p.projectStatus === "PUBLISHED")
            )}
            relatedProjects={data.portfolio.filter(
              (p) =>
                p.slug !== projectSlug &&
                p.id !== projectSlug &&
                p.isPublished &&
                (!p.projectStatus || p.projectStatus === "PUBLISHED") &&
                !p.isConceptDemo &&
                (Boolean(p.isCompletedProject) || !p.demoType || p.demoType === "EXTERNAL")
            )}
            onBackToPortfolio={() => navigate("portfolio")}
            onSelectProject={openProjectDetail}
            onNavigate={navigate}
            onRequestSimilar={setPrefillService}
          />
        )}

        {route === "pricing" && (
          <PricingPage
            lang={lang}
            sections={activeSections}
            pricingPlans={activePricingPlans}
            settings={data.settings}
            offers={activeOffers}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
            onApplyEstimate={(summary, amount) => {
              setPrefillService(summary);
              setPrefillBudget(amount);
            }}
          />
        )}

        {route === "about" && (
          <AboutPage
            lang={lang}
            settings={data.settings}
            sections={activeSections}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
          />
        )}

        {route === "contact" && (
          <ContactPage
            lang={lang}
            settings={data.settings}
            sections={activeSections}
            services={activeServices}
            prefillService={prefillService}
            prefillBudget={prefillBudget}
            authToken={authToken}
            onNavigate={navigate}
            onOpenCustomPage={openCustomPage}
            onOpenBlogPost={openBlogPost}
            userDefaults={
              user
                ? {
                    name: user.name,
                    email: user.email,
                    phone: user.phone,
                    company: user.companyName,
                  }
                : null
            }
          />
        )}

        {route === "portal" &&
          (!user ? (
            <PortalAuthPage
              lang={lang}
              hasAdmin={data.authStatus.hasAdmin}
              envAdminConfigured={data.authStatus.envAdminConfigured}
              settings={data.settings}
              onAuthSuccess={handleAuthSuccess}
              onGoAdminLogin={() => navigate("admin")}
            />
          ) : (
            <ClientDashboardPage
              lang={lang}
              token={authToken}
              user={user}
              settings={data.settings}
              onUserUpdated={setUser}
              onLogout={() => void handleLogout()}
              onLogoutAll={() => void handleLogoutAll()}
              onNavigate={navigate}
            />
          ))}

        {route === "admin" &&
          (!user ? (
            <AdminLoginPage
              lang={lang}
              hasAdmin={data.authStatus.hasAdmin}
              envAdminConfigured={data.authStatus.envAdminConfigured}
              settings={data.settings}
              onAuthSuccess={handleAuthSuccess}
              onGoHome={() => navigate("home")}
              onGoClientPortal={() => navigate("portal")}
            />
          ) : user.role !== "ADMIN" ? (
            <AccessDeniedView
              lang={lang}
              onGoClientDashboard={() => navigate("portal")}
              onGoHome={() => navigate("home")}
            />
          ) : (
            <AdminDashboardPage
              lang={lang}
              token={authToken}
              user={user}
              onUserUpdated={setUser}
              onLogout={() => void handleLogout()}
              onLogoutAll={() => void handleLogoutAll()}
              onPublicDataChanged={() => void loadBootstrap()}
              onPreviewDraft={() => void enterDraftPreview()}
              onOpenCustomPage={openCustomPage}
              onOpenBlogPost={openBlogPost}
              onNavigate={navigate}
            />
          ))}

        {route === "payment" && (
          <UpiPaymentPage
            lang={lang}
            settings={data.settings}
            authToken={authToken}
            invoiceNumber={payInvoiceNumber}
            amountInr={payInvoiceAmount}
            clientName={user?.name}
            onGoHome={() => navigate("home")}
            onGoPortal={() => navigate("portal")}
            onMessage={showToast}
          />
        )}
      </main>

      <Footer
        settings={data.settings}
        lang={lang}
        onToggleLang={setLang}
        onNavigate={navigate}
        customPages={activePages}
        onOpenCustomPage={openCustomPage}
        footer={activeFooter}
        footerStyle={activeTheme?.footerStyle}
      />

      <FloatingWhatsAppButton settings={data.settings} lang={lang} />

      <ChatWidget
        lang={lang}
        kb={data.chatbotKb}
        aiConfigured={data.authStatus.aiConfigured}
        onGoContact={() => navigate("contact")}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 flex max-w-sm items-center gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-md text-xs font-medium transition-all ${
            toast.isError
              ? "border-rose-500/50 bg-rose-950/95 text-rose-200"
              : "border-[#00D4FF]/50 bg-[#0C0E18]/95 text-[#F4F6FB]"
          }`}
        >
          <div className="flex-1">{toast.msg}</div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="cursor-pointer text-white/60 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
