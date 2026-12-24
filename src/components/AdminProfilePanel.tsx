import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Camera,
  Check,
  ExternalLink,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RotateCcw,
  Save,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import type { Language, PublicUser, SiteSetting } from "../types";
import {
  DEFAULT_FOUNDER_PHOTO,
  getInitials,
  getSettingValue,
  pick,
  safeAssetOrHttpUrl,
} from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";

interface AdminProfilePanelProps {
  lang: Language;
  token: string;
  user: PublicUser;
  settings: SiteSetting[];
  onUserUpdated: (next: PublicUser) => void;
  onRefresh: () => void;
  onMessage: (msg: string, isError?: boolean) => void;
}

export function AdminProfilePanel({
  lang,
  token,
  user,
  settings,
  onUserUpdated,
  onRefresh,
  onMessage,
}: AdminProfilePanelProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [syncPublic, setSyncPublic] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("");
  const [brandName, setBrandName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [address, setAddress] = useState("");
  const [mapsLocation, setMapsLocation] = useState("");
  const [summaryEn, setSummaryEn] = useState("");
  const [objectiveEn, setObjectiveEn] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoLoadError, setPhotoLoadError] = useState(false);

  function loadCurrentValues() {
    setName(user.name || getSettingValue(settings, "owner_name", "en", "MD SHAHBAZ"));
    setEmail(user.email || getSettingValue(settings, "contact_email", "en", "Mdshahbaz8016252377@gmail.com"));
    setDesignation(
      user.designation || getSettingValue(settings, "owner_designation", "en", "Founder & CEO")
    );
    setBrandName(
      user.companyName || getSettingValue(settings, "brand_name", "en", "SHAHBAZ TECH LABS")
    );
    setPhone(
      getSettingValue(settings, "contact_phone", "en", user.phone || "+91 8016252377")
    );
    setWhatsappNumber(
      getSettingValue(settings, "whatsapp_number", "en", "+91 8016252377")
    );
    setInstagramUrl(
      getSettingValue(
        settings,
        "social_instagram",
        "en",
        "https://www.instagram.com/shahbazcontentstudio?evlk=MWZsejE4ZDQ0aDUybg=="
      )
    );
    setLinkedinUrl(
      getSettingValue(
        settings,
        "social_linkedin",
        "en",
        "https://www.linkedin.com/in/mohammad-shahbaz-847184236/"
      )
    );
    setAddress(
      getSettingValue(
        settings,
        "business_address",
        "en",
        user.address || "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal – 713325, India."
      )
    );
    setMapsLocation(
      getSettingValue(
        settings,
        "maps_location",
        "en",
        "Alam Nagar, Sahi Road, Burnpur, Asansol, West Bengal 713325, India"
      )
    );
    setSummaryEn(getSettingValue(settings, "founder_summary", "en", ""));
    setObjectiveEn(getSettingValue(settings, "founder_objective", "en", ""));
    setDescriptionEn(getSettingValue(settings, "founder_description", "en", ""));
    const founderPhotoSetting = settings.find((s) => s.key === "founder_photo");
    const resolvedInitial =
      typeof user.photoUrl === "string"
        ? user.photoUrl
        : founderPhotoSetting
          ? founderPhotoSetting.valueEn
          : DEFAULT_FOUNDER_PHOTO;
    setPhotoUrl(resolvedInitial);
    setPhotoLoadError(false);
  }

  useEffect(() => {
    if (!editing) {
      loadCurrentValues();
    }
  }, [user, settings, editing]);

  useEffect(() => {
    setPhotoLoadError(false);
  }, [photoUrl]);

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      onMessage("Please select a PNG, JPG, or WEBP image.", true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onMessage("Image size must be under 5 MB.", true);
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
      });

      const uploadRes = await fetch("/api/admin/upload-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl, label: "admin_profile" }),
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.url) {
        onMessage(uploadData.error || "Photo upload failed.", true);
        return;
      }

      const uploadedUrl = String(uploadData.url);
      setPhotoUrl(uploadedUrl);

      if (editing) {
        // Persist photo setting immediately while letting Admin finish text edits
        await fetch("/api/admin/settings/founder_photo", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ valueEn: uploadedUrl, valueHi: uploadedUrl }),
        });
        onUserUpdated({ ...user, photoUrl: uploadedUrl });
        onMessage("New profile photo uploaded. Click Save Changes to finalize profile edits.");
      } else {
        const saveRes = await fetch("/api/admin/profile", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: user.name || name,
            email: user.email || email,
            designation: designation || "Founder & CEO",
            brandName: brandName || "SHAHBAZ TECH LABS",
            phone,
            whatsappNumber,
            instagramUrl,
            linkedinUrl,
            address,
            mapsLocation,
            summaryEn,
            objectiveEn,
            descriptionEn,
            photoUrl: uploadedUrl,
            syncPublicProfile: true,
          }),
        });
        const saveData = await saveRes.json();
        if (saveRes.ok && saveData.user) {
          onUserUpdated(saveData.user);
          onRefresh();
          onMessage("Admin & Founder profile photo updated permanently.");
        } else {
          onMessage(saveData.error || "Photo uploaded, click Edit Profile and Save to apply.", true);
        }
      }
    } catch {
      onMessage("Failed to upload image.", true);
    } finally {
      setUploading(false);
    }
  }

  async function handleRemovePhoto() {
    setPhotoUrl("");
    setPhotoLoadError(false);
    if (editing) {
      onMessage("Profile photo cleared in preview. Click Save Changes to persist removal.");
      return;
    }

    setSaving(true);
    try {
      const saveRes = await fetch("/api/admin/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: user.name || name,
          email: user.email || email,
          designation: designation || "Founder & CEO",
          brandName: brandName || "SHAHBAZ TECH LABS",
          phone,
          whatsappNumber,
          instagramUrl,
          linkedinUrl,
          address,
          mapsLocation,
          summaryEn,
          objectiveEn,
          descriptionEn,
          photoUrl: "",
          syncPublicProfile: true,
        }),
      });
      const saveData = await saveRes.json();
      if (saveRes.ok && saveData.user) {
        onUserUpdated(saveData.user);
        onRefresh();
        onMessage("Profile photo removed. Placeholder avatar is active until you upload a new photo.");
      } else {
        onMessage(saveData.error || "Could not remove profile photo.", true);
      }
    } catch {
      onMessage("Network error while removing photo.", true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          email,
          designation,
          brandName,
          phone,
          whatsappNumber,
          instagramUrl,
          linkedinUrl,
          address,
          mapsLocation,
          summaryEn,
          objectiveEn,
          descriptionEn,
          photoUrl,
          syncPublicProfile: syncPublic,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not save Admin profile.", true);
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setEditing(false);
      onRefresh();
      onMessage(
        syncPublic
          ? "Admin profile & public website contact details saved to database."
          : "Admin account profile saved to database."
      );
    } catch {
      onMessage("Network error while saving profile.", true);
    } finally {
      setSaving(false);
    }
  }

  async function handleResetConfirmed() {
    setResetConfirmOpen(false);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/profile/reset", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        onMessage(data.error || "Could not reset profile.", true);
        return;
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setEditing(false);
      onRefresh();
      onMessage("Admin & Founder profile reset to verified defaults.");
    } catch {
      onMessage("Network error while resetting profile.", true);
    } finally {
      setSaving(false);
    }
  }

  const previewUrl = photoUrl.trim() ? safeAssetOrHttpUrl(photoUrl) : null;
  const showPhoto = Boolean(previewUrl) && !photoLoadError;

  return (
    <div className="space-y-6">
      {/* Header & Action Controls */}
      <div className="rounded-xl border border-white/10 bg-[#0C0E18] p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#00D4FF]/35 bg-[#12172D]">
              {showPhoto ? (
                <img
                  src={previewUrl!}
                  alt={name || "Admin Profile"}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoLoadError(true)}
                  className="h-full w-full bg-[#E9EEF5] object-cover object-top"
                />
              ) : (
                <div
                  aria-label="Profile photo placeholder"
                  className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#00D4FF]"
                >
                  <User className="h-7 w-7 opacity-80" />
                  <span className="font-display text-xs font-bold tracking-wider">
                    {getInitials(name || user.name)}
                  </span>
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C4B5FD]">
                <UserCheck className="h-3.5 w-3.5 text-[#00D4FF]" />
                <span>{designation || "Founder & CEO"}</span>
                <span aria-hidden="true" className="text-[#98A0B8]">·</span>
                <span className="text-[#98A0B8]">{brandName || "SHAHBAZ TECH LABS"}</span>
              </p>
              <h2 className="font-display text-xl font-bold text-[#F4F6FB] truncate">
                {name || user.name}
              </h2>
              <p className="text-xs text-[#98A0B8] truncate">
                {email || user.email}
              </p>

              <div className="pt-1.5 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-medium text-[#00D4FF] hover:bg-[#00D4FF]/20">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading
                    ? pick(lang, "Uploading...", "अपलोड हो रहा है...")
                    : previewUrl
                      ? pick(lang, "Change Photo", "फ़ोटो बदलें")
                      : pick(lang, "Upload Photo", "फ़ोटो अपलोड करें")}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                </label>

                {Boolean(photoUrl.trim()) && (
                  <button
                    type="button"
                    disabled={saving || uploading}
                    onClick={() => void handleRemovePhoto()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {pick(lang, "Remove Photo", "फ़ोटो हटाएं")}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {!editing ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {pick(lang, "Edit Profile", "प्रोफ़ाइल संपादित करें")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs text-[#F4F6FB] hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {pick(lang, "Reset", "रीसेट")}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    loadCurrentValues();
                    setEditing(false);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
                >
                  <X className="h-3.5 w-3.5" />
                  {pick(lang, "Cancel", "रद्द करें")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setResetConfirmOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/40 px-3.5 py-2 text-xs text-amber-300 hover:bg-amber-400/10 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {pick(lang, "Reset Defaults", "डिफ़ॉल्ट रीसेट")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* View or Edit Form */}
      {!editing ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0C0E18] p-5 space-y-4 text-xs">
            <h3 className="font-display text-sm font-semibold text-[#F4F6FB]">
              {pick(lang, "Verified Contact & Socials", "सत्यापित संपर्क एवं सोशल लिंक")}
            </h3>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <div>
                  <p className="text-[#98A0B8]">Email</p>
                  <p className="text-[#F4F6FB] break-all">{email}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <div>
                  <p className="text-[#98A0B8]">Phone</p>
                  <p className="font-mono text-[#F4F6FB]">{phone}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-[#98A0B8]">WhatsApp</p>
                  <p className="font-mono text-[#F4F6FB]">{whatsappNumber}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-[#C4B5FD]" />
                <div className="min-w-0">
                  <p className="text-[#98A0B8]">Instagram</p>
                  <p className="text-[#F4F6FB] break-all">{instagramUrl || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Linkedin className="mt-0.5 h-4 w-4 shrink-0 text-[#70B5F9]" />
                <div className="min-w-0">
                  <p className="text-[#98A0B8]">LinkedIn</p>
                  {linkedinUrl ? (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#70B5F9] hover:underline break-all inline-flex items-center gap-1 font-medium"
                    >
                      <span className="truncate">{linkedinUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-[#F4F6FB]">—</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#00D4FF]" />
                <div>
                  <p className="text-[#98A0B8]">Complete Address</p>
                  <p className="text-[#F4F6FB] leading-relaxed">{address}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#0C0E18] p-5 space-y-4 text-xs">
            <h3 className="font-display text-sm font-semibold text-[#F4F6FB]">
              {pick(lang, "Founder & Agency Statement", "संस्थापक और एजेंसी विवरण")}
            </h3>
            <div className="space-y-3">
              <div>
                <p className="text-[#98A0B8]">Professional Summary</p>
                <p className="mt-1 leading-relaxed text-[#F4F6FB]/90">{summaryEn || "—"}</p>
              </div>
              <div>
                <p className="text-[#98A0B8]">Objective</p>
                <p className="mt-1 leading-relaxed text-[#F4F6FB]/90">{objectiveEn || "—"}</p>
              </div>
              <div>
                <p className="text-[#98A0B8]">Founder Personal Description</p>
                <p className="mt-1 leading-relaxed text-[#F4F6FB]/90">{descriptionEn || "—"}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[#00D4FF]/40 bg-[#0C0E18] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h3 className="font-display text-base font-semibold text-[#F4F6FB]">
              {pick(lang, "Edit Admin & Founder Profile", "एडमिन और संस्थापक प्रोफ़ाइल संपादित करें")}
            </h3>
            <span className="text-[11px] text-[#00D4FF]">
              {pick(lang, "Changes save permanently to database", "परिवर्तन स्थायी रूप से डेटाबेस में सुरक्षित होंगे")}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Admin Name *</span>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Admin / Official Email *</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Designation *</span>
              <input
                required
                minLength={2}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Business / Brand Name *</span>
              <input
                required
                minLength={2}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">Phone Number</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 8016252377"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#98A0B8]">WhatsApp Number</span>
              <input
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+91 8016252377"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-sm text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Instagram Profile URL</span>
              <input
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://www.instagram.com/..."
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Official LinkedIn Profile URL</span>
              <input
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://www.linkedin.com/in/mohammad-shahbaz-847184236/"
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Complete Business Address</span>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Google Maps Search Location</span>
              <input
                value={mapsLocation}
                onChange={(e) => setMapsLocation(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Profile Photo URL (or use Upload above)</span>
              <input
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 font-mono text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Professional Summary</span>
              <textarea
                rows={3}
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Objective</span>
              <textarea
                rows={2}
                value={objectiveEn}
                onChange={(e) => setObjectiveEn(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="text-[#98A0B8]">Personal Statement / Description</span>
              <textarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#05050A] px-3 py-2 text-xs text-[#F4F6FB] focus:border-[#00D4FF] focus:outline-none"
              />
            </label>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#F4F6FB]">
            <input
              type="checkbox"
              checked={syncPublic}
              onChange={(e) => setSyncPublic(e.target.checked)}
              className="accent-[#00D4FF]"
            />
            {pick(
              lang,
              "Also update public Founder Profile, Contact, and Footer details across the website",
              "वेबसाइट के About, Contact और Footer में भी यह विवरण अपडेट करें"
            )}
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#00D4FF] px-5 py-2 text-xs font-semibold text-[#05050A] hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving
                ? pick(lang, "Saving...", "सहेजा जा रहा है...")
                : pick(lang, "Save Changes", "परिवर्तन सहेजें")}
            </button>
            <button
              type="button"
              onClick={() => loadCurrentValues()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F6FB] hover:border-[#00D4FF]"
            >
              <Check className="h-3.5 w-3.5" />
              {pick(lang, "Discard Unsaved Edits", "असहेजे बदलाव छोड़ें")}
            </button>
            <button
              type="button"
              onClick={() => {
                loadCurrentValues();
                setEditing(false);
              }}
              className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs text-[#98A0B8] hover:text-[#F4F6FB]"
            >
              {pick(lang, "Cancel", "रद्द करें")}
            </button>
          </div>
        </form>
      )}

      {resetConfirmOpen && (
        <ConfirmDialog
          lang={lang}
          title={pick(lang, "Reset Admin & Founder Profile?", "प्रोफ़ाइल को डिफ़ॉल्ट पर रीसेट करें?")}
          message={pick(
            lang,
            "Restore MD SHAHBAZ's verified name, designation, email, WhatsApp (+91 8016252377), Instagram, Burnpur address, and portrait photo defaults? Your portfolio, services, pricing, CRM, and password remain untouched.",
            "क्या आप सत्यापित प्रोफ़ाइल, फ़ोटो, व्हाट्सएप, इंस्टाग्राम और पता डिफ़ॉल्ट पर रीसेट करना चाहते हैं? आपका पोर्टफोलियो, सेवाएं, CRM और पासवर्ड सुरक्षित रहेंगे।"
          )}
          confirmLabel={pick(lang, "Reset Profile", "रीसेट करें")}
          onConfirm={() => void handleResetConfirmed()}
          onCancel={() => setResetConfirmOpen(false)}
        />
      )}
    </div>
  );
}
