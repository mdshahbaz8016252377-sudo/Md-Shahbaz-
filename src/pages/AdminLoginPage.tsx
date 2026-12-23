import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import type { Language, PublicUser, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  getInitials,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";

interface AdminLoginPageProps {
  lang: Language;
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  settings?: SiteSetting[];
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onGoHome: () => void;
  onGoClientPortal: () => void;
}

export function AdminLoginPage({
  lang,
  hasAdmin,
  envAdminConfigured,
  settings = [],
  onAuthSuccess,
  onGoHome,
  onGoClientPortal,
}: AdminLoginPageProps) {
  const canClaimAdmin = !hasAdmin && !envAdminConfigured;
  const [mode, setMode] = useState<"login" | "claim">(
    canClaimAdmin ? "claim" : "login"
  );
  const [name, setName] = useState("MD SHAHBAZ");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;
  const ownerName = getSettingValue(settings, "owner_name", lang, "MD SHAHBAZ");
  const ownerDesignation = getSettingValue(
    settings,
    "owner_designation",
    lang,
    "Founder & CEO"
  );
  const ownerEmail = getSettingValue(
    settings,
    "contact_email",
    lang,
    "Mdshahbaz8016252377@gmail.com"
  );
  const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
  const founderPhoto = founderPhotoSetting
    ? safeAssetOrHttpUrl(founderPhotoSetting.valueEn)
    : null;
  const showPhoto = Boolean(founderPhoto) && !photoLoadFailed;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "claim" ? "/api/auth/claim-admin" : "/api/auth/login";
      const payload =
        mode === "claim"
          ? { name: name.trim() || ownerName, email: email.trim(), password }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            pick(lang, "Invalid admin credentials.", "अमान्य एडमिन लॉगिन विवरण।")
        );
        return;
      }
      if (!data.user || data.user.role !== "ADMIN") {
        // Ensure non-admin sessions created via the admin login form are immediately revoked
        if (data.token) {
          void fetch("/api/auth/logout", {
            method: "POST",
            headers: { Authorization: `Bearer ${data.token}` },
          });
        }
        setError(
          pick(
            lang,
            "Access restricted to Master Admin accounts. Please use the Client Portal to sign in as a client.",
            "यह लॉगिन केवल मास्टर एडमिन के लिए है। क्लाइंट लॉगिन के लिए क्लाइंट पोर्टल का उपयोग करें।"
          )
        );
        return;
      }

      onAuthSuccess(data.token, data.user);
    } catch {
      setError(
        pick(lang, "Network error. Please try again.", "नेटवर्क त्रुटि। पुनः प्रयास करें।")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#98A0B8] transition-colors hover:text-[#00D4FF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {pick(lang, "Back to Website", "वेबसाइट पर वापस जाएं")}
        </button>
        <button
          type="button"
          onClick={onGoClientPortal}
          className="cursor-pointer text-xs font-medium text-[#C4B5FD] transition-colors hover:text-[#00D4FF]"
        >
          {pick(lang, "Client Account? Go to Client Portal", "क्लाइंट खाता? पोर्टल पर जाएं")}
        </button>
      </div>

      <div className="grid overflow-hidden rounded-2xl border border-white/15 bg-[#0C0E18] shadow-2xl lg:grid-cols-12">
        {/* Left: Executive Identity & Security Panel */}
        <div className="flex flex-col justify-between border-b border-white/10 bg-gradient-to-br from-[#070914] via-[#0A0D1D] to-[#05050A] p-7 sm:p-9 lg:col-span-5 lg:border-r lg:border-b-0">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <img
                src={brandLogo}
                alt={`${brandName} Logo`}
                referrerPolicy="no-referrer"
                className="h-12 w-14 shrink-0 rounded-xl border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-md"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold tracking-tight text-[#F4F6FB] truncate">
                  {brandName}
                </p>
                <p className="text-[11px] font-medium text-[#00D4FF]">
                  {pick(lang, "Executive Control Console", "मास्टर एडमिन कंसोल")}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#05050A]/75 p-4">
              <div className="flex items-center gap-3.5">
                {showPhoto ? (
                  <img
                    src={founderPhoto!}
                    alt={ownerName}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoLoadFailed(true)}
                    className="h-14 w-14 shrink-0 rounded-xl border border-[#00D4FF]/40 bg-[#E9EEF5] object-cover object-top"
                  />
                ) : (
                  <div
                    aria-label={ownerName}
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#00D4FF]/35 bg-[#11162B] text-sm font-bold text-[#00D4FF]"
                  >
                    {getInitials(ownerName) || <User className="h-5 w-5" />}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#C4B5FD]">
                    {ownerDesignation}
                  </p>
                  <p className="font-display text-base font-bold text-[#F4F6FB] truncate">
                    {ownerName}
                  </p>
                  <p className="text-[11px] text-[#98A0B8] truncate">
                    {brandName}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-1 text-xs leading-relaxed text-[#98A0B8]">
              <p className="inline-flex items-center gap-2 font-medium text-[#F4F6FB]">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                {pick(
                  lang,
                  "Protected Admin Workspace",
                  "सुरक्षित एडमिन कार्यक्षेत्र"
                )}
              </p>
              <p>
                {pick(
                  lang,
                  "Manage website CMS sections, Founder profile & photo, INR invoicing, client milestones, portfolio demos, and WhatsApp settings from one verified console.",
                  "एक सुरक्षित डैशबोर्ड से CMS अनुभाग, संस्थापक प्रोफ़ाइल, INR चालान, प्रोजेक्ट और व्हाट्सएप सेटिंग्स प्रबंधित करें।"
                )}
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-4 text-[11px] text-[#98A0B8]">
            <p>{pick(lang, "Authorized Email", "अधिकृत ईमेल")}</p>
            <p className="mt-0.5 font-mono text-[#F4F6FB]/90 break-all">
              {ownerEmail}
            </p>
          </div>
        </div>

        {/* Right: Admin Sign-In / First-Run Claim Form */}
        <div className="p-7 sm:p-9 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00D4FF]">
                <Lock className="h-3.5 w-3.5" />
                {pick(lang, "Administrator Authentication", "एडमिन प्रमाणीकरण")}
              </p>
              <h1 className="font-display mt-1.5 text-2xl font-bold text-[#F4F6FB]">
                {mode === "claim"
                  ? pick(lang, "Set Up Master Admin", "मास्टर एडमिन सेटअप")
                  : pick(lang, "Admin Dashboard Sign In", "एडमिन डैशबोर्ड लॉगिन")}
              </h1>
            </div>
          </div>

          <p className="mt-2 text-sm text-[#98A0B8]">
            {mode === "claim"
              ? pick(
                  lang,
                  "First-run setup: create your Master Admin password to lock and manage SHAHBAZ TECH LABS.",
                  "प्रथम सेटअप: अपना मास्टर एडमिन पासवर्ड बनाएं।"
                )
              : pick(
                  lang,
                  "Sign in with your verified Master Admin credentials to enter the Admin Dashboard.",
                  "एडमिन डैशबोर्ड में प्रवेश करने के लिए अपने सत्यापित विवरण दर्ज करें।"
                )}
          </p>

          {canClaimAdmin && (
            <div className="mt-5 flex gap-1 rounded-xl border border-white/10 bg-[#05050A] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  mode === "login"
                    ? "bg-[#00D4FF] text-[#05050A]"
                    : "text-[#98A0B8] hover:text-[#F4F6FB]"
                }`}
              >
                {pick(lang, "Admin Sign In", "एडमिन साइन इन")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("claim");
                  setError("");
                }}
                className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  mode === "claim"
                    ? "bg-[#8B5CF6] text-white"
                    : "text-[#C4B5FD] hover:text-white"
                }`}
              >
                {pick(lang, "First-Run Setup", "प्रथम एडमिन सेटअप")}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {mode === "claim" && (
              <label className="block space-y-1.5 text-xs">
                <span className="text-[#F4F6FB]">
                  {pick(lang, "Admin Display Name *", "एडमिन नाम *")}
                </span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                />
              </label>
            )}

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#F4F6FB]">
                {pick(lang, "Admin Email *", "एडमिन ईमेल *")}
              </span>
              <input
                required
                type="email"
                autoComplete="email"
                placeholder={ownerEmail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] placeholder:text-[#98A0B8]/50 focus:border-[#00D4FF] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-[#F4F6FB]">
                {pick(lang, "Password / Passcode *", "पासवर्ड / पासकोड *")}
              </span>
              <div className="relative">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  minLength={mode === "claim" ? 8 : 1}
                  autoComplete={mode === "claim" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 pr-10 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute inset-y-0 right-2.5 flex cursor-pointer items-center text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className={`mt-2 min-h-[44px] w-full cursor-pointer rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${
                mode === "claim"
                  ? "bg-[#8B5CF6] text-white"
                  : "bg-[#00D4FF] text-[#05050A]"
              }`}
            >
              {loading
                ? pick(lang, "Verifying...", "सत्यापित किया जा रहा है...")
                : mode === "claim"
                  ? pick(lang, "Create Master Admin & Enter Dashboard", "मास्टर एडमिन बनाएं और डैशबोर्ड खोलें")
                  : pick(lang, "Sign In to Admin Dashboard", "एडमिन डैशबोर्ड में लॉगिन करें")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
