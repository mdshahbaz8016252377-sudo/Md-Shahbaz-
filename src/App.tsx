import { useCallback, useEffect, useState } from "react";
import type {
  Language,
  PublicBootstrapPayload,
  PublicUser,
} from "./types";
import { Navbar, type AppRoute } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { ChatWidget } from "./components/ChatWidget";
import { FloatingWhatsAppButton } from "./components/FloatingWhatsAppButton";
import { HomePage } from "./pages/HomePage";
import { ServicesPage } from "./pages/ServicesPage";
import { PortfolioPage } from "./pages/PortfolioPage";
import { PricingPage } from "./pages/PricingPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { PortalAuthPage } from "./pages/PortalAuthPage";
import { ClientDashboardPage } from "./pages/ClientDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminLoginPage } from "./pages/AdminLoginPage";
import { UpiPaymentPage } from "./pages/UpiPaymentPage";
import { AccessDeniedView } from "./components/AccessDeniedView";
import { DEFAULT_BRAND_LOGO, safeAssetOrHttpUrl } from "./lib/format";

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    try {
      if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
        return "admin";
      }
    } catch {
      // ignore
    }
    return "home";
  });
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

  // Optional handoff state from Pricing / Services -> Contact form
  const [prefillService, setPrefillService] = useState("");
  const [prefillBudget, setPrefillBudget] = useState<number | null>(null);
  const [payInvoiceNumber, setPayInvoiceNumber] = useState<string>("");
  const [payInvoiceAmount, setPayInvoiceAmount] = useState<number>(25000);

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

  const navigate = (next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      <Navbar
        route={route}
        onNavigate={navigate}
        lang={lang}
        onToggleLang={setLang}
        user={user}
        settings={data.settings}
      />

      <main className="flex-1">
        {route === "home" && (
          <HomePage
            lang={lang}
            onToggleLang={setLang}
            settings={data.settings}
            sections={data.sections}
            services={data.services}
            pricingPlans={data.pricingPlans}
            portfolio={data.portfolio}
            chatbotKb={data.chatbotKb}
            onNavigate={navigate}
            onSelectService={setPrefillService}
          />
        )}

        {route === "services" && (
          <ServicesPage
            lang={lang}
            sections={data.sections}
            services={data.services}
            onNavigate={navigate}
            onSelectService={setPrefillService}
          />
        )}

        {route === "portfolio" && (
          <PortfolioPage
            lang={lang}
            sections={data.sections}
            portfolio={data.portfolio}
            onNavigate={navigate}
            onSelectService={setPrefillService}
          />
        )}

        {route === "pricing" && (
          <PricingPage
            lang={lang}
            sections={data.sections}
            pricingPlans={data.pricingPlans}
            onNavigate={navigate}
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
            sections={data.sections}
            onNavigate={navigate}
          />
        )}

        {route === "contact" && (
          <ContactPage
            lang={lang}
            settings={data.settings}
            sections={data.sections}
            services={data.services}
            prefillService={prefillService}
            prefillBudget={prefillBudget}
            authToken={authToken}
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
            />
          ))}

        {route === "payment" && (
          <UpiPaymentPage
            lang={lang}
            settings={data.settings}
            invoiceNumber={payInvoiceNumber}
            amountInr={payInvoiceAmount}
            clientName={user?.name}
            onGoHome={() => navigate("home")}
            onGoPortal={() => navigate("portal")}
            onMessage={(msg) => console.log(msg)}
          />
        )}
      </main>

      <Footer
        settings={data.settings}
        lang={lang}
        onToggleLang={setLang}
        onNavigate={navigate}
      />

      <FloatingWhatsAppButton settings={data.settings} lang={lang} />

      <ChatWidget
        lang={lang}
        kb={data.chatbotKb}
        aiConfigured={data.authStatus.aiConfigured}
        onGoContact={() => navigate("contact")}
      />
    </div>
  );
}
