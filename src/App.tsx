import { lazy, Suspense, useCallback, useEffect, useState } from "react";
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
import { FloatingWhatsAppButton } from "./components/FloatingWhatsAppButton";
import { HomePage } from "./pages/HomePage";
import { AccessDeniedView } from "./components/AccessDeniedView";
import { DEFAULT_BRAND_LOGO, safeAssetOrHttpUrl } from "./lib/format";
import { applySeoMetadata, applyThemeToDocument } from "./lib/theme";

const ServicesPage = lazy(() => import("./pages/ServicesPage").then((m) => ({ default: m.ServicesPage })));
const PortfolioPage = lazy(() => import("./pages/PortfolioPage").then((m) => ({ default: m.PortfolioPage })));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage").then((m) => ({ default: m.ProjectDetailPage })));
const PricingPage = lazy(() => import("./pages/PricingPage").then((m) => ({ default: m.PricingPage })));
const AboutPage = lazy(() => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import("./pages/ContactPage").then((m) => ({ default: m.ContactPage })));
const BlogPage = lazy(() => import("./pages/BlogPage").then((m) => ({ default: m.BlogPage })));
const PortalAuthPage = lazy(() => import("./pages/PortalAuthPage").then((m) => ({ default: m.PortalAuthPage })));
const ClientDashboardPage = lazy(() => import("./pages/ClientDashboardPage").then((m) => ({ default: m.ClientDashboardPage })));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })));
const AdminLoginPage = lazy(() => import("./pages/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })));
const UpiPaymentPage = lazy(() => import("./pages/UpiPaymentPage").then((m) => ({ default: m.UpiPaymentPage })));
const CustomPageView = lazy(() => import("./pages/CustomPageView").then((m) => ({ default: m.CustomPageView })));
const LegalPage = lazy(() => import("./pages/LegalPage").then((m) => ({ default: m.LegalPage })));
const ChatWidget = lazy(() => import("./components/ChatWidget").then((m) => ({ default: m.ChatWidget })));

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center bg-[#05050A] px-4 py-20 text-xs text-[#98A0B8]">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#00D4FF]/30 border-t-[#00D4FF]" aria-hidden="true" />
      <span className="ml-3">Loading page...</span>
    </div>
  );
}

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
    if (p === "/privacy-policy" || p === "/privacy") {
      return { route: "privacy-policy", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p === "/terms" || p === "/terms-and-conditions") {
      return { route: "terms", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
    if (p === "/refund-policy" || p === "/refund" || p === "/cancellation-policy") {
      return { route: "refund-policy", customSlug: "", blogSlug: "", projectSlug: "", scrollToCompleted: false };
    }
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
    const syncPaymentParamsFromUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const inv = params.get("invoice") || params.get("inv");
        const am = params.get("amount") || params.get("amt");
        setPayInvoiceNumber(inv ? inv.trim() : "");
        const parsedAm = am ? Number(am) : NaN;
        setPayInvoiceAmount(
          Number.isFinite(parsedAm) && parsedAm >= 1 ? Math.round(parsedAm) : 25000
        );
      } catch {
        setPayInvoiceNumber("");
        setPayInvoiceAmount(25000);
      }
    };

    syncPaymentParamsFromUrl();

    const handlePopState = () => {
      const loc = parseLocation();
      setRoute(loc.route);
      setCustomSlug(loc.customSlug);
      setBlogSlug(loc.blogSlug);
      setProjectSlug(loc.projectSlug);
      setIsProjectVault(loc.scrollToCompleted);
      if (loc.route === "payment") {
        syncPaymentParamsFromUrl();
      } else {
        setPayInvoiceNumber("");
        setPayInvoiceAmount(25000);
      }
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
    const origin = window.location.origin;
    const defaultLogo = `${origin}/assets/aistudio/IMG_20261223_213523_c17af352.jpg`;
    const orgNode: Record<string, unknown> = {
      "@type": "Organization",
      "@id": `${origin}/#organization`,
      name: "SHAHBAZ TECH LABS",
      slogan: "Innovating Ideas. Building the Future.",
      url: `${origin}/`,
      logo: defaultLogo,
      email: "Mdshahbaz8016252377@gmail.com",
      telephone: "+91 8016252377",
      founder: {
        "@type": "Person",
        name: "MD SHAHBAZ",
        jobTitle: "Founder & CEO",
        sameAs: ["https://www.linkedin.com/in/mohammad-shahbaz-847184236/"],
      },
      address: {
        "@type": "PostalAddress",
        streetAddress: "Alam Nagar, Sahi Road, Burnpur",
        addressLocality: "Asansol",
        addressRegion: "West Bengal",
        postalCode: "713325",
        addressCountry: "IN",
      },
      sameAs: [
        "https://www.instagram.com/shahbazcontentstudio?evlk=MWZsejE4ZDQ0aDUybg==",
        "https://www.linkedin.com/in/mohammad-shahbaz-847184236/",
      ],
    };

    // Keep admin, client portal, and login routes strictly out of search indexing
    if (route === "admin") {
      applySeoMetadata(
        {
          metaTitleEn: "Admin Console | SHAHBAZ TECH LABS",
          metaTitleHi: "एडमिन पैनल | शहबाज़ टेक लैब्स",
          metaDescriptionEn: "Private administration console for SHAHBAZ TECH LABS.",
          metaDescriptionHi: "शहबाज़ टेक लैब्स का निजी एडमिन पैनल।",
          keywords: "",
          ogImageUrl: "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
          canonicalUrl: "",
          noIndex: true,
        },
        lang,
        "Admin Console | SHAHBAZ TECH LABS",
        { jsonLd: null }
      );
      return;
    }

    if (route === "portal") {
      applySeoMetadata(
        {
          metaTitleEn: "Client Portal & Login | SHAHBAZ TECH LABS",
          metaTitleHi: "क्लाइंट पोर्टल और लॉगिन | शहबाज़ टेक लैब्स",
          metaDescriptionEn: "Private client dashboard and login portal for SHAHBAZ TECH LABS.",
          metaDescriptionHi: "शहबाज़ टेक लैब्स का निजी क्लाइंट पोर्टल।",
          keywords: "",
          ogImageUrl: "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
          canonicalUrl: "",
          noIndex: true,
        },
        lang,
        "Client Portal & Login | SHAHBAZ TECH LABS",
        { jsonLd: null }
      );
      return;
    }

    if (route === "privacy-policy" || route === "terms" || route === "refund-policy") {
      const legalMeta = {
        "privacy-policy": {
          titleEn: "Privacy Policy | SHAHBAZ TECH LABS",
          titleHi: "गोपनीयता नीति | शहबाज़ टेक लैब्स",
          descEn: "How SHAHBAZ TECH LABS handles contact enquiries, client portal records, local language settings, and manual payment proofs.",
          descHi: "शहबाज़ टेक लैब्स संपर्क पूछताछ, क्लाइंट पोर्टल और भुगतान प्रमाण की जानकारी कैसे संभालता है।",
          name: "Privacy Policy",
        },
        terms: {
          titleEn: "Terms & Conditions | SHAHBAZ TECH LABS",
          titleHi: "नियम एवं शर्तें | शहबाज़ टेक लैब्स",
          descEn: "Terms for using the SHAHBAZ TECH LABS website, interactive concept demos, project estimates, and client portal.",
          descHi: "शहबाज़ टेक लैब्स वेबसाइट, कॉन्सेप्ट डेमो और क्लाइंट पोर्टल के उपयोग की शर्तें।",
          name: "Terms & Conditions",
        },
        "refund-policy": {
          titleEn: "Refund, Cancellation & Payment Policy | SHAHBAZ TECH LABS",
          titleHi: "रिफंड, रद्दीकरण और भुगतान नीति | शहबाज़ टेक लैब्स",
          descEn: "Details on manual INR UPI/bank transfer verification, third-party costs, and cancellation/refund requests at SHAHBAZ TECH LABS.",
          descHi: "मैन्युअल INR UPI/बैंक भुगतान सत्यापन और रद्दीकरण/रिफंड अनुरोध की जानकारी।",
          name: "Refund & Payment Policy",
        },
      }[route];
      const canonicalPath = `/${route}`;
      applySeoMetadata(
        {
          metaTitleEn: legalMeta.titleEn,
          metaTitleHi: legalMeta.titleHi,
          metaDescriptionEn: legalMeta.descEn,
          metaDescriptionHi: legalMeta.descHi,
          keywords: "SHAHBAZ TECH LABS, policy, India web development",
          ogImageUrl: "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
          canonicalUrl: `${origin}${canonicalPath}`,
          noIndex: false,
        },
        lang,
        legalMeta.titleEn,
        {
          canonicalFallbackPath: canonicalPath,
          jsonLd: {
            "@context": "https://schema.org",
            "@graph": [
              orgNode,
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
                  { "@type": "ListItem", position: 2, name: legalMeta.name, item: `${origin}${canonicalPath}` },
                ],
              },
            ],
          },
        }
      );
      return;
    }

    if (route === "blog" && blogSlug) {
      const post = activeBlogPosts.find(
        (p) => p.slug === blogSlug && p.status === "PUBLISHED"
      );
      if (post) {
        const canonicalPath = `/blog/${encodeURIComponent(post.slug)}`;
        const canonicalUrl = `${origin}${canonicalPath}`;
        applySeoMetadata(
          {
            metaTitleEn: `${post.titleEn} | SHAHBAZ TECH LABS`,
            metaTitleHi: `${post.titleHi || post.titleEn} | SHAHBAZ TECH LABS`,
            metaDescriptionEn: post.excerptEn,
            metaDescriptionHi: post.excerptHi || post.excerptEn,
            ogImageUrl: post.coverImageUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
            keywords: post.category,
            canonicalUrl,
            noIndex: false,
          },
          lang,
          undefined,
          {
            ogType: "article",
            canonicalFallbackPath: canonicalPath,
            jsonLd: {
              "@context": "https://schema.org",
              "@graph": [
                orgNode,
                {
                  "@type": "BlogPosting",
                  headline: post.titleEn,
                  description: post.excerptEn,
                  url: canonicalUrl,
                  datePublished: post.publishedAt,
                  dateModified: post.updatedAt || post.publishedAt,
                  author: { "@type": "Person", name: post.authorName || "MD SHAHBAZ" },
                  publisher: { "@id": `${origin}/#organization` },
                },
              ],
            },
          }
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
        const canonicalPath = `/project/${encodeURIComponent(proj.slug)}`;
        const canonicalUrl = `${origin}${canonicalPath}`;
        applySeoMetadata(
          {
            metaTitleEn: `${proj.titleEn} | SHAHBAZ TECH LABS`,
            metaTitleHi: `${proj.titleHi || proj.titleEn} | SHAHBAZ TECH LABS`,
            metaDescriptionEn: proj.summaryEn.slice(0, 160),
            metaDescriptionHi: (proj.summaryHi || proj.summaryEn).slice(0, 160),
            ogImageUrl: proj.thumbnailUrl || "/assets/aistudio/IMG_20261223_213523_c17af352.jpg",
            keywords: [proj.projectCategory || proj.category, ...proj.techStack].join(", "),
            canonicalUrl,
            noIndex: false,
          },
          lang,
          undefined,
          {
            canonicalFallbackPath: canonicalPath,
            jsonLd: {
              "@context": "https://schema.org",
              "@graph": [
                orgNode,
                {
                  "@type": "CreativeWork",
                  name: proj.titleEn,
                  description: proj.summaryEn,
                  url: canonicalUrl,
                  creator: { "@id": `${origin}/#organization` },
                  keywords: proj.techStack.join(", "),
                },
              ],
            },
          }
        );
        return;
      }
    }

    const seoKey = route === "custom" ? customSlug : route === "project" ? "portfolio" : route;
    const seo = activeSeoByPage[seoKey];
    const canonicalFallbackPath =
      route === "home"
        ? "/"
        : route === "custom" && customSlug
          ? `/page/${encodeURIComponent(customSlug)}`
          : route === "payment"
            ? "/payment"
            : route === "project"
              ? "/portfolio"
              : `/${route}`;

    const jsonLd: Record<string, unknown> =
      route === "home"
        ? {
            "@context": "https://schema.org",
            "@graph": [
              orgNode,
              {
                "@type": "WebSite",
                "@id": `${origin}/#website`,
                name: "SHAHBAZ TECH LABS",
                alternateName: ["Shahbaz Tech Labs"],
                url: `${origin}/`,
                inLanguage: ["en-IN", "hi-IN"],
                publisher: { "@id": `${origin}/#organization` },
              },
            ],
          }
        : {
            "@context": "https://schema.org",
            "@graph": [
              orgNode,
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: seo?.metaTitleEn?.split("|")[0]?.trim() || route,
                    item: `${origin}${canonicalFallbackPath}`,
                  },
                ],
              },
            ],
          };

    applySeoMetadata(seo, lang, undefined, { canonicalFallbackPath, jsonLd });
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
    const nextInvoice = params?.invoice?.trim() || "";
    const nextAmount =
      params?.amount !== undefined && Number.isFinite(params.amount) && params.amount >= 1
        ? Math.round(params.amount)
        : 25000;

    if (next === "payment") {
      setPayInvoiceNumber(nextInvoice);
      setPayInvoiceAmount(nextAmount);
    } else {
      setPayInvoiceNumber("");
      setPayInvoiceAmount(25000);
    }

    setRoute(next);
    setIsProjectVault(false);
    if (next !== "custom") setCustomSlug("");
    if (next !== "blog") setBlogSlug("");
    if (next !== "project") setProjectSlug("");
    window.scrollTo({ top: 0, behavior: "smooth" });

    try {
      const path = next === "home" ? "/" : `/${next}`;
      let search = "";
      if (next === "payment" && nextInvoice) {
        search = `?invoice=${encodeURIComponent(nextInvoice)}&amount=${nextAmount}`;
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

        <Suspense fallback={<RouteLoadingFallback />}>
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
            clientEmail={user?.email}
            clientPhone={user?.phone}
            onGoHome={() => navigate("home")}
            onGoPortal={() => navigate("portal")}
            onMessage={showToast}
          />
        )}

        {(route === "privacy-policy" || route === "terms" || route === "refund-policy") && (
          <LegalPage
            kind={route}
            lang={lang}
            settings={data.settings}
            onNavigate={navigate}
          />
        )}
        </Suspense>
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

      <Suspense fallback={null}>
        <ChatWidget
          lang={lang}
          kb={data.chatbotKb}
          aiConfigured={data.authStatus.aiConfigured}
          onGoContact={() => navigate("contact")}
        />
      </Suspense>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-md text-xs font-medium transition-all sm:bottom-6 sm:left-auto sm:right-6 sm:max-w-sm ${
            toast.isError
              ? "border-rose-500/50 bg-rose-950/95 text-rose-200"
              : "border-[#00D4FF]/50 bg-[#0C0E18]/95 text-[#F4F6FB]"
          }`}
        >
          <div className="flex-1">{toast.msg}</div>
          <button
            type="button"
            aria-label="Dismiss notification"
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
