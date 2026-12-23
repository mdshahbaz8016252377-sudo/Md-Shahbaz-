import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { Language, PublicUser, SiteSetting } from "../types";
import {
  DEFAULT_BRAND_LOGO,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";

interface PortalAuthPageProps {
  lang: Language;
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  settings?: SiteSetting[];
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onGoAdminLogin?: () => void;
}

export function PortalAuthPage({
  lang,
  hasAdmin,
  envAdminConfigured,
  settings = [],
  onAuthSuccess,
  onGoAdminLogin,
}: PortalAuthPageProps) {
  const canClaimAdmin = !hasAdmin && !envAdminConfigured;
  const [mode, setMode] = useState<"login" | "register" | "reset" | "claim">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "reset") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: resetToken, newPassword: password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Reset failed.");
          return;
        }
        setResetToken("");
        setPassword("");
        setMode("login");
        setNotice(
          pick(
            lang,
            "Password reset complete. Sign in with your new password.",
            "पासवर्ड रीसेट हो गया। नए पासवर्ड से साइन इन करें।"
          )
        );
        return;
      }

      const endpoint =
        mode === "login"
          ? "/api/auth/login"
          : mode === "register"
            ? "/api/auth/register"
            : "/api/auth/claim-admin";

      const payload =
        mode === "login"
          ? { email, password }
          : mode === "register"
            ? { name, email, phone, companyName, password, preferredLang: lang }
            : { name: name || "MD SHAHBAZ", email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      onAuthSuccess(data.token, data.user);
    } catch {
      setError(pick(lang, "Network error. Please try again.", "नेटवर्क त्रुटि। पुनः प्रयास करें।"));
    } finally {
      setLoading(false);
    }
  }

  const brandName = getSettingValue(settings, "brand_name", lang, "SHAHBAZ TECH LABS");
  const brandLogo =
    safeAssetOrHttpUrl(getSettingValue(settings, "brand_logo", lang, DEFAULT_BRAND_LOGO)) ||
    DEFAULT_BRAND_LOGO;

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-white/10 bg-[#0C0E18] p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <img
            src={brandLogo}
            alt={`${brandName} Logo`}
            className="h-11 w-14 shrink-0 rounded-lg border border-[#D4AF37]/45 bg-[#040720] object-contain shadow-sm"
          />
          <div>
            <p className="font-display text-xs font-bold tracking-tight text-[#00D4FF]">
              {brandName}
            </p>
            <p className="text-[11px] text-[#98A0B8]">
              {pick(lang, "Secure Client & Admin Portal", "सुरक्षित क्लाइंट और एडमिन पोर्टल")}
            </p>
          </div>
        </div>
        <h1 className="font-display mt-4 text-2xl font-bold text-[#F4F6FB]">
          {mode === "login"
            ? pick(lang, "Sign In to Portal", "पोर्टल में साइन इन करें")
            : mode === "register"
              ? pick(lang, "Create Client Account", "क्लाइंट खाता बनाएं")
              : mode === "reset"
                ? pick(lang, "Reset Password", "पासवर्ड रीसेट करें")
                : pick(lang, "Set Up Master Admin Account", "मास्टर एडमिन खाता सेट करें")}
        </h1>
        <p className="mt-1.5 text-sm text-[#98A0B8]">
          {mode === "login"
            ? pick(
                lang,
                "Access your client workspace or the Master Admin dashboard.",
                "अपने क्लाइंट वर्कस्पेस या मास्टर एडमिन डैशबोर्ड तक पहुंचें।"
              )
            : mode === "register"
              ? pick(
                  lang,
                  "Track project milestones, view INR invoices, and submit UPI payment proofs.",
                  "प्रोजेक्ट माइलस्टोन, INR चालान और UPI भुगतान प्रमाण प्रबंधित करें।"
                )
              : mode === "reset"
                ? pick(
                    lang,
                    "Because this platform uses zero paid email services, request a one-time reset token from the Master Admin and paste it below.",
                    "यह प्लेटफॉर्म मुफ़्त मोड पर चलता है; मास्टर एडमिन से एक-बारगी रीसेट टोकन प्राप्त कर नीचे दर्ज करें।"
                  )
                : pick(
                    lang,
                    "First-run setup: create the single Master Admin account for MD SHAHBAZ. This option locks permanently after claiming.",
                    "प्रथम सेटअप: मो. शहबाज़ के लिए मास्टर एडमिन खाता बनाएं। इसके बाद यह विकल्प स्थायी रूप से बंद हो जाएगा।"
                  )}
        </p>

        {/* Segmented Mode Switcher */}
        <div className="mt-6 flex flex-wrap gap-1 rounded-xl border border-white/10 bg-[#05050A] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
              setNotice("");
            }}
            className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              mode === "login"
                ? "bg-[#00D4FF] text-[#05050A]"
                : "text-[#98A0B8] hover:text-[#F4F6FB]"
            }`}
          >
            {pick(lang, "Sign In", "साइन इन")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
              setNotice("");
            }}
            className={`flex-1 cursor-pointer rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              mode === "register"
                ? "bg-[#00D4FF] text-[#05050A]"
                : "text-[#98A0B8] hover:text-[#F4F6FB]"
            }`}
          >
            {pick(lang, "Register", "पंजीकरण")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("reset");
              setError("");
              setNotice("");
            }}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              mode === "reset"
                ? "bg-[#00D4FF] text-[#05050A]"
                : "text-[#98A0B8] hover:text-[#F4F6FB]"
            }`}
          >
            {pick(lang, "Reset", "रीसेट")}
          </button>
          {canClaimAdmin && (
            <button
              type="button"
              onClick={() => {
                setMode("claim");
                if (!name) setName("MD SHAHBAZ");
                setError("");
                setNotice("");
              }}
              className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                mode === "claim"
                  ? "bg-[#8B5CF6] text-white"
                  : "text-[#C4B5FD] hover:text-white"
              }`}
            >
              {pick(lang, "Setup Admin", "एडमिन सेटअप")}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {notice && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              {notice}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {mode === "reset" ? (
            <label className="block space-y-1.5 text-xs">
              <span className="text-[#F4F6FB]">
                {pick(lang, "One-Time Reset Token *", "एक-बारगी रीसेट टोकन *")}
              </span>
              <input
                required
                type="text"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                autoComplete="off"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 font-mono text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
          ) : (
            <>
              {mode !== "login" && (
                <label className="block space-y-1.5 text-xs">
                  <span className="text-[#F4F6FB]">{pick(lang, "Full Name *", "पूरा नाम *")}</span>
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
                <span className="text-[#F4F6FB]">{pick(lang, "Email *", "ईमेल *")}</span>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                />
              </label>

              {mode === "register" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#F4F6FB]">{pick(lang, "Phone", "फ़ोन")}</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#F4F6FB]">{pick(lang, "Company", "कंपनी")}</span>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3.5 py-2.5 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </>
          )}

          <label className="block space-y-1.5 text-xs">
            <span className="text-[#F4F6FB]">
              {mode === "reset"
                ? pick(lang, "New Password *", "नया पासवर्ड *")
                : pick(lang, "Password *", "पासवर्ड *")}{" "}
              {mode !== "login" && (
                <span className="text-[#98A0B8]">
                  ({pick(lang, "min 8 characters", "न्यूनतम 8 अक्षर")})
                </span>
              )}
            </span>
            <div className="relative">
              <input
                required
                type={showPassword ? "text" : "password"}
                minLength={mode === "login" ? 1 : 8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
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
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
              ? pick(lang, "Please wait...", "कृपया प्रतीक्षा करें...")
              : mode === "login"
                ? pick(lang, "Sign In", "साइन इन करें")
                : mode === "register"
                  ? pick(lang, "Create Account", "खाता बनाएं")
                  : mode === "reset"
                    ? pick(lang, "Set New Password", "नया पासवर्ड सेट करें")
                    : pick(lang, "Create Master Admin", "मास्टर एडमिन बनाएं")}
          </button>
        </form>

        <p className="mt-5 text-[11px] leading-relaxed text-[#98A0B8]">
          {pick(
            lang,
            "Session tokens stay in memory only, passwords use scrypt hashing, and repeated failed logins trigger a temporary 15-minute lock.",
            "सेशन टोकन केवल मेमोरी में रहते हैं, पासवर्ड scrypt से सुरक्षित होते हैं, और लगातार गलत प्रयास पर 15 मिनट का अस्थायी लॉक लगता है।"
          )}
        </p>

        {onGoAdminLogin && (
          <div className="mt-4 border-t border-white/10 pt-4 text-center">
            <button
              type="button"
              onClick={onGoAdminLogin}
              className="cursor-pointer text-xs font-medium text-[#00D4FF] transition-colors hover:underline"
            >
              {pick(
                lang,
                "Founder / Master Admin? Sign in at Admin Login →",
                "संस्थापक / मास्टर एडमिन? एडमिन लॉगिन पर जाएं →"
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
