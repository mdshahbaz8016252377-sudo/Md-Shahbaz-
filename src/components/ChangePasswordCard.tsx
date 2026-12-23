import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LogOut } from "lucide-react";
import type { Language } from "../types";
import { pick } from "../lib/format";

interface ChangePasswordCardProps {
  lang: Language;
  token: string;
  onLogoutAll: () => void;
}

export function ChangePasswordCard({
  lang,
  token,
  onLogoutAll,
}: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword.length < 8) {
      setError(
        pick(
          lang,
          "New password must be at least 8 characters.",
          "नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।"
        )
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(
        pick(
          lang,
          "New password and confirmation do not match.",
          "नया पासवर्ड और पुष्टि मेल नहीं खाते।"
        )
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(
        pick(
          lang,
          "Password updated. Other active sessions were signed out.",
          "पासवर्ड अपडेट हो गया। अन्य सक्रिय सेशन साइन आउट कर दिए गए।"
        )
      );
    } catch {
      setError(pick(lang, "Network error. Please try again.", "नेटवर्क त्रुटि। पुनः प्रयास करें।"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6 space-y-5">
      <div>
        <h3 className="font-display text-lg font-semibold text-[#F4F6FB]">
          {pick(lang, "Account Security & Password", "खाता सुरक्षा एवं पासवर्ड")}
        </h3>
        <p className="mt-1 text-xs text-[#98A0B8]">
          {pick(
            lang,
            "Changing your password automatically revokes other active sessions.",
            "पासवर्ड बदलने पर अन्य सक्रिय सेशन स्वतः बंद हो जाते हैं।"
          )}
        </p>
      </div>

      {success && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {success}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1 text-xs">
          <span className="text-[#98A0B8]">{pick(lang, "Current Password", "वर्तमान पासवर्ड")}</span>
          <div className="relative">
            <input
              required
              type={showCurrent ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 pr-10 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((p) => !p)}
              aria-label="Toggle current password visibility"
              className="absolute inset-y-0 right-2 flex cursor-pointer items-center text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="text-[#98A0B8]">{pick(lang, "New Password (min 8 chars)", "नया पासवर्ड (न्यूनतम 8 अक्षर)")}</span>
            <div className="relative">
              <input
                required
                minLength={8}
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 pr-10 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label="Toggle new password visibility"
                className="absolute inset-y-0 right-2 flex cursor-pointer items-center text-[#98A0B8] hover:text-[#F4F6FB]"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-[#98A0B8]">{pick(lang, "Confirm New Password", "नए पासवर्ड की पुष्टि")}</span>
            <input
              required
              minLength={8}
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] cursor-pointer rounded-lg bg-[#00D4FF] px-5 text-xs font-semibold text-[#05050A] disabled:opacity-50"
          >
            {busy
              ? pick(lang, "Updating...", "अपडेट हो रहा है...")
              : pick(lang, "Update Password", "पासवर्ड अपडेट करें")}
          </button>

          <button
            type="button"
            onClick={onLogoutAll}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-rose-500/40 px-4 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            {pick(lang, "Sign Out All Devices", "सभी डिवाइस से साइन आउट")}
          </button>
        </div>
      </form>
    </div>
  );
}
